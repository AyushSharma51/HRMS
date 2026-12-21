from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Role
from app.core.security import hash_password
from app.models.user import User
from app.repositories import (
    employee_repository,
    user_repository,
)
from app.schemas.user import UserCreate, UserUpdate


async def create_user(
    db: AsyncSession,
    user_data: UserCreate,
    current_user: User
) -> User:
    employee = await employee_repository.get_employee_by_code(
        db, user_data.employee_code.strip()
    )

    if not employee or employee.is_deleted:
        raise ValueError("Employee not found or inactive.")

    if employee.employment_status != "Active":
        raise ValueError("Employee is not currently active.")

    if not employee.email:
        raise ValueError("Employee does not have an email address.")

    existing_user = await user_repository.get_user_by_employee_id(
        db, employee.id
    )

    if existing_user:
        raise ValueError("This employee already has a user account.")

    email = employee.email.strip().lower()

    existing_email = await user_repository.get_user_by_email(
        db, email
    )

    if existing_email:
        raise ValueError("An account with this email already exists.")

    if current_user.role == Role.HR.value:
        if user_data.role != Role.EMPLOYEE:
            raise ValueError("HR can only create employee accounts.")

    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise ValueError(
            "You are not allowed to create user accounts."
        )

    return await user_repository.create_user(
        db,
        {
            "employee_id": employee.id,
            "email": email,
            "hashed_password": hash_password(user_data.password),
            "role": user_data.role.value,
            "is_active": True,
        }
    )


async def get_users(db: AsyncSession) -> list[User]:
    return await user_repository.get_all_users(db)


async def get_user(
    db: AsyncSession,
    user_id: int
) -> User:
    user = await user_repository.get_user_by_id(
        db, user_id
    )

    if not user:
        raise ValueError("User account not found.")

    return user


async def update_user(
    db: AsyncSession,
    user_id: int,
    user_data: UserUpdate,
    current_user: User
) -> User:
    user = await get_user(db, user_id)

    update_data = user_data.model_dump(exclude_unset=True)

    if not update_data:
        raise ValueError("No update fields provided.")

    if "role" in update_data:
        new_role = update_data["role"]

        if new_role is None:
            raise ValueError("Role cannot be empty.")

        if current_user.role == Role.HR.value:
            if new_role != Role.EMPLOYEE:
                raise ValueError("HR cannot assign privileged roles.")

            if user.role != Role.EMPLOYEE.value:
                raise ValueError(
                    "HR cannot modify privileged accounts."
                )

        update_data["role"] = new_role.value

    if current_user.role == Role.HR.value:
        if user.role != Role.EMPLOYEE.value:
            raise ValueError(
                "HR cannot modify privileged accounts."
            )

    return await user_repository.update_user(
        db, user, update_data
    )


async def deactivate_user(
    db: AsyncSession,
    user_id: int,
    current_user: User
) -> User:
    user = await get_user(db, user_id)

    if user.id == current_user.id:
        raise ValueError(
            "You cannot deactivate your own account."
        )

    if current_user.role == Role.HR.value:
        if user.role != Role.EMPLOYEE.value:
            raise ValueError(
                "HR cannot deactivate privileged accounts."
            )

    return await user_repository.deactivate_user(
        db, user
    )
