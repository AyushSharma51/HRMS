
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ticket import Ticket
from app.models.ticket_message import TicketMessage
from app.models.user import User

from app.repositories import ticket_repository
from app.repositories import user_repository

from app.schemas.ticket import (
    TicketStatus,
    TicketPriority,
    TicketMessageResponse,
)


# --------------------------------------------------
# Helpers
# --------------------------------------------------

def serialize_ticket_message(
    message: TicketMessage,
) -> dict:
    sender = message.sender
    employee = sender.employee

    employee_name = (
        f"{employee.first_name} {employee.last_name}".strip()
        if employee
        else sender.email
    )

    return {
        "id": message.id,
        "ticket_id": message.ticket_id,
        "sender": {
            "id": sender.id,
            "employee_id": sender.employee_id,
            "email": sender.email,
            "role": sender.role,
            "employee_name": employee_name,
        },
        "message": message.message,
        "created_at": message.created_at,
    }


async def generate_ticket_number(
    db: AsyncSession,
) -> str:
    year = datetime.now(timezone.utc).year

    for _ in range(5):
        latest_ticket = (
            await ticket_repository.get_latest_ticket_number(
                db,
                year,
            )
        )

        sequence = (
            int(latest_ticket.rsplit("-", 1)[1]) + 1
            if latest_ticket
            else 1
        )

        ticket_number = f"TKT-{year}-{sequence:05d}"

        existing = await ticket_repository.get_ticket_by_number(
            db,
            ticket_number,
        )

        if existing is None:
            return ticket_number

    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Unable to generate ticket number.",
    )


# --------------------------------------------------
# Create ticket
# --------------------------------------------------

async def create_ticket(
    db: AsyncSession,
    employee_id: int,
    payload,
) -> Ticket:

    try:
        ticket_number = await generate_ticket_number(db)

        ticket = await ticket_repository.create_ticket(
            db,
            {
                "ticket_number": ticket_number,
                "employee_id": employee_id,
                "subject": payload.subject,
                "description": payload.description,
                "category": payload.category.value,
                "priority": payload.priority.value,
                "status": TicketStatus.OPEN.value,
            },
        )

        await db.commit()

        return await ticket_repository.get_ticket_by_id(
            db,
            ticket.id,
        )

    except Exception:
        await db.rollback()
        raise


# --------------------------------------------------
# Get employee tickets
# --------------------------------------------------

async def get_employee_tickets(
    db: AsyncSession,
    employee_id: int,
    page: int = 1,
    page_size: int = 10,
):

    offset = (page - 1) * page_size

    tickets, total = await ticket_repository.get_employee_tickets(
        db,
        employee_id,
        offset,
        page_size,
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "tickets": tickets,
    }


# --------------------------------------------------
# Get all tickets (HR/Admin)
# --------------------------------------------------

async def get_all_tickets(
    db: AsyncSession,
    page: int = 1,
    page_size: int = 10,
    status_filter: str | None = None,
    priority: str | None = None,
    category: str | None = None,
    employee_id: int | None = None,
    assigned_to_id: int | None = None,
):

    offset = (page - 1) * page_size

    tickets, total = await ticket_repository.get_all_tickets(
        db,
        offset=offset,
        limit=page_size,
        status=status_filter,
        priority=priority,
        category=category,
        employee_id=employee_id,
        assigned_to_id=assigned_to_id,
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "tickets": tickets,
    }


# --------------------------------------------------
# Get ticket details
# --------------------------------------------------

async def get_ticket_details(
    db: AsyncSession,
    ticket_id: int,
    current_user: User,
) -> dict:

    ticket = await ticket_repository.get_ticket_by_id(
        db,
        ticket_id,
    )

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    # Employees can only access their own tickets.
    if (
        current_user.role == "employee"
        and ticket.employee_id != current_user.employee_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot access this ticket.",
        )

    # Build the ticket response with sender details.
    return {
        "id": ticket.id,
        "ticket_number": ticket.ticket_number,
        "employee_id": ticket.employee_id,
        "assigned_to_id": ticket.assigned_to_id,
        "subject": ticket.subject,
        "description": ticket.description,
        "category": ticket.category,
        "priority": ticket.priority,
        "status": ticket.status,
        "resolution": ticket.resolution,
        "resolved_at": ticket.resolved_at,
        "closed_at": ticket.closed_at,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "messages": [
            serialize_ticket_message(message)
            for message in ticket.messages
        ],
    }


