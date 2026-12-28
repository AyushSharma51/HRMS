from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User
from app.models.employee import Employee
from datetime import datetime, timezone
from app.models.user_backup_code import UserBackupCode


SORTABLE_COLUMNS = {
    "id": User.id,
    "email": User.email,
    "role": User.role,
    "is_active": User.is_active,
    "created_at": User.created_at,
    "updated_at": User.updated_at,
}

async def create_user(
    db: AsyncSession,
    user_data: dict,
) -> User:
    user = User(**user_data)

    db.add(user)
    await db.commit()
    await db.refresh(user)

    return user


async def get_user_by_id(
    db: AsyncSession,
    user_id: int,
) -> User | None:
    return await db.get(User, user_id)


async def get_user_by_email(
    db: AsyncSession,
    email: str,
) -> User | None:
    statement = select(User).where(
        User.email == email.strip().lower()
    )

    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def get_user_by_employee_id(
    db: AsyncSession,
    employee_id: int,
) -> User | None:
    statement = select(User).where(
        User.employee_id == employee_id
    )

    result = await db.execute(statement)
    return result.scalar_one_or_none()


async def get_users(
    db: AsyncSession,
    *,
    role: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    sort_by: str = "id",
    sort_order: str = "asc",
    page: int = 1,
    page_size: int = 10,
    company_id: int | None = None,
) -> tuple[list[User], int]:
    # Join Employee only when filtering by company or searching by name/code.
    need_join = bool(search and search.strip()) or company_id is not None

    conditions = []

    if role is not None:
        conditions.append(User.role == role)

    if is_active is not None:
        conditions.append(User.is_active.is_(is_active))

    if company_id is not None:
        conditions.append(Employee.company_id == company_id)
        conditions.append(Employee.is_deleted.is_(False))
        conditions.append(User.role == "employee")

    if search and search.strip():
        term = f"%{search.strip()}%"
        if need_join:
            conditions.append(
                or_(
                    User.email.ilike(term),
                    Employee.first_name.ilike(term),
                    Employee.last_name.ilike(term),
                    Employee.employee_code.ilike(term),
                )
            )
        else:
            conditions.append(User.email.ilike(term))

    if need_join:
        statement = select(User).join(
            Employee, User.employee_id == Employee.id
        )
        count_statement = select(func.count()).select_from(User).join(
            Employee, User.employee_id == Employee.id
        )
    else:
        statement = select(User)
        count_statement = select(func.count()).select_from(User)

    if conditions:
        statement = statement.where(*conditions)
        count_statement = count_statement.where(*conditions)

    total = await db.scalar(count_statement) or 0

    sort_column = SORTABLE_COLUMNS.get(sort_by, User.id)
    ordering = (
        sort_column.asc() if sort_order == "asc" else sort_column.desc()
    )
    statement = statement.order_by(ordering, User.id.desc())

    offset = (page - 1) * page_size
    statement = statement.offset(offset).limit(page_size)

    result = await db.execute(statement)
    return list(result.scalars().all()), total


async def update_user(
    db: AsyncSession,
    user: User,
    update_data: dict,
) -> User:
    for field, value in update_data.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)

    return user


async def deactivate_user(
    db: AsyncSession,
    user: User,
) -> User:
    user.is_active = False

    await db.commit()
    await db.refresh(user)

    return user


async def get_users_by_company(
    db: AsyncSession,
    company_id: int,
) -> list[User]:
    statement = (
        select(User)
        .join(
            Employee,
            User.employee_id == Employee.id,
        )
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
            User.role == "employee",
        )
        .order_by(User.id)
    )

    result = await db.execute(statement)
    return list(result.scalars().all())

async def get_backup_codes(
    db: AsyncSession,
    user_id: int,
) -> list[UserBackupCode]:
    statement = select(UserBackupCode).where(
        UserBackupCode.user_id == user_id
    )
    result = await db.execute(statement)
    return list(result.scalars().all())


async def mark_backup_code_used(
    db: AsyncSession,
    code_id: int,
) -> None:
    code = await db.get(UserBackupCode, code_id)
    if code is not None:
        code.used_at = datetime.now(timezone.utc)
        await db.commit()