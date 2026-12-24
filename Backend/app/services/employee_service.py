# Employee service: business rules for employee codes, create, read, update, delete and restore.

# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Data access layer for company, designation and employee queries.
from app.repositories import (
    company_repository,
    designation_repository,
    employee_repository,
)
# Request schemas for creating and updating an employee.
from app.schemas.employee import EmployeeCreate, EmployeeUpdate


# Builds the next employee code: company code + number padded to at least 3 digits.
def generate_employee_code(db: Session, company_code: str) -> str:
    # Get existing employees to determine the next employee number.
    employees = employee_repository.get_all_employees(db)

    # Numbers already used with this company code.
    existing_numbers = []

    # Collect the numeric part of each matching employee code.
    for employee in employees:
        if employee.employee_code.startswith(company_code):
            suffix = employee.employee_code[len(company_code):]

            if suffix.isdigit():
                existing_numbers.append(int(suffix))

    # Next number is the highest used + 1, or 1 if none exist.
    next_number = max(existing_numbers, default=0) + 1

    return f"{company_code}{next_number:03d}"


# Creates an employee after validating company, designation and manager.
def create_employee(db: Session, employee_data: EmployeeCreate):
    # Verify that the company exists.
    company = company_repository.get_company_by_id(
        db, employee_data.company_id
    )

    if not company:
        raise ValueError("Company not found.")

    # Verify that the designation belongs to the selected company.
    if employee_data.designation_id is not None:
        designation = designation_repository.get_designation_by_id(
            db, employee_data.designation_id
        )

        if not designation:
            raise ValueError("Designation not found.")

        if designation.company_id != company.id:
            raise ValueError("Designation does not belong to this company.")

    # Verify the reporting manager, if provided.
    if employee_data.reporting_manager_id is not None:
        manager = employee_repository.get_employee_by_id(
            db, employee_data.reporting_manager_id
        )

        if not manager:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != company.id:
            raise ValueError("Reporting manager must belong to the same company.")

    # Convert the schema to a dictionary so the code can be added.
    data = employee_data.model_dump()

    # Generate the employee code automatically.
    data["employee_code"] = generate_employee_code(db, company.code)

    return employee_repository.create_employee(db, data)


# Returns active employees, for one company or for all companies.
def get_employees(db: Session, company_id: int | None = None):
    if company_id is not None:
        return employee_repository.get_active_employees_by_company(
            db, company_id
        )

    return employee_repository.get_active_employees(db)


# Returns one employee by ID. Missing and soft-deleted employees raise ValueError.
def get_employee(db: Session, employee_id: int):
    employee = employee_repository.get_employee_by_id(db, employee_id)

    if not employee or employee.is_deleted:
        raise ValueError("Employee not found.")

    return employee

# Updates only the fields sent in the request.
def update_employee(
    db: Session,
    employee_id: int,
    employee_data: EmployeeUpdate
):
    # Raises an error if the employee is missing or deleted.
    employee = get_employee(db, employee_id)

    # exclude_unset=True skips fields the client did not send.
    update_data = employee_data.model_dump(exclude_unset=True)

    # Determine the company after the update.
    new_company_id = update_data.get(
        "company_id", employee.company_id
    )

    company = company_repository.get_company_by_id(db, new_company_id)

    if not company:
        raise ValueError("Company not found.")

    # Validate the designation against the resulting company.
    designation_id = update_data.get(
        "designation_id", employee.designation_id
    )

    if designation_id is not None:
        designation = designation_repository.get_designation_by_id(
            db, designation_id
        )

        if not designation:
            raise ValueError("Designation not found.")

        if designation.company_id != new_company_id:
            raise ValueError("Designation does not belong to this company.")

    # Validate the reporting manager.
    manager_id = update_data.get(
        "reporting_manager_id", employee.reporting_manager_id
    )

    if manager_id is not None:
        # Block an employee from reporting to themselves.
        if manager_id == employee.id:
            raise ValueError("An employee cannot be their own reporting manager.")

        manager = employee_repository.get_employee_by_id(db, manager_id)

        if not manager:
            raise ValueError("Reporting manager not found.")

        if manager.company_id != new_company_id:
            raise ValueError("Reporting manager must belong to the same company.")

    return employee_repository.update_employee(
        db, employee, update_data
    )

# Soft delete: the record is kept and only marked as deleted.
def delete_employee(db: Session, employee_id: int):
    employee = get_employee(db, employee_id)

    if employee.is_deleted:
        raise ValueError("Employee is already deleted.")

    return employee_repository.soft_delete_employee(db, employee)


# Returns soft-deleted employees, optionally for one company.
def get_deleted_employees(
    db: Session,
    company_id: int | None = None
):
    return employee_repository.get_deleted_employees(
        db, company_id
    )


# Restores a soft-deleted employee.
def restore_employee(db: Session, employee_id: int):
    employee = employee_repository.get_deleted_employee_by_id(
        db, employee_id
    )

    if not employee:
        raise ValueError("Deleted employee not found.")

    return employee_repository.restore_employee(db, employee)