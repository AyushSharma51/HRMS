# Audit log repository: saves and reads records of user actions.

# select builds queries; AsyncSession runs them.
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Audit log database model.
from app.models.audit_log import AuditLog


# Saves one audit entry. The * means the values after db must be passed by name.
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
    # Reload to get database-generated values such as the ID.
    await db.refresh(entry)
    return entry


# Returns audit entries, newest first, with optional filters.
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

    # Apply only the filters that were given.
    if user_id is not None:
        statement = statement.where(AuditLog.user_id == user_id)
    if action is not None:
        statement = statement.where(AuditLog.action == action)
    if success is not None:
        statement = statement.where(AuditLog.success == success)

    # Pagination.
    statement = statement.offset(offset).limit(limit)
    result = await db.execute(statement)
    return list(result.scalars().all())