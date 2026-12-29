
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.user import User
from app.models.ticket import Ticket
from app.models.ticket_message import TicketMessage


# --------------------------------------------------
# Ticket creation
# --------------------------------------------------

async def create_ticket(
    db: AsyncSession,
    ticket_data: dict,
) -> Ticket:
    ticket = Ticket(**ticket_data)

    db.add(ticket)
    await db.flush()
    await db.refresh(ticket)

    return ticket


# --------------------------------------------------
# Get ticket by ID
# --------------------------------------------------

async def get_ticket_by_id(
    db: AsyncSession,
    ticket_id: int,
) -> Ticket | None:
    result = await db.execute(
        select(Ticket)
        .options(
            selectinload(Ticket.employee),
            selectinload(Ticket.assigned_to),
            selectinload(Ticket.messages)
            .selectinload(TicketMessage.sender)
            .selectinload(User.employee),
        )
        .where(Ticket.id == ticket_id)
    )

    return result.scalar_one_or_none()


# --------------------------------------------------
# Get ticket by ticket number
# --------------------------------------------------

async def get_ticket_by_number(
    db: AsyncSession,
    ticket_number: str,
) -> Ticket | None:
    result = await db.execute(
        select(Ticket)
        .where(Ticket.ticket_number == ticket_number)
    )

    return result.scalar_one_or_none()


# --------------------------------------------------
# Get employee tickets
# --------------------------------------------------

async def get_employee_tickets(
    db: AsyncSession,
    employee_id: int,
    offset: int = 0,
    limit: int = 10,
) -> tuple[list[Ticket], int]:

    query = (
        select(Ticket)
        .options(
            selectinload(Ticket.assigned_to),
        )
        .where(Ticket.employee_id == employee_id)
    )

    count_query = (
        select(func.count())
        .select_from(Ticket)
        .where(Ticket.employee_id == employee_id)
    )

    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    result = await db.execute(
        query
        .order_by(Ticket.created_at.desc())
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total


# --------------------------------------------------
# Get all tickets (HR/Admin)
# --------------------------------------------------

async def get_all_tickets(
    db: AsyncSession,
    offset: int = 0,
    limit: int = 10,
    status: str | None = None,
    priority: str | None = None,
    category: str | None = None,
    employee_id: int | None = None,
    assigned_to_id: int | None = None,
) -> tuple[list[Ticket], int]:

    filters = []

    if status:
        filters.append(Ticket.status == status)

    if priority:
        filters.append(Ticket.priority == priority)

    if category:
        filters.append(Ticket.category == category)

    if employee_id is not None:
        filters.append(Ticket.employee_id == employee_id)

    if assigned_to_id is not None:
        filters.append(Ticket.assigned_to_id == assigned_to_id)

    count_query = (
        select(func.count())
        .select_from(Ticket)
        .where(*filters)
    )

    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    result = await db.execute(
        select(Ticket)
        .options(
            selectinload(Ticket.employee),
            selectinload(Ticket.assigned_to),
        )
        .where(*filters)
        .order_by(Ticket.created_at.desc())
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total


# --------------------------------------------------
# Update ticket
# --------------------------------------------------

async def update_ticket(
    db: AsyncSession,
    ticket: Ticket,
    update_data: dict,
) -> Ticket:

    for field, value in update_data.items():
        setattr(ticket, field, value)

    await db.flush()
    await db.refresh(ticket)

    return ticket


# --------------------------------------------------
# Assign ticket
# --------------------------------------------------

async def assign_ticket(
    db: AsyncSession,
    ticket: Ticket,
    assigned_to_id: int | None,
) -> Ticket:

    ticket.assigned_to_id = assigned_to_id

    await db.flush()
    await db.refresh(ticket)

    return ticket


# --------------------------------------------------
# Add ticket message
# --------------------------------------------------

async def create_ticket_message(
    db: AsyncSession,
    ticket_id: int,
    sender_id: int,
    message: str,
) -> TicketMessage:

    ticket_message = TicketMessage(
        ticket_id=ticket_id,
        sender_id=sender_id,
        message=message,
    )

    db.add(ticket_message)
    await db.flush()

    # Load sender and associated employee information.
    result = await db.execute(
        select(TicketMessage)
        .options(
            selectinload(TicketMessage.sender)
            .selectinload(User.employee),
        )
        .where(TicketMessage.id == ticket_message.id)
    )

    return result.scalar_one()


# --------------------------------------------------
# Get ticket messages
# --------------------------------------------------

async def get_ticket_messages(
    db: AsyncSession,
    ticket_id: int,
) -> list[TicketMessage]:

    result = await db.execute(
        select(TicketMessage)
        .options(
            selectinload(TicketMessage.sender)
            .selectinload(User.employee),
        )
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.created_at.asc())
    )

    return list(result.scalars().all())


# --------------------------------------------------
# Get latest ticket number
# --------------------------------------------------

async def get_latest_ticket_number(
    db: AsyncSession,
    year: int,
) -> str | None:

    prefix = f"TKT-{year}-"

    result = await db.execute(
        select(Ticket.ticket_number)
        .where(Ticket.ticket_number.like(f"{prefix}%"))
        .order_by(Ticket.ticket_number.desc())
        .limit(1)
    )

    return result.scalar_one_or_none()


# --------------------------------------------------
# Update ticket activity timestamp
# --------------------------------------------------

async def touch_ticket(
    db: AsyncSession,
    ticket: Ticket,
) -> None:

    ticket.updated_at = datetime.now(timezone.utc)

    await db.flush()
