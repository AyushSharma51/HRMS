from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
    Query
)
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import date
from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.core.access_control import (
    check_company_access,
    check_employee_access,
    get_user_company_id,
)
from app.database import get_db
from app.models.user import User
from app.schemas.employee import (
    EmployeeCreate,
    EmployeeResponse,
    EmployeeUpdate,
)
from app.services import employee_service
from app.services.storage_service import storage_service
from app.schemas.employee import EmployeeListResponse


router = APIRouter(
    prefix="/employees",
    tags=["Employees"],
)


# --------------------------------------------------
# Employee CRUD
# --------------------------------------------------

@router.post(
    "/",
    response_model=EmployeeResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_employee(
    employee_data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await check_company_access(
        db, current_user, employee_data.company_id
    )

    try:
        return await employee_service.create_employee(
            db,
            employee_data,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error



@router.get("/", response_model=EmployeeListResponse)
async def get_employees(
    company_id: int | None = Query(default=None, gt=0),
    designation_id: int | None = Query(default=None, gt=0),
    employment_status: str | None = None,
    employment_type: str | None = None,
    city: str | None = None,
    state: str | None = None,
    search: str | None = Query(default=None, max_length=100),
    joining_from: date | None = None,
    joining_to: date | None = None,
    sort_by: str = "first_name",
    sort_order: str = "asc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Employees can only access their own record.
    if current_user.role == Role.EMPLOYEE.value:
        employee = await check_employee_access(
            db,
            current_user,
            current_user.employee_id,
        )

        return {
            "items": [
                EmployeeResponse.model_validate(employee).model_dump(
                    mode="json"
                )
            ] if page == 1 else [],
            "total": 1,
            "page": page,
            "page_size": page_size,
            "total_pages": 1,
            "has_next": False,
            "has_previous": page > 1,
        }

    # HR can only access employees from their own company.
    if current_user.role == Role.HR.value:
        own_company_id = await get_user_company_id(
            db,
            current_user,
        )

        if own_company_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not associated with a company.",
            )

        if company_id is not None and company_id != own_company_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot access employees from another company.",
            )

        company_id = own_company_id

    try:
        return await employee_service.get_employees(
            db,
            current_user,
            company_id=company_id,
            designation_id=designation_id,
            employment_status=employment_status,
            employment_type=employment_type,
            city=city,
            state=state,
            search=search,
            joining_from=joining_from,
            joining_to=joining_to,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )

    except PermissionError as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(error),
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


@router.get(
    "/deleted",
    response_model=EmployeeListResponse,
)
async def get_deleted_employees(
    company_id: int | None = Query(default=None, gt=0),
    designation_id: int | None = Query(default=None, gt=0),
    employment_status: str | None = None,
    employment_type: str | None = None,
    city: str | None = None,
    state: str | None = None,
    search: str | None = Query(default=None, max_length=100),
    joining_from: date | None = None,
    joining_to: date | None = None,
    sort_by: str = "first_name",
    sort_order: str = "asc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    # HR can only access deleted employees from their company.
    if current_user.role == Role.HR.value:
        own_company_id = await get_user_company_id(
            db,
            current_user,
        )

        if own_company_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not associated with a company.",
            )

        if company_id is not None and company_id != own_company_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot access employees from another company.",
            )

        company_id = own_company_id

    try:
        return await employee_service.get_deleted_employees(
            db,
            current_user,
            company_id=company_id,
            designation_id=designation_id,
            employment_status=employment_status,
            employment_type=employment_type,
            city=city,
            state=state,
            search=search,
            joining_from=joining_from,
            joining_to=joining_to,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )

    except PermissionError as error:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(error),
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error



@router.get("/{employee_id}", response_model=EmployeeResponse)
async def get_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await check_employee_access(
        db,
        current_user,
        employee_id,
    )


@router.patch(
    "/{employee_id}",
    response_model=EmployeeResponse,
)
async def update_employee(
    employee_id: int,
    employee_data: EmployeeUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    update_data = employee_data.model_dump(
        exclude_unset=True
    )

    if update_data.get("company_id") is not None:
        await check_company_access(
            db,
            current_user,
            update_data["company_id"],
        )

    try:
        return await employee_service.update_employee(
            db,
            employee_id,
            employee_data,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error


@router.delete(
    "/{employee_id}",
    response_model=EmployeeResponse,
)
async def delete_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    try:
        return await employee_service.delete_employee(
            db,
            employee_id,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


@router.patch(
    "/{employee_id}/restore",
    response_model=EmployeeResponse,
)
async def restore_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    try:
        return await employee_service.restore_employee(
            db,
            employee_id,
            current_user,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Employee profile photos
# --------------------------------------------------

@router.post(
    "/{employee_id}/photo",
    status_code=status.HTTP_200_OK,
)
async def upload_employee_photo(
    employee_id: int,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    try:
        content = await file.read(
            storage_service.MAX_FILE_SIZE + 1
        )

        storage_service.validate_image(
            content,
            file.content_type or "",
        )

        employee = await employee_service.upload_employee_photo(
            db=db,
            employee_id=employee_id,
            content=content,
            content_type=file.content_type or "",
            current_user=current_user,
        )

        return {
            "message": "Employee photo uploaded successfully.",
            "employee_id": employee.id,
            "profile_photo_path": employee.profile_photo_path,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(error),
        ) from error

    finally:
        await file.close()


@router.get("/{employee_id}/photo")
async def get_employee_photo(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    try:
        signed_url = await employee_service.get_employee_photo_url(
            db,
            employee_id,
            current_user,
        )

        return {
            "employee_id": employee_id,
            "photo_url": signed_url,
            "expires_in": 3600,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error


@router.delete("/{employee_id}/photo")
async def delete_employee_photo(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR)
    ),
):
    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    try:
        await employee_service.delete_employee_photo(
            db,
            employee_id,
            current_user,
        )

        return {
            "message": "Employee photo deleted successfully.",
            "employee_id": employee_id,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error

    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(error),
        ) from error