# --------------------------------------------------
# Assign ticket (HR/Admin)
# --------------------------------------------------

async def assign_ticket(
    db: AsyncSession,
    ticket_id: int,
    assigned_to_id: int,
) -> Ticket:

    ticket = await ticket_repository.get_ticket_by_id(
        db,
        ticket_id,
    )

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    assigned_user = await user_repository.get_user_by_id(
        db,
        assigned_to_id,
    )

    if (
        assigned_user is None
        or not assigned_user.is_active
        or assigned_user.role not in {"admin", "hr"}
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ticket can only be assigned to an active HR/Admin user.",
        )

    try:
        ticket = await ticket_repository.assign_ticket(
            db,
            ticket,
            assigned_to_id,
        )

        await db.commit()

        return ticket

    except Exception:
        await db.rollback()
        raise


# --------------------------------------------------
# Update ticket (HR/Admin)
# --------------------------------------------------

async def update_ticket(
    db: AsyncSession,
    ticket_id: int,
    payload,
) -> Ticket:

    ticket = await ticket_repository.get_ticket_by_id(
        db,
        ticket_id,
    )

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update data provided.",
        )

    try:
        new_status = update_data.get("status")

        if new_status is not None:
            new_status = new_status.value

            allowed_transitions = {
                "open": {"in_progress", "pending_employee", "resolved"},
                "in_progress": {"pending_employee", "resolved"},
                "pending_employee": {"in_progress", "resolved"},
                "resolved": {"closed", "in_progress"},
                "closed": {"in_progress"},
            }

            if new_status != ticket.status:
                if new_status not in allowed_transitions[ticket.status]:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Invalid ticket status transition.",
                    )

                if new_status == "resolved":
                    update_data["resolved_at"] = datetime.now(timezone.utc)

                    if not update_data.get("resolution") and not ticket.resolution:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail="Resolution details are required when resolving a ticket.",
                        )

                elif new_status == "closed":
                    update_data["closed_at"] = datetime.now(timezone.utc)

                elif new_status == "in_progress":
                    update_data["resolved_at"] = None
                    update_data["closed_at"] = None
                    update_data["resolution"] = None

            update_data["status"] = new_status

        new_priority = update_data.get("priority")

        if new_priority is not None:
            update_data["priority"] = new_priority.value

        ticket = await ticket_repository.update_ticket(
            db,
            ticket,
            update_data,
        )

        await db.commit()

        return await ticket_repository.get_ticket_by_id(
            db,
            ticket.id,
        )

    except Exception:
        await db.rollback()
        raise


# --------------------------------------------------
# Add message to ticket
# --------------------------------------------------

async def add_ticket_message(
    db: AsyncSession,
    ticket_id: int,
    sender: User,
    message: str,
) -> dict:

    ticket = await ticket_repository.get_ticket_by_id(
        db,
        ticket_id,
    )

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    # Employees can only reply to their own tickets.
    if (
        sender.role == "employee"
        and ticket.employee_id != sender.employee_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot reply to this ticket.",
        )

    if ticket.status in {"resolved", "closed"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot reply to a resolved or closed ticket.",
        )

    try:
        ticket_message = await ticket_repository.create_ticket_message(
            db,
            ticket_id=ticket_id,
            sender_id=sender.id,
            message=message,
        )

        await ticket_repository.touch_ticket(
            db,
            ticket,
        )

        await db.commit()

        # Return the message with sender information.
        return serialize_ticket_message(ticket_message)

    except Exception:
        await db.rollback()
        raise
