# Employee repository: database queries for the Employee model.

# Used to record the deletion time in UTC.
from datetime import datetime, timezone
# Query tools, async session, eager loading and the Employee model.
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models import Employee

# Only these columns can be used for sorting.
EMPLOYEE_SORT_FIELDS = {
    "id": Employee.id,
    "employee_code": Employee.employee_code,
    "first_name": Employee.first_name,
    "last_name": Employee.last_name,
    "email": Employee.email,
    "joining_date": Employee.joining_date,
    "employment_status": Employee.employment_status,
    "employment_type": Employee.employment_type,
    "city": Employee.city,
    "created_at": Employee.created_at,
    "updated_at": Employee.updated_at,
}


# Inserts a new employee and returns the saved record.
async def create_employee(
    db: AsyncSession,
    employee_data: dict,
) -> Employee:
    employee = Employee(**employee_data)

    try:
        db.add(employee)
        await db.commit()
        await db.refresh(employee)
        return employee
    except Exception:
        await db.rollback()
        raise


# Returns a non-deleted employee with company and designation, or None.
async def get_employee_by_id(
    db: AsyncSession,
    employee_id: int,
) -> Employee | None:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(
            Employee.id == employee_id,
            Employee.is_deleted.is_(False),
        )
    )
    return result.scalar_one_or_none()


# Returns the employee with this code (deleted or not), or None.
async def get_employee_by_code(
    db: AsyncSession,
    employee_code: str,
) -> Employee | None:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(Employee.employee_code == employee_code)
    )
    return result.scalar_one_or_none()


# Returns all employees, including deleted ones.
async def get_all_employees(
    db: AsyncSession,
) -> list[Employee]:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .order_by(Employee.first_name)
    )
    return list(result.scalars().all())


# Returns all employees of one company, including deleted ones.
async def get_employees_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Employee]:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.designation)
        )
        .where(Employee.company_id == company_id)
        .order_by(Employee.first_name)
    )
    return list(result.scalars().all())


# Returns all non-deleted employees.
async def get_active_employees(
    db: AsyncSession,
) -> list[Employee]:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(Employee.is_deleted.is_(False))
        .order_by(Employee.first_name)
    )
    return list(result.scalars().all())


# Returns non-deleted employees of one company.
async def get_active_employees_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[Employee]:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
        )
        .order_by(Employee.first_name)
    )
    return list(result.scalars().all())


# Returns one page of filtered, sorted employees and the total count.
async def get_employee_records(
    db: AsyncSession,
    *,
    is_deleted: bool = False,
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
) -> tuple[list[Employee], int]:

    # Start with either active or deleted employees.
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(
            Employee.is_deleted.is_(is_deleted)
        )
    )

    # -----------------------------
    # Filters
    # -----------------------------

    if company_id is not None:
        statement = statement.where(
            Employee.company_id == company_id
        )

    if designation_id is not None:
        statement = statement.where(
            Employee.designation_id == designation_id
        )

    if employment_status:
        statement = statement.where(
            Employee.employment_status == employment_status
        )

    if employment_type:
        statement = statement.where(
            Employee.employment_type == employment_type
        )

    # ilike is a case-insensitive partial match.
    if city:
        statement = statement.where(
            Employee.city.ilike(f"%{city.strip()}%")
        )

    if state:
        statement = statement.where(
            Employee.state.ilike(f"%{state.strip()}%")
        )

    if joining_from is not None:
        statement = statement.where(
            Employee.joining_date >= joining_from
        )

    if joining_to is not None:
        statement = statement.where(
            Employee.joining_date <= joining_to
        )

    if search:
        search_term = f"%{search.strip()}%"

        statement = statement.where(
            or_(
                Employee.employee_code.ilike(search_term),
                Employee.first_name.ilike(search_term),
                Employee.last_name.ilike(search_term),
                Employee.email.ilike(search_term),
                Employee.phone.ilike(search_term),
            )
        )

    # -----------------------------
    # Total count before pagination
    # -----------------------------

    # Ordering is removed because it is not needed for counting.
    count_statement = (
        select(func.count())
        .select_from(
            statement.order_by(None).subquery()
        )
    )

    total = await db.scalar(count_statement) or 0

    # -----------------------------
    # Sorting
    # -----------------------------

    sort_column = EMPLOYEE_SORT_FIELDS.get(sort_by)

    if sort_column is None:
        raise ValueError(
            f"Invalid sort field: {sort_by}"
        )

    # nullslast() puts empty values at the end; the ID breaks ties.
    if sort_order == "desc":
        statement = statement.order_by(
            sort_column.desc().nullslast(),
            Employee.id.desc(),
        )
    else:
        statement = statement.order_by(
            sort_column.asc().nullslast(),
            Employee.id.asc(),
        )

    # -----------------------------
    # Pagination
    # -----------------------------

    # Skip the records on earlier pages.
    offset = (page - 1) * page_size

    statement = (
        statement
        .offset(offset)
        .limit(page_size)
    )

    result = await db.execute(statement)

    employees = list(result.scalars().all())

    return employees, total


