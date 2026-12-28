# Employee service: business rules and permission checks for employees and photos.

# select builds queries; AsyncSession runs them.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Roles and access control helpers.
from app.core.permissions import Role
from app.core.access_control import (
    check_company_access,
    check_employee_access,
    get_user_company_id,
)
# Models, repository, request schemas and file storage.
from app.models import Company, Designation, Employee
from app.models.user import User
from app.repositories import employee_repository
from app.schemas.employee import EmployeeCreate, EmployeeUpdate
from app.services.storage_service import storage_service

# Used to round the page count up.
from math import ceil


# Builds the next employee code: company code + number padded to at least 3 digits.
async def generate_employee_code(
    db: AsyncSession,
    company_code: str,
    company_id: int,
) -> str:
    employees = await employee_repository.get_employees_by_company(
        db, company_id
    )

    # Numbers already used with this company code.
    existing_numbers = []

    for employee in employees:
        if employee.employee_code.startswith(company_code):
            suffix = employee.employee_code[len(company_code):]

            if suffix.isdigit():
                existing_numbers.append(int(suffix))

    # Highest used number + 1, or 1 if none exist.
    next_number = max(existing_numbers, default=0) + 1

    return f"{company_code}{next_number:03d}"


# Creates an employee after validating company, designation and manager.
async def create_employee(
    db: AsyncSession,
    employee_data: EmployeeCreate,
    current_user: User,
):
    # The user must have access to the target company.
    await check_company_access(
        db, current_user, employee_data.company_id
    )

    company_result = await db.execute(
        select(Company).where(
            Company.id == employee_data.company_id
        )
    )
    company = company_result.scalar_one_or_none()

    if company is None:
        raise ValueError("Company not found.")

    # The designation, if given, must belong to this company.
    if employee_data.designation_id is not None:
        designation_result = await db.execute(
            select(Designation).where(
                Designation.id == employee_data.designation_id
            )
        )
        designation = designation_result.scalar_one_or_none()

        if designation is None:
            raise ValueError("Designation not found.")

        if designation.company_id != company.id:
            raise ValueError(
                "Designation does not belong to this company."
            )

    # The reporting manager, if given, must belong to this company.
    if employee_data.reporting_manager_id is not None:
        manager = await employee_repository.get_employee_by_id(
            db, employee_data.reporting_manager_id
        )

        if manager is None:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != company.id:
            raise ValueError(
                "Reporting manager must belong to the same company."
            )

    data = employee_data.model_dump()

    # The employee code is generated, not taken from the client.
    data["employee_code"] = await generate_employee_code(
        db,
        company.code,
        company.id,
    )

    return await employee_repository.create_employee(db, data)



