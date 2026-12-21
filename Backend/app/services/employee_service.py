from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Company, Designation
from app.repositories import employee_repository
from app.schemas.employee import EmployeeCreate, EmployeeUpdate
from app.services.storage_service import storage_service

async def generate_employee_code(
    db: AsyncSession,
    company_code: str,
) -> str:
    employees = await employee_repository.get_all_employees(db)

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
):
    company_result = await db.execute(
        select(Company).where(
            Company.id == employee_data.company_id
        )
    )
    company = company_result.scalar_one_or_none()

    if not company:
        raise ValueError("Company not found.")

    if employee_data.designation_id is not None:
        designation_result = await db.execute(
            select(Designation).where(
                Designation.id == employee_data.designation_id
            )
        )
        designation = designation_result.scalar_one_or_none()

        if not designation:
            raise ValueError("Designation not found.")

        if designation.company_id != company.id:
            raise ValueError(
                "Designation does not belong to this company."
            )

    if employee_data.reporting_manager_id is not None:
        manager = await employee_repository.get_employee_by_id(
            db,
            employee_data.reporting_manager_id,
        )

        if not manager:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != company.id:
            raise ValueError(
                "Reporting manager must belong to the same company."
            )

    data = employee_data.model_dump()

    data["employee_code"] = await generate_employee_code(
        db,
        company.code,
    )

    return await employee_repository.create_employee(db, data)


async def get_employees(
    db: AsyncSession,
    company_id: int | None = None,
):
    if company_id is not None:
        return await employee_repository.get_active_employees_by_company(
            db,
            company_id,
        )

    return await employee_repository.get_active_employees(db)


async def get_employee(
    db: AsyncSession,
    employee_id: int,
):
    employee = await employee_repository.get_employee_by_id(
        db,
        employee_id,
    )

    if not employee:
        raise ValueError("Employee not found.")

    return employee


async def update_employee(
    db: AsyncSession,
    employee_id: int,
    employee_data: EmployeeUpdate,
):
    employee = await get_employee(db, employee_id)

    update_data = employee_data.model_dump(exclude_unset=True)

    new_company_id = (
        update_data["company_id"]
        if update_data.get("company_id") is not None
        else employee.company_id
    )

    company_result = await db.execute(
        select(Company).where(Company.id == new_company_id)
    )
    company = company_result.scalar_one_or_none()

    if not company:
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

        if not designation:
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
            db,
            manager_id,
        )

        if not manager:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != new_company_id:
            raise ValueError(
                "Reporting manager must belong to the same company."
            )

    return await employee_repository.update_employee(
        db,
        employee,
        update_data,
    )


async def delete_employee(
    db: AsyncSession,
    employee_id: int,
):
    employee = await get_employee(db, employee_id)

    return await employee_repository.soft_delete_employee(
        db,
        employee,
    )


async def get_deleted_employees(
    db: AsyncSession,
    company_id: int | None = None,
):
    return await employee_repository.get_deleted_employees(
        db,
        company_id,
    )


async def restore_employee(
    db: AsyncSession,
    employee_id: int,
):
    employee = await employee_repository.get_deleted_employee_by_id(
        db,
        employee_id,
    )

    if not employee:
        raise ValueError("Deleted employee not found.")

    return await employee_repository.restore_employee(
        db,
        employee,
    )


async def upload_employee_photo(
    db: AsyncSession,
    employee_id: int,
    content: bytes,
    content_type: str,
):
    employee = await get_employee(db, employee_id)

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
            # The new photo is already saved.
            # Old storage cleanup can be retried separately.
            pass

    return employee


async def get_employee_photo_url(
    db: AsyncSession,
    employee_id: int,
):
    employee = await get_employee(db, employee_id)

    if not employee.profile_photo_path:
        raise ValueError("Employee has no profile photo.")

    return await storage_service.create_signed_url(
        employee.profile_photo_path
    )


async def delete_employee_photo(
    db: AsyncSession,
    employee_id: int,
):
    employee = await get_employee(db, employee_id)

    if not employee.profile_photo_path:
        raise ValueError("Employee has no profile photo.")

    old_path = employee.profile_photo_path

    # Clear the database reference first.
    employee.profile_photo_path = None
    await db.commit()
    await db.refresh(employee)

    # Delete the old object from Supabase.
    try:
        await storage_service.delete_employee_photo(old_path)
    except Exception as error:
        raise RuntimeError(
            "Photo reference was removed, but storage cleanup failed."
        ) from error

    return employee
