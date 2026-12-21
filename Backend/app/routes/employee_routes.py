
from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import (
    Role,
    get_current_user,
    require_roles,
)
from app.database import get_db
from app.models.employee import Employee
from app.schemas.employee import (
    EmployeeCreate,
    EmployeeResponse,
    EmployeeUpdate,
)
from app.services import employee_service
from app.services.storage_service import storage_service


router = APIRouter(
    prefix="/employees",
    tags=["Employees"],
    dependencies=[Depends(get_current_user)],
)


async def verify_same_company(
    db: AsyncSession,
    current_user,
    target_employee_id: int,
):
    user_employee_result = await db.execute(
        select(Employee).where(
            Employee.id == current_user.employee_id,
            Employee.is_deleted.is_(False),
        )
    )
    user_employee = user_employee_result.scalar_one_or_none()

    if not user_employee:
        raise HTTPException(
            status_code=403,
            detail="Your employee record is unavailable.",
        )

    target_result = await db.execute(
        select(Employee).where(
            Employee.id == target_employee_id,
            Employee.is_deleted.is_(False),
        )
    )
    target_employee = target_result.scalar_one_or_none()

    if not target_employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found.",
        )

    if user_employee.company_id != target_employee.company_id:
        raise HTTPException(
            status_code=403,
            detail="You cannot access employees from another company.",
        )

    return target_employee


# --------------------------------------------------
# Employee CRUD
# --------------------------------------------------

@router.post(
    "/",
    response_model=EmployeeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def create_employee(
    employee_data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
):
    try:
        return await employee_service.create_employee(
            db,
            employee_data,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.get(
    "/",
    response_model=list[EmployeeResponse],
)
async def get_employees(
    company_id: int | None = None,
    db: AsyncSession = Depends(get_db),
):
    return await employee_service.get_employees(
        db,
        company_id,
    )


@router.get(
    "/deleted",
    response_model=list[EmployeeResponse],
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def get_deleted_employees(
    company_id: int | None = None,
    db: AsyncSession = Depends(get_db),
):
    return await employee_service.get_deleted_employees(
        db,
        company_id,
    )


@router.delete(
    "/{employee_id}",
    response_model=EmployeeResponse,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def delete_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
):
    try:
        return await employee_service.delete_employee(
            db,
            employee_id,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error


@router.patch(
    "/{employee_id}/restore",
    response_model=EmployeeResponse,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def restore_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
):
    try:
        return await employee_service.restore_employee(
            db,
            employee_id,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error


@router.get(
    "/{employee_id}",
    response_model=EmployeeResponse,
)
async def get_employee(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
):
    try:
        return await employee_service.get_employee(
            db,
            employee_id,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error


@router.patch(
    "/{employee_id}",
    response_model=EmployeeResponse,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def update_employee(
    employee_id: int,
    employee_data: EmployeeUpdate,
    db: AsyncSession = Depends(get_db),
):
    try:
        return await employee_service.update_employee(
            db,
            employee_id,
            employee_data,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


# --------------------------------------------------
# Employee profile photo
# --------------------------------------------------

@router.post(
    "/{employee_id}/photo",
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def upload_employee_photo(
    employee_id: int,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    await verify_same_company(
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
        )

        return {
            "message": "Employee photo uploaded successfully.",
            "employee_id": employee.id,
            "profile_photo_path": employee.profile_photo_path,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error

    finally:
        await file.close()


@router.get(
    "/{employee_id}/photo",
)
async def get_employee_photo(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    await verify_same_company(
        db,
        current_user,
        employee_id,
    )

    try:
        signed_url = await employee_service.get_employee_photo_url(
            db,
            employee_id,
        )

        return {
            "employee_id": employee_id,
            "photo_url": signed_url,
            "expires_in": 3600,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error


@router.delete(
    "/{employee_id}/photo",
    dependencies=[
        Depends(require_roles(Role.ADMIN, Role.HR))
    ],
)
async def delete_employee_photo(
    employee_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    await verify_same_company(
        db,
        current_user,
        employee_id,
    )

    try:
        await employee_service.delete_employee_photo(
            db,
            employee_id,
        )

        return {
            "message": "Employee photo deleted successfully.",
            "employee_id": employee_id,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except RuntimeError as error:
        raise HTTPException(
            status_code=502,
            detail=str(error),
        ) from error