# Returns a paginated list of non-deleted employees based on the user's role.
async def get_employees(
    db: AsyncSession,
    current_user: User,
    company_id: int | None = None,
    designation_id: int | None = None,
    employment_status: str | None = None,
    employment_type: str | None = None,
    city: str | None = None,
    state: str | None = None,
    search: str | None = None,
    joining_from=None,
    joining_to=None,
    sort_by: str = "first_name",
    sort_order: str = "asc",
    page: int = 1,
    page_size: int = 10,
):
    # Employees can only retrieve their own employee record.
    if current_user.role == Role.EMPLOYEE.value:
        employee = await check_employee_access(db, current_user)
        employees = [employee] if page == 1 else []
        total = 1

    else:
        # HR users are restricted to their own company.
        if current_user.role == Role.HR.value:
            own_company_id = await get_user_company_id(db, current_user)

            if own_company_id is None:
                raise PermissionError("HR account is not linked to a company.")

            if company_id is not None and company_id != own_company_id:
                raise PermissionError("You cannot access another company's employees.")

            company_id = own_company_id

        # Admin and authorized users retrieve filtered employee records.
        employees, total = await employee_repository.get_employee_records(
            db,
            is_deleted=False,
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

    # Round up so a partly filled last page is counted.
    total_pages = ceil(total / page_size) if page_size > 0 else 0

    return {
        "items": employees,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_previous": page > 1,
    }



# Returns one employee; the access check also loads it.
async def get_employee(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
):
    return await check_employee_access(
        db, current_user, employee_id
    )


# Updates only the fields sent in the request.
async def update_employee(
    db: AsyncSession,
    employee_id: int,
    employee_data: EmployeeUpdate,
    current_user: User,
):
    employee = await check_employee_access(
        db, current_user, employee_id
    )

    update_data = employee_data.model_dump(exclude_unset=True)

    if not update_data:
        raise ValueError("No update fields provided.")

    # Values the employee will have after the update.
    new_company_id = update_data.get(
        "company_id",
        employee.company_id,
    )

    await check_company_access(
        db, current_user, new_company_id
    )

    company_result = await db.execute(
        select(Company).where(Company.id == new_company_id)
    )
    company = company_result.scalar_one_or_none()

    if company is None:
        raise ValueError("Company not found.")

    # Re-check the designation against the resulting company.
    designation_id = update_data.get(
        "designation_id",
        employee.designation_id,
    )

    if designation_id is not None:
        designation_result = await db.execute(
            select(Designation).where(
                Designation.id == designation_id
            )
        )
        designation = designation_result.scalar_one_or_none()

        if designation is None:
            raise ValueError("Designation not found.")

        if designation.company_id != new_company_id:
            raise ValueError(
                "Designation does not belong to this company."
            )

    # Re-check the reporting manager against the resulting company.
    manager_id = update_data.get(
        "reporting_manager_id",
        employee.reporting_manager_id,
    )

    if manager_id is not None:
        if manager_id == employee.id:
            raise ValueError(
                "An employee cannot be their own reporting manager."
            )

        manager = await employee_repository.get_employee_by_id(
            db, manager_id
        )

        if manager is None:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != new_company_id:
            raise ValueError(
                "Reporting manager must belong to the same company."
            )

    return await employee_repository.update_employee(
        db, employee, update_data
    )


# Soft deletes an employee.
async def delete_employee(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
):
    employee = await check_employee_access(
        db, current_user, employee_id
    )

    return await employee_repository.soft_delete_employee(
        db, employee
    )


# Returns deleted employees; HR is limited to their own company.
async def get_deleted_employees(
    db: AsyncSession,
    current_user: User,
    company_id: int | None = None,
):
    if current_user.role == Role.HR.value:
        own_company_id = await get_user_company_id(db, current_user)

        if company_id is not None and company_id != own_company_id:
            raise PermissionError(
                "You cannot access employees from another company."
            )

        company_id = own_company_id

    return await employee_repository.get_deleted_employees(
        db, company_id
    )


# Restores a deleted employee after checking company access.
async def restore_employee(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
):
    employee = await employee_repository.get_deleted_employee_by_id(
        db, employee_id
    )

    if employee is None:
        raise ValueError("Deleted employee not found.")

    await check_company_access(
        db, current_user, employee.company_id
    )

    return await employee_repository.restore_employee(
        db, employee
    )


# Uploads a new profile photo and removes the old one.
async def upload_employee_photo(
    db: AsyncSession,
    employee_id: int,
    content: bytes,
    content_type: str,
    current_user: User,
):
    employee = await check_employee_access(
        db, current_user, employee_id
    )

    new_path = await storage_service.upload_employee_photo(
        company_id=employee.company_id,
        employee_id=employee.id,
        content=content,
        content_type=content_type,
    )

    # Remember the old photo so it can be removed after saving.
    old_path = employee.profile_photo_path

    try:
        employee.profile_photo_path = new_path
        await db.commit()
        await db.refresh(employee)

    except Exception:
        # Saving failed: undo, then try to remove the newly uploaded file.
        await db.rollback()

        try:
            await storage_service.delete_employee_photo(new_path)
        except Exception:
            pass

        raise

    if old_path:
        try:
            await storage_service.delete_employee_photo(old_path)
        except Exception:
            # New photo is saved; old object cleanup can be retried.
            pass

    return employee


# Returns a temporary signed URL for the employee's photo.
async def get_employee_photo_url(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
):
    employee = await check_employee_access(
        db, current_user, employee_id
    )

    if not employee.profile_photo_path:
        raise ValueError("Employee has no profile photo.")

    return await storage_service.create_signed_url(
        employee.profile_photo_path
    )


# Removes the photo reference first, then the stored file.
async def delete_employee_photo(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
):
    employee = await check_employee_access(
        db, current_user, employee_id
    )

    if not employee.profile_photo_path:
        raise ValueError("Employee has no profile photo.")

    old_path = employee.profile_photo_path

    employee.profile_photo_path = None
    await db.commit()
    await db.refresh(employee)

    try:
        await storage_service.delete_employee_photo(old_path)
    except Exception as error:
        raise RuntimeError(
            "Photo reference was removed, but storage cleanup failed."
        ) from error

    return employee