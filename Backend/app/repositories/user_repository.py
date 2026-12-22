from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User
from app.models.employee import Employee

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


async def get_all_users(
    db: AsyncSession,
) -> list[User]:
    statement = select(User).order_by(User.id)

    result = await db.execute(statement)
    return list(result.scalars().all())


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