# Soft delete: marks the employee as deleted but keeps the record.
async def soft_delete_employee(
    db: AsyncSession,
    employee: Employee,
) -> Employee:
    employee.is_deleted = True
    employee.deleted_at = datetime.now(timezone.utc)

    try:
        await db.commit()
        await db.refresh(employee)
        return employee
    except Exception:
        await db.rollback()
        raise


# Returns deleted employees, optionally for one company.
async def get_deleted_employees(
    db: AsyncSession,
    company_id: int | None = None,
) -> list[Employee]:
    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(Employee.is_deleted.is_(True))
    )

    if company_id is not None:
        statement = statement.where(
            Employee.company_id == company_id
        )

    result = await db.execute(
        statement.order_by(Employee.first_name)
    )

    return list(result.scalars().all())


# Returns a deleted employee by ID, or None.
async def get_deleted_employee_by_id(
    db: AsyncSession,
    employee_id: int,
) -> Employee | None:
    result = await db.execute(
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(
            Employee.id == employee_id,
            Employee.is_deleted.is_(True),
        )
    )
    return result.scalar_one_or_none()


# Clears the deleted flag and deletion time.
async def restore_employee(
    db: AsyncSession,
    employee: Employee,
) -> Employee:
    employee.is_deleted = False
    employee.deleted_at = None

    try:
        await db.commit()
        await db.refresh(employee)
        return employee
    except Exception:
        await db.rollback()
        raise


# Sets each given field on the employee and saves the changes.
async def update_employee(
    db: AsyncSession,
    employee: Employee,
    update_data: dict,
) -> Employee:
    for field, value in update_data.items():
        setattr(employee, field, value)

    try:
        await db.commit()
        await db.refresh(employee)
        return employee
    except Exception:
        await db.rollback()
        raise
# Returns employees eligible for bulk payroll generation.
# Only active, non-deleted employees who joined by the period end are included.
async def get_employees_for_payroll_generation(
    db: AsyncSession,
    *,
    period_end,
    company_id: int | None = None,
) -> list[Employee]:

    statement = (
        select(Employee)
        .options(
            selectinload(Employee.company),
            selectinload(Employee.designation),
        )
        .where(
            Employee.is_deleted.is_(False),
            Employee.employment_status == "Active",
            Employee.joining_date <= period_end,
        )
    )

    # HR users are restricted to their own company.
    # Admin passes company_id=None to include all companies.
    if company_id is not None:
        statement = statement.where(
            Employee.company_id == company_id
        )

    statement = statement.order_by(
        Employee.company_id,
        Employee.first_name,
        Employee.last_name,
    )

    result = await db.execute(statement)

    return list(result.scalars().all())