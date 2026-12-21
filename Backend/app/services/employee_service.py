from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories import (
    company_repository,
    designation_repository,
    employee_repository,
)
from app.schemas.employee import EmployeeCreate, EmployeeUpdate


async def generate_employee_code(
    db: AsyncSession,
    company_code: str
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
    employee_data: EmployeeCreate
):
    company = await company_repository.get_company_by_id(
        db, employee_data.company_id
    )

    if not company:
        raise ValueError("Company not found.")

    if employee_data.designation_id is not None:
        designation = await designation_repository.get_designation_by_id(
            db, employee_data.designation_id
        )

        if not designation:
            raise ValueError("Designation not found.")

        if designation.company_id != company.id:
            raise ValueError(
                "Designation does not belong to this company."
            )

    if employee_data.reporting_manager_id is not None:
        manager = await employee_repository.get_employee_by_id(
            db, employee_data.reporting_manager_id
        )

        if not manager:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != company.id:
            raise ValueError(
                "Reporting manager must belong to the same company."
            )

    data = employee_data.model_dump()

    data["employee_code"] = await generate_employee_code(
        db, company.code
    )

    return await employee_repository.create_employee(db, data)


async def get_employees(
    db: AsyncSession,
    company_id: int | None = None
):
    if company_id is not None:
        return await employee_repository.get_active_employees_by_company(
            db, company_id
        )

    return await employee_repository.get_active_employees(db)


async def get_employee(
    db: AsyncSession,
    employee_id: int
):
    employee = await employee_repository.get_employee_by_id(
        db, employee_id
    )

    if not employee or employee.is_deleted:
        raise ValueError("Employee not found.")

    return employee


async def update_employee(
    db: AsyncSession,
    employee_id: int,
    employee_data: EmployeeUpdate
):
    employee = await get_employee(db, employee_id)

    update_data = employee_data.model_dump(exclude_unset=True)

    new_company_id = update_data.get(
        "company_id", employee.company_id
    )

    company = await company_repository.get_company_by_id(
        db, new_company_id
    )

    if not company:
        raise ValueError("Company not found.")

    designation_id = update_data.get(
        "designation_id", employee.designation_id
    )

    if designation_id is not None:
        designation = await designation_repository.get_designation_by_id(
            db, designation_id
        )

        if not designation:
            raise ValueError("Designation not found.")

        if designation.company_id != new_company_id:
            raise ValueError(
                "Designation does not belong to this company."
            )

    manager_id = update_data.get(
        "reporting_manager_id", employee.reporting_manager_id
    )

    if manager_id is not None:
        if manager_id == employee.id:
            raise ValueError(
                "An employee cannot be their own reporting manager."
            )

        manager = await employee_repository.get_employee_by_id(
            db, manager_id
        )

        if not manager:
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
    employee_id: int
):
    employee = await get_employee(db, employee_id)

    return await employee_repository.soft_delete_employee(
        db, employee
    )


async def get_deleted_employees(
    db: AsyncSession,
    company_id: int | None = None
):
    return await employee_repository.get_deleted_employees(
        db, company_id
    )


async def restore_employee(
    db: AsyncSession,
    employee_id: int
):
    employee = await employee_repository.get_deleted_employee_by_id(
        db, employee_id
    )

    if not employee:
        raise ValueError("Deleted employee not found.")

    return await employee_repository.restore_employee(
        db, employee
    )
