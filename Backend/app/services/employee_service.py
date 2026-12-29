from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role
from app.core.access_control import (
    check_company_access,
    check_employee_access,
    get_user_company_id,
)
from app.models import Company, Designation, Employee
from app.models.user import User
from app.repositories import employee_repository
from app.schemas.employee import EmployeeCreate, EmployeeUpdate
from app.services.storage_service import storage_service

from math import ceil


async def generate_employee_code(
    db: AsyncSession,
    company_code: str,
    company_id: int,
) -> str:
    employees = await employee_repository.get_employees_by_company(
        db, company_id
    )

    existing_numbers = []

    for employee in employees:
        if employee.employee_code.startswith(company_code):
            suffix = employee.employee_code[len(company_code):]

            if suffix.isdigit():
                existing_numbers.append(int(suffix))

    next_number = max(existing_numbers, default=0) + 1

    return f"{company_code}{next_number:03d}"


async def create_employee(
    db: AsyncSession,
    employee_data: EmployeeCreate,
    current_user: User,
):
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

    data["employee_code"] = await generate_employee_code(
        db,
        company.code,
        company.id,
    )

    return await employee_repository.create_employee(db, data)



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



async def get_employee(
    db: AsyncSession,
    employee_id: int,
    current_user: User,
):
    return await check_employee_access(
        db, current_user, employee_id
    )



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

    # Employees can update only their personal information.
    employee_editable_fields = {
        "first_name",
        "last_name",
        "phone",
        "date_of_birth",
        "gender",
        "address",
        "city",
        "state",
        "postal_code",
        "emergency_contact_name",
        "emergency_contact_phone",
    }

    if current_user.role == Role.EMPLOYEE.value:
        restricted_fields = (
            set(update_data.keys()) - employee_editable_fields
        )

        if restricted_fields:
            raise PermissionError(
                "You are not allowed to update employment or "
                "administrative information."
            )

    # HR/Admin retain the existing employee management permissions.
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

    old_path = employee.profile_photo_path

    try:
        employee.profile_photo_path = new_path
        await db.commit()
        await db.refresh(employee)

    except Exception:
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
