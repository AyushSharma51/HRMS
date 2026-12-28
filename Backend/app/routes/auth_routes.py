# Auth routes: login and current user details.

# FastAPI tools for routing, dependencies and HTTP errors.
from fastapi import APIRouter, Depends, HTTPException, status
# Reads the username and password from a login form.
from fastapi.security import OAuth2PasswordRequestForm
# Async database session type.
from sqlalchemy.ext.asyncio import AsyncSession

# Resolves the logged-in user from the token.
from app.core.permissions import get_current_user
# Provides a database session for each request.
from app.database import get_db
# User model, response schemas and authentication logic.
from app.models.user import User
from app.schemas.auth import TokenResponse, UserResponse
from app.services import auth_service


# All routes in this file start with /auth.
router = APIRouter(
    prefix="/auth",
    tags=["Auth"],
)


# POST /auth/login: checks credentials and returns an access token.
@router.post(
    "/login",
    response_model=TokenResponse,
)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    try:
        # The form's "username" field holds the email address.
        user = await auth_service.authenticate_user(
            db,
            form_data.username,
            form_data.password,
        )

    except ValueError as error:
        # One fixed message for every failure, so no account details are revealed.
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    # Send the token; the client includes it in later requests.
    return TokenResponse(
        access_token=auth_service.create_token_for_user(user),
        token_type="bearer",
    )


# GET /auth/me: returns the logged-in user's details.
@router.get(
    "/me",
    response_model=UserResponse,
)
async def get_me(
    current_user: User = Depends(get_current_user),
):
    return current_user