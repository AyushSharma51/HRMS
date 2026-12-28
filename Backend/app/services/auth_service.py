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
 
def create_password_change_token(user: User, minutes: int = 5) -> str:
    claims = {}
    if user.password_reset_nonce:
        claims["nonce"] = user.password_reset_nonce
    return create_scoped_token(
        subject=str(user.id),
        purpose="password_change",
        minutes=minutes,
        claims=claims if claims else None,
    )
 
def create_reset_challenge_token(user: User) -> str:
    return create_scoped_token(
        subject=str(user.id),
        purpose="reset_challenge",
        minutes=5,
        claims={"nonce": user.password_reset_nonce},
    )
       
async def log_audit(
    db: AsyncSession,
    action: str,
    *,
    user_id: int | None = None,
    email: str | None = None,
    ip: str | None = None,
    success: bool = True,
    detail: str | None = None,
) -> None:
    from app.repositories import audit_repository
 
    try:
        await audit_repository.create_audit_log(
            db,
            action=action,
            user_id=user_id,
            email=email,
            ip_address=ip,
            success=success,
            detail=detail,
        )
    except Exception:
        # Audit logging must never break the main flow.
        import logging
        logging.getLogger("audit").exception(
            "Failed to write audit log for action=%s", action
        )
has context menu