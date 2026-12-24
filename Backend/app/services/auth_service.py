# Authentication service: checks login credentials and creates access tokens.

# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Security helpers: create the token and check a password against its hash.
from app.core.security import create_access_token, verify_password
# User database model.
from app.models.user import User
# Data access layer for user queries.
from app.repositories import user_repository


# Returns the user if the email and password are valid and the account is active.
# Raises ValueError otherwise.
def authenticate_user(db: Session, email: str, password: str) -> User:
    # Verify the credentials before any token is issued.
    user = user_repository.get_user_by_email(db, email)

    # Fail if no user has this email, or the password does not match the stored hash.
    if user is None or not verify_password(password, user.hashed_password):
        # Same message for both cases, so we do not reveal which emails exist.
        raise ValueError("Incorrect email or password.")

    # Checked after the password, so only someone with valid credentials sees this.
    if not user.is_active:
        raise ValueError("This account is inactive.")

    return user


# Builds an access token for an already authenticated user.
def create_token_for_user(user: User) -> str:
    # The claims are used by the frontend and by role guards.
    return create_access_token(
        # The subject identifies the user; it is stored as a string.
        subject=str(user.id),
        # Extra user details included in the token.
        claims={
            "email": user.email,
            "role": user.role,
            "employee_id": user.employee_id,
        },
    )