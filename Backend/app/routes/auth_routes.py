from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession
 
from app.core.permissions import get_current_user, get_current_user_optional
from app.core.rate_limit import check_rate_limit, client_ip
from app.core.security import (
    decode_access_token,
    decrypt_totp_secret,
    encrypt_totp_secret,
    hash_password,
)
from app.database import get_db
from app.models.user import User
from app.models.user_backup_code import UserBackupCode
from app.repositories import user_repository
from app.schemas.auth import (
    BackupCodeVerifyRequest,
    ForgotPasswordRequest,
    ForgotPasswordVerifyBackupRequest,
    PasswordChangeVerifyRequest,
    PasswordChangeVerifyResponse,
    SetPasswordRequest,
    TokenResponse,
    TotpSetupResponse,
    TotpVerifySetupRequest,
    UserResponse,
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
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    await check_rate_limit(
            f"login:{client_ip(request)}", limit=50, window_seconds=900
        )
    try:
        user = await auth_service.authenticate_user(
            db,
            form_data.username,
            form_data.password,
        )
 
    except ValueError as error:
        await auth_service.log_audit(
            db,
            "login",
            email=form_data.username,
            ip=client_ip(request),
            success=False,
            detail="invalid credentials",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error
 
    await auth_service.log_audit(
        db,
        "login",
        user_id=user.id,
        email=user.email,
        ip=client_ip(request),
        success=True,
    )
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
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await check_rate_limit(
        f"totp-setup:{current_user.id}", limit=5, window_seconds=900
    )
    if current_user.totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is already enabled.",
        )
 
    # Clean up any previous unconfirmed enrollment
    await db.execute(
        delete(UserBackupCode).where(
            UserBackupCode.user_id == current_user.id
        )
    )
 
    secret = totp_service.generate_secret()
    current_user.totp_secret = encrypt_totp_secret(secret)
    current_user.totp_enabled = False
    current_user.totp_last_used_counter = None
 
    backup_codes = totp_service.generate_backup_codes()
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
    request: Request,
    payload: TotpVerifySetupRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await check_rate_limit(
        f"login:{client_ip(request)}", limit=50, window_seconds=900
    )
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
 
    plaintext_secret = decrypt_totp_secret(current_user.totp_secret)
    ok, counter = totp_service.verify_totp(
        plaintext_secret,
        payload.code,
        current_user.totp_last_used_counter,
    )
    if not ok:
        await auth_service.log_audit(
            db,
            "totp_verify",
            user_id=current_user.id,
            ip=client_ip(request),
            success=False,
            detail="invalid code",
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid authenticator code.",
        )
 
    current_user.totp_enabled = True
    current_user.totp_last_used_counter = counter
    await db.commit()
    await auth_service.log_audit(
        db,
        "totp_enrolled",
        user_id=current_user.id,
        email=current_user.email,
        ip=client_ip(request),
        success=True,
    )
   
# --------------------------------------------------
# Backup code verification (fallback when phone is lost)
# --------------------------------------------------
 
@router.post(
    "/change-password/verify-backup",
    response_model=PasswordChangeVerifyResponse,
)
async def change_password_verify_backup(
    request: Request,
    payload: BackupCodeVerifyRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await check_rate_limit(
        f"change-pw-backup:{current_user.id}", limit=5, window_seconds=900
    )
 
    if not current_user.totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is not enabled for this account.",
        )
 
    ok = await totp_service.verify_and_consume_backup_code(
        db, current_user, payload.code
    )
    if not ok:
        await auth_service.log_audit(
            db,
            "change_password_verify_backup",
            user_id=current_user.id,
            ip=client_ip(request),
            success=False,
            detail="invalid or used backup code",
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used backup code.",
        )
 
    await auth_service.log_audit(
        db,
        "change_password_verify_backup",
        user_id=current_user.id,
        email=current_user.email,
        ip=client_ip(request),
        success=True,
    )
 
    token = auth_service.create_password_change_token(current_user)
    return PasswordChangeVerifyResponse(password_change_token=token)
 
 
@router.post(
    "/forgot-password/verify-backup",
    response_model=PasswordChangeVerifyResponse,
)
async def forgot_password_verify_backup(
    request: Request,
    payload: ForgotPasswordVerifyBackupRequest,
    db: AsyncSession = Depends(get_db),
):
    await check_rate_limit(
        f"forgot-pw-backup:{client_ip(request)}", limit=5, window_seconds=900
    )
 
    decoded = decode_access_token(payload.challenge_token)
    if not decoded or decoded.get("purpose") != "reset_challenge":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired challenge token.",
        )
 
    user = await user_repository.get_user_by_id(
        db, int(decoded.get("sub"))
    )
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired challenge token.",
        )
 
    if not user.totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is not enabled for this account.",
        )
 
    ok = await totp_service.verify_and_consume_backup_code(
        db, user, payload.code
    )
    if not ok:
        await auth_service.log_audit(
            db,
            "forgot_password_verify_backup",
            user_id=user.id,
            ip=client_ip(request),
            success=False,
            detail="invalid or used backup code",
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used backup code.",
        )
 
    await auth_service.log_audit(
        db,
        "forgot_password_verify_backup",
        user_id=user.id,
        email=user.email,
        ip=client_ip(request),
        success=True,
    )
 
    password_change_token = auth_service.create_password_change_token(user)
    return PasswordChangeVerifyResponse(password_change_token=password_change_token)
 
