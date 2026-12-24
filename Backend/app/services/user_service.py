import hashlib
import json

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role
from app.core.access_control import get_user_company_id
from app.core.security import hash_password
from app.core.cache import (
    get_cache,
    set_cache,
    delete_cache_pattern,
)
from app.models.employee import Employee
from app.models.user import User
from app.repositories import (
    employee_repository,
    user_repository,
)
from app.schemas.user import UserCreate, UserUpdate


USER_CACHE_TTL = 120


def user_cache_key(
    current_user: User,
    *,
    company_id: int | None = None,
) -> str:
    """Generate a user-specific cache key."""

    payload = {
        "user_id": current_user.id,
        "role": current_user.role,
        "company_id": company_id,
    }

    serialized = json.dumps(
        payload,
        sort_keys=True,
        default=str,
    )

    key_hash = hashlib.sha256(
        serialized.encode()
    ).hexdigest()

    return f"user:list:{key_hash}"


async def invalidate_user_cache() -> None:
    """Invalidate all cached user lists."""

    await delete_cache_pattern("user:list:*")


def serialize_users_for_cache(
    users: list[User],
) -> list[dict]:
    """
    Serialize users without storing password hashes
    in the cache.
    """

    return [
        {
            column.name: getattr(user, column.name)
            for column in User.__table__.columns
            if column.name != "hashed_password"
        }
        for user in users
    ]


async def verify_user_access(
    db: AsyncSession,
    target_user: User,
    current_user: User,
) -> None:
    if current_user.role == Role.ADMIN.value:
        return

    if current_user.role != Role.HR.value:
        raise PermissionError(
            "You are not allowed to manage user accounts."
        )

    if target_user.role != Role.EMPLOYEE.value:
        raise PermissionError(
            "HR cannot manage privileged user accounts."
        )

    result = await db.execute(
        select(Employee.company_id).where(
            Employee.id == target_user.employee_id,
            Employee.is_deleted.is_(False),
        )
    )

    target_company_id = result.scalar_one_or_none()

    if target_company_id is None:
        raise ValueError("Employee record not found.")

    current_company_id = await get_user_company_id(
        db, current_user
    )

    if target_company_id != current_company_id:
        raise PermissionError(
            "You cannot manage users from another company."
        )


async def create_user(
    db: AsyncSession,
    user_data: UserCreate,
    current_user: User,
) -> User:
    employee = await employee_repository.get_employee_by_code(
        db, user_data.employee_code.strip()
    )

    if employee is None or employee.is_deleted:
        raise ValueError("Employee not found or inactive.")

    if employee.employment_status != "Active":
        raise ValueError("Employee is not currently active.")

    if not employee.email:
        raise ValueError("Employee does not have an email address.")

    if current_user.role == Role.HR.value:
        current_company_id = await get_user_company_id(
            db, current_user
        )

        if employee.company_id != current_company_id:
            raise PermissionError(
                "You cannot create accounts for another company."
            )

        if user_data.role != Role.EMPLOYEE:
            raise PermissionError(
                "HR can only create employee accounts."
            )

    elif current_user.role != Role.ADMIN.value:
        raise PermissionError(
            "You are not allowed to create user accounts."
        )

    existing_user = await user_repository.get_user_by_employee_id(
        db, employee.id
    )

    if existing_user:
        raise ValueError(
            "This employee already has a user account."
        )

    email = employee.email.strip().lower()

    existing_email = await user_repository.get_user_by_email(
        db, email
    )

    if existing_email:
        raise ValueError(
            "An account with this email already exists."
        )

    user = await user_repository.create_user(
        db,
        {
            "employee_id": employee.id,
            "email": email,
            "hashed_password": hash_password(user_data.password),
            "role": user_data.role.value,
            "is_active": True,
        },
    )

    await invalidate_user_cache()

    return user


async def get_users(
    db: AsyncSession,
    current_user: User,
) -> list[User] | list[dict]:
    company_id = None

    if current_user.role == Role.ADMIN.value:
        pass

    elif current_user.role == Role.HR.value:
        company_id = await get_user_company_id(
            db, current_user
        )

        if company_id is None:
            raise PermissionError(
                "Your account is not associated with a company."
            )

    else:
        raise PermissionError(
            "You are not allowed to view user accounts."
        )

    # Generate cache key after resolving the user's access scope.
    cache_key = user_cache_key(
        current_user,
        company_id=company_id,
    )

    cached_users = await get_cache(cache_key)

    if cached_users is not None:
        return cached_users

    if current_user.role == Role.ADMIN.value:
        users = await user_repository.get_all_users(db)

    else:
        statement = (
            select(User)
            .join(Employee, User.employee_id == Employee.id)
            .where(
                Employee.company_id == company_id,
                Employee.is_deleted.is_(False),
                User.role == Role.EMPLOYEE.value,
            )
            .order_by(User.id)
        )

        result = await db.execute(statement)
        users = list(result.scalars().all())

    cache_data = serialize_users_for_cache(users)

    await set_cache(
        cache_key,
        cache_data,
        ttl=USER_CACHE_TTL,
    )

    return users


async def get_user(
    db: AsyncSession,
    user_id: int,
    current_user: User,
) -> User:
    user = await user_repository.get_user_by_id(
        db, user_id
    )

    if user is None:
        raise ValueError("User account not found.")

    await verify_user_access(
        db, user, current_user
    )

    return user


async def update_user(
    db: AsyncSession,
    user_id: int,
    user_data: UserUpdate,
    current_user: User,
) -> User:
    user = await get_user(
        db, user_id, current_user
    )

    update_data = user_data.model_dump(
        exclude_unset=True
    )

    if not update_data:
        raise ValueError("No update fields provided.")

    if "role" in update_data:
        new_role = update_data["role"]

        if new_role is None:
            raise ValueError("Role cannot be empty.")

        if (
            current_user.role == Role.HR.value
            and new_role != Role.EMPLOYEE
        ):
            raise PermissionError(
                "HR cannot assign privileged roles."
            )

        update_data["role"] = new_role.value

    # Do not permit password changes through this endpoint
    # unless the schema explicitly supports a secure password workflow.
    if "hashed_password" in update_data:
        raise ValueError(
            "Password cannot be changed through this endpoint."
        )

    updated_user = await user_repository.update_user(
        db, user, update_data
    )

    await invalidate_user_cache()

    return updated_user


async def deactivate_user(
    db: AsyncSession,
    user_id: int,
    current_user: User,
) -> User:
    user = await get_user(
        db, user_id, current_user
    )

    if user.id == current_user.id:
        raise ValueError(
            "You cannot deactivate your own account."
        )

    deactivated_user = await user_repository.deactivate_user(
        db, user
    )

    await invalidate_user_cache()

    return deactivated_user
