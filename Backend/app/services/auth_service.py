from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token, verify_password
from app.models.user import User
from app.repositories import user_repository
from app.core.security import create_scoped_token

async def authenticate_user(
    db: AsyncSession,
    email: str,
    password: str,
) -> User:
    user = await user_repository.get_user_by_email(db, email)

    if user is None or not verify_password(
        password,
        user.hashed_password,
    ):
        raise ValueError("Incorrect email or password.")

    if not user.is_active:
        raise ValueError("This account is inactive.")

    return user


def create_token_for_user(user: User) -> str:
    return create_access_token(
        subject=str(user.id),
        claims={
            "email": user.email,
            "role": user.role,
            "employee_id": user.employee_id,
        },
    )

def create_change_password_token(user: User) -> str:
    return create_scoped_token(
        subject=str(user.id),
        purpose="change_password",
        minutes=5,
    )
    
def create_reset_challenge_token(user: User) -> str:
    return create_scoped_token(
        subject=str(user.id),
        purpose="reset_challenge",
        minutes=5,
    )


def create_reset_password_token(user: User) -> str:
    return create_scoped_token(
        subject=str(user.id),
        purpose="reset_password",
        minutes=10,
    )