from datetime import datetime, timezone


from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Employee


def create_employee(db: Session, employee_data: dict) -> Employee:
    employee = Employee(**employee_data)

    db.add(employee)
    db.commit()
    db.refresh(employee)

    return employee


def get_employee_by_id(
    db: Session,
    employee_id: int
) -> Employee | None:
    # Retrieve only active employees.
    statement = select(Employee).where(
        Employee.id == employee_id,
        Employee.is_deleted.is_(False)
    )

    return db.scalar(statement)


def get_employee_by_code(
    db: Session,
    employee_code: str
) -> Employee | None:

    statement = select(Employee).where(
        Employee.employee_code == employee_code)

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

    # Include deleted employees to prevent employee-code reuse.
    statement = select(Employee).order_by(Employee.first_name)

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


def get_active_employees(db: Session) -> list[Employee]:
    statement = (
        select(Employee)
        .where(Employee.is_deleted.is_(False))
        .order_by(Employee.first_name)
    )

    return list(db.scalars(statement).all())


def get_active_employees_by_company(
    db: Session,
    company_id: int
) -> list[Employee]:
    statement = (
        select(Employee)
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False)
        )
        .order_by(Employee.first_name)
    )

    return list(db.scalars(statement).all())


def soft_delete_employee(
    db: Session,
    employee: Employee
) -> Employee:
    employee.is_deleted = True
    employee.deleted_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(employee)

    return employee


def get_deleted_employees(
    db: Session,
    company_id: int | None = None
) -> list[Employee]:
    statement = select(Employee).where(
        Employee.is_deleted.is_(True)
    )

    if company_id is not None:
        statement = statement.where(
            Employee.company_id == company_id
        )

    statement = statement.order_by(Employee.first_name)

    return list(db.scalars(statement).all())


def get_deleted_employee_by_id(
    db: Session,
    employee_id: int
) -> Employee | None:
    statement = select(Employee).where(
        Employee.id == employee_id,
        Employee.is_deleted.is_(True)
    )

    return db.scalar(statement)


def restore_employee(
    db: Session,
    employee: Employee
) -> Employee:
    employee.is_deleted = False
    employee.deleted_at = None

    db.commit()
    db.refresh(employee)

    return employee


def update_employee(
    db: Session,
    employee: Employee,
    update_data: dict
) -> Employee:
    for field, value in update_data.items():
        setattr(employee, field, value)

    db.commit()
    db.refresh(employee)

    return employee