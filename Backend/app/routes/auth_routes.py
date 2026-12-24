
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.security import hash_password
from app.core.permissions import get_current_user
from app.database import get_db
from app.models.user import User
from app.repositories import user_repository
from app.schemas.auth import (
    TokenResponse,
    TotpSetupResponse,
    TotpVerifySetupRequest,
    UserResponse,
)
from app.services import auth_service, totp_service
from app.services.user_service import delete_cache_pattern  # not needed here, skip

from app.repositories import user_repository
from app.schemas.auth import (
    TokenResponse,
    TotpSetupResponse,
    TotpVerifySetupRequest,
    UserResponse,
    ChangePasswordRequest,
    ChangePasswordVerifyRequest,
    ChangePasswordVerifyResponse,
)
from app.services import auth_service, totp_service


router = APIRouter(
    prefix="/auth",
    tags=["Auth"],
)


@router.post(
    "/login",
    response_model=TokenResponse,
)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    try:
        user = await auth_service.authenticate_user(
            db,
            form_data.username,
            form_data.password,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error

    return TokenResponse(
        access_token=auth_service.create_token_for_user(user),
        token_type="bearer",
    )


@router.get(
    "/me",
    response_model=UserResponse,
)
async def get_me(
    current_user: User = Depends(get_current_user),
):
    return current_user

# --------------------------------------------------
# TOTP enrollment (requires login)
# --------------------------------------------------

@router.post(
    "/totp/setup",
    response_model=TotpSetupResponse,
)
async def totp_setup(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is already enabled.",
        )

    # Clean up any previous unconfirmed enrollment
    await db.execute(
        # remove old backup codes for this user
        __import__("sqlalchemy").delete(
            __import__("app.models.user_backup_code", fromlist=["UserBackupCode"]).UserBackupCode
        ).where(
            __import__("app.models.user_backup_code", fromlist=["UserBackupCode"]).UserBackupCode.user_id == current_user.id
        )
    )

    secret = totp_service.generate_secret()
    current_user.totp_secret = secret
    current_user.totp_enabled = False
    current_user.totp_last_used_counter = None
    await db.commit()

    backup_codes = totp_service.generate_backup_codes()
    from app.models.user_backup_code import UserBackupCode
    for code in backup_codes:
        db.add(UserBackupCode(
            user_id=current_user.id,
            code_hash=totp_service.hash_backup_code(code),
        ))
    await db.commit()

    uri = totp_service.provisioning_uri(secret, current_user.email)
    return TotpSetupResponse(
        secret=secret,
        provisioning_uri=uri,
        qr_code_base64=totp_service.qr_code_base64(uri),
        backup_codes=backup_codes,
    )


@router.post(
    "/totp/verify-setup",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def totp_verify_setup(
    payload: TotpVerifySetupRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is already enabled.",
        )
    if not current_user.totp_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Run /totp/setup first.",
        )

    ok, counter = totp_service.verify_totp(
        current_user.totp_secret,
        payload.code,
        current_user.totp_last_used_counter,
    )
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid authenticator code.",
        )

    current_user.totp_enabled = True
    current_user.totp_last_used_counter = counter
    await db.commit()
    
# --------------------------------------------------
# Change password (logged-in, TOTP-gated)
# --------------------------------------------------

@router.post(
    "/change-password/verify",
    response_model=ChangePasswordVerifyResponse,
)
async def change_password_verify(
    payload: ChangePasswordVerifyRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.totp_enabled or not current_user.totp_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is not enabled for this account.",
        )

    ok, counter = totp_service.verify_totp(
        current_user.totp_secret,
        payload.code,
        current_user.totp_last_used_counter,
    )
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid authenticator code.",
        )

    current_user.totp_last_used_counter = counter
    await db.commit()

    token = auth_service.create_change_password_token(current_user)
    return ChangePasswordVerifyResponse(change_token=token)


@router.post(
    "/change-password",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def change_password(
    payload: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.core.security import decode_access_token

    decoded = decode_access_token(payload.change_token)
    if not decoded or decoded.get("purpose") != "change_password":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired change token.",
        )
    if str(decoded.get("sub")) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token does not match this account.",
        )

    user = await user_repository.get_user_by_id(db, current_user.id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    user.hashed_password = hash_password(payload.new_password)
    await db.commit()