from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Employee


def create_employee(db: Session, employee_data: dict) -> Employee:
    # Create an employee object from the provided data.
    employee = Employee(**employee_data)

    db.add(employee)
    db.commit()
    db.refresh(employee)

    return employee


def get_employee_by_id(
    db: Session,
    employee_id: int
) -> Employee | None:
    # Retrieve an employee using the internal database ID.
    return db.get(Employee, employee_id)


def get_employee_by_code(
    db: Session,
    employee_code: str
) -> Employee | None:
    # Retrieve an employee using the company-specific employee code.
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(Employee.employee_code == employee_code)
    )

    return db.scalar(statement)


def get_all_employees(db: Session) -> list[Employee]:
    # Retrieve all employees along with their company and designation.
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .order_by(Employee.first_name)
    )

    return list(db.scalars(statement).all())


def get_employees_by_company(
    db: Session,
    company_id: int
) -> list[Employee]:
    # Retrieve employees belonging to a company,
    # along with their designation details.
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.designation),
        )
        .where(Employee.company_id == company_id)
        .order_by(Employee.first_name)
    )

    return list(db.scalars(statement).all())


def update_employee(
    db: Session,
    employee: Employee,
    update_data: dict
) -> Employee:
    # Update only the fields provided by the caller.
    for field, value in update_data.items():
        setattr(employee, field, value)

    db.commit()
    db.refresh(employee)

    return employee