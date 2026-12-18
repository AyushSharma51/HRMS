from sqlalchemy.orm import Session

from app.core.security import create_access_token, verify_password
from app.models.user import User
from app.repositories import user_repository


def authenticate_user(db: Session, email: str, password: str) -> User:
    # Verify the credentials before any token is issued.
    user = user_repository.get_user_by_email(db, email)

    if user is None or not verify_password(password, user.hashed_password):
        # Same message for both cases, so we do not reveal which emails exist.
        raise ValueError("Incorrect email or password.")

    if not user.is_active:
        raise ValueError("This account is inactive.")

    return user


def create_token_for_user(user: User) -> str:
    # The claims are used by the frontend and by role guards.
    return create_access_token(
        subject=str(user.id),
        claims={
            "email": user.email,
            "role": user.role,
            "employee_id": user.employee_id,
        },
    )