# --------------------------------------------------
# Forgot password (entry point for unauthenticated users)
# --------------------------------------------------
 
@router.post(
    "/forgot-password",
    status_code=status.HTTP_200_OK,
)
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    await check_rate_limit(
        f"forgot-pw:{client_ip(request)}", limit=5, window_seconds=900
    )
    user = await user_repository.get_user_by_email(
        db, payload.email
    )
 
    if (
        user is None
        or not user.is_active
        or not user.totp_enabled
        or not user.totp_secret
    ):
        await auth_service.log_audit(
            db,
            "forgot_password",
            user_id=user.id if user else None,
            email=payload.email,
            ip=client_ip(request),
            success=False,
            detail="account not found or not enrolled",
        )
        return {
            "message": "If an account exists and is enrolled, you may proceed.",
            "challenge_token": None,
        }
 
    import secrets as _secrets
    user.password_reset_nonce = _secrets.token_hex(32)
    await db.commit()
    token = auth_service.create_reset_challenge_token(user)
    await auth_service.log_audit(
        db,
        "forgot_password",
        user_id=user.id,
        email=user.email,
        ip=client_ip(request),
        success=True,
    )
    return {
        "message": "If an account exists and is enrolled, you may proceed.",
        "challenge_token": token,
    }
# --------------------------------------------------
# Unified password change (works for both logged-in and forgot-password)
# --------------------------------------------------
 
@router.post(
    "/verify-password-change",
    response_model=PasswordChangeVerifyResponse,
)
async def verify_password_change(
    request: Request,
    payload: PasswordChangeVerifyRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_current_user_optional),
):
    # Determine user: from JWT (logged in) or from challenge_token (forgot password)
    if current_user is not None:
        user = current_user
    else:
        if not payload.challenge_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Challenge token required for unauthenticated requests.",
            )
        decoded = decode_access_token(payload.challenge_token)
        if not decoded or decoded.get("purpose") != "reset_challenge":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired challenge token.",
            )
        user = await user_repository.get_user_by_id(db, int(decoded.get("sub")))
        if user is None or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired challenge token.",
            )
        if decoded.get("nonce") != user.password_reset_nonce:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired challenge token.",
            )
 
    if not user.totp_enabled or not user.totp_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Authenticator is not enabled for this account.",
        )
 
    # Rate limit per user
    await check_rate_limit(
        f"pw-verify:{user.id}", limit=5, window_seconds=900
    )
 
    plaintext_secret = decrypt_totp_secret(user.totp_secret)
    ok, counter = totp_service.verify_totp(
        plaintext_secret,
        payload.code,
        user.totp_last_used_counter,
    )
    if not ok:
        await auth_service.log_audit(
            db, "password_verify", user_id=user.id, ip=client_ip(request),
            success=False, detail="invalid code",
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid authenticator code.",
        )
 
    user.totp_last_used_counter = counter
    await db.commit()
 
    token = auth_service.create_password_change_token(user)
    await auth_service.log_audit(
        db, "password_verify", user_id=user.id, email=user.email,
        ip=client_ip(request), success=True,
    )
    return PasswordChangeVerifyResponse(password_change_token=token)
 
 
@router.post(
    "/set-password",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def set_password(
    request: Request,
    payload: SetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    decoded = decode_access_token(payload.password_change_token)
    if not decoded or decoded.get("purpose") != "password_change":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password change token.",
        )
 
    user = await user_repository.get_user_by_id(db, int(decoded.get("sub")))
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password change token.",
        )
 
    # Verify nonce if present (forgot-password flow)
    if decoded.get("nonce") and decoded.get("nonce") != user.password_reset_nonce:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password change token.",
        )
 
    from datetime import datetime, timezone
    user.hashed_password = hash_password(payload.new_password)
    user.password_changed_at = datetime.now(timezone.utc)
    user.password_reset_nonce = None  # clear nonce (single-use)
    await db.commit()
 
    await auth_service.log_audit(
        db, "set_password", user_id=user.id, email=user.email,
        ip=client_ip(request), success=True,
    )