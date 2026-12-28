from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog


async def create_audit_log(
    db: AsyncSession,
    *,
    action: str,
    user_id: int | None = None,
    email: str | None = None,
    ip_address: str | None = None,
    success: bool = True,
    detail: str | None = None,
) -> AuditLog:
    entry = AuditLog(
        user_id=user_id,
        email=email,
        action=action,
        ip_address=ip_address,
        success=success,
        detail=detail,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


async def get_audit_logs(
    db: AsyncSession,
    *,
    user_id: int | None = None,
    action: str | None = None,
    success: bool | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[AuditLog]:
    statement = select(AuditLog).order_by(AuditLog.created_at.desc())

    if user_id is not None:
        statement = statement.where(AuditLog.user_id == user_id)
    if action is not None:
        statement = statement.where(AuditLog.action == action)
    if success is not None:
        statement = statement.where(AuditLog.success == success)

    statement = statement.offset(offset).limit(limit)
    result = await db.execute(statement)
    return list(result.scalars().all())