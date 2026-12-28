# Authentication service: checks login credentials and creates access tokens.

# Async database session type.
from sqlalchemy.ext.asyncio import AsyncSession

# Security helpers: create a token and check a password against its hash.
from app.core.security import create_access_token, verify_password
# User database model and its data access layer.
from app.models.user import User
from app.repositories import user_repository


# Returns the user if the credentials are valid and the account is active.
# Raises ValueError otherwise.
async def authenticate_user(
    db: AsyncSession,
    email: str,
    password: str,
) -> User:
    # Look up the account by email.
    user = await user_repository.get_user_by_email(db, email)

    # One message for both cases, so it doesn't reveal which emails exist.
    if user is None or not verify_password(
        password,
        user.hashed_password,
    ):
        raise ValueError("Incorrect email or password.")

    # Checked after the password, so only valid credentials reach this.
    if not user.is_active:
        raise ValueError("This account is inactive.")

    return user


# Builds an access token for an authenticated user.
def create_token_for_user(user: User) -> str:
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