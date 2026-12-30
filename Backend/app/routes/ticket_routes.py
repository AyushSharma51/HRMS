
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import get_current_user, get_admin_or_hr
from app.database import get_db
from app.models.user import User

from app.schemas.ticket import (
    TicketCreate,
    TicketUpdate,
    TicketAssign,
    TicketMessageCreate,
    TicketResponse,
    TicketDetailResponse,
    TicketMessageResponse,
    TicketListResponse,
    TicketStatus,
    TicketPriority,
    TicketCategory,
)

from app.services import ticket_service


router = APIRouter(
    prefix="/tickets",
    tags=["Tickets"],
)


# --------------------------------------------------
# Employee: Create ticket
# --------------------------------------------------

@router.post(
    "/",
    response_model=TicketResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Ticket",
    description="""
    Create a new support ticket.

    **Access:** Employee only.

    **Details:**
    - Employees can raise tickets for HR, payroll, attendance,
      technical, and general queries.
    - The ticket is automatically linked to the logged-in employee.
    - Ticket number and creation timestamp are generated automatically.
    - Default status is `open`.
    - Default priority is `medium`.
    """,
)
async def create_ticket(
    payload: TicketCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can create support tickets.",
        )

    if current_user.employee_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your account is not linked to an employee.",
        )

    return await ticket_service.create_ticket(
        db,
        employee_id=current_user.employee_id,
        payload=payload,
    )


# --------------------------------------------------
# HR/Admin: Get all tickets
# --------------------------------------------------

@router.get(
    "/admin",
    response_model=TicketListResponse,
    summary="Get All Tickets",
    description="""
    Retrieve all support tickets across the organization.

    **Access:** HR and Admin only.

    **Features:**
    - Filter by status, priority, category, employee, or assigned user.
    - Supports pagination.
    - Returns ticket information across the organization.
    """,
)
async def get_all_tickets(
    page: int = Query(
        1,
        ge=1,
        description="Page number, starting from 1.",
    ),
    page_size: int = Query(
        10,
        ge=1,
        le=100,
        description="Number of tickets per page (maximum 100).",
    ),
    status_filter: TicketStatus | None = Query(
        None,
        alias="status",
        description="Filter by ticket status.",
    ),
    priority: TicketPriority | None = Query(
        None,
        description="Filter by ticket priority.",
    ),
    category: TicketCategory | None = Query(
        None,
        description="Filter by ticket category.",
    ),
    employee_id: int | None = Query(
        None,
        gt=0,
        description="Filter by employee ID.",
    ),
    assigned_to_id: int | None = Query(
        None,
        gt=0,
        description="Filter by assigned HR/Admin user ID.",
    ),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_admin_or_hr),
):
    return await ticket_service.get_all_tickets(
        db,
        page=page,
        page_size=page_size,
        status_filter=(
            status_filter.value if status_filter else None
        ),
        priority=(
            priority.value if priority else None
        ),
        category=(
            category.value if category else None
        ),
        employee_id=employee_id,
        assigned_to_id=assigned_to_id,
    )


# --------------------------------------------------
# Employee: Get own tickets
# --------------------------------------------------

@router.get(
    "/",
    response_model=TicketListResponse,
    summary="Get My Tickets",
    description="""
    Retrieve support tickets raised by the currently authenticated employee.

    **Access:** Employee only.

    **Features:**
    - Returns only tickets belonging to the logged-in employee.
    - Supports pagination.
    - Does not expose other employees' tickets.
    """,
)
async def get_my_tickets(
    page: int = Query(
        1,
        ge=1,
        description="Page number, starting from 1.",
    ),
    page_size: int = Query(
        10,
        ge=1,
        le=100,
        description="Number of tickets per page (maximum 100).",
    ),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can access this endpoint.",
        )

    if current_user.employee_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your account is not linked to an employee.",
        )

    return await ticket_service.get_employee_tickets(
        db,
        employee_id=current_user.employee_id,
        page=page,
        page_size=page_size,
    )


# --------------------------------------------------
# Get ticket details
# --------------------------------------------------

@router.get(
    "/{ticket_id}",
    response_model=TicketDetailResponse,
    summary="Get Ticket Details",
    description="""
    Retrieve complete details of a specific support ticket,
    including its conversation history.

    **Access:**
    - Employees can access only their own tickets.
    - HR and Admin can access all tickets.

    **Response includes:**
    - Ticket information and current status.
    - Employee and assigned user information where available.
    - Complete conversation history.
    - Sender name, email, and role for every message.
    """,
)
async def get_ticket_details(
    ticket_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if ticket_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid ticket ID.",
        )

    return await ticket_service.get_ticket_details(
        db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


# --------------------------------------------------
# Add message to ticket
# --------------------------------------------------

@router.post(
    "/{ticket_id}/messages",
    response_model=TicketMessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add Ticket Message",
    description="""
    Add a message to an existing support ticket.

    **Access:**
    - Employees can reply only to their own tickets.
    - HR and Admin can reply to tickets across the organization.

    **Details:**
    - Messages are stored separately from the original ticket description.
    - Sender identity and creation timestamp are recorded automatically.
    - Messages maintain the ticket's conversation history.
    - Resolved and closed tickets cannot receive new messages.
    """,
)
async def add_ticket_message(
    ticket_id: int,
    payload: TicketMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if ticket_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid ticket ID.",
        )

    return await ticket_service.add_ticket_message(
        db,
        ticket_id=ticket_id,
        sender=current_user,
        message=payload.message,
    )


# --------------------------------------------------
# HR/Admin: Assign ticket
# --------------------------------------------------

@router.patch(
    "/admin/{ticket_id}/assign",
    response_model=TicketResponse,
    summary="Assign Ticket",
    description="""
    Assign or reassign a support ticket to an HR/Admin user.

    **Access:** HR and Admin only.

    **Details:**
    - Requires the ID of the HR/Admin user receiving the assignment.
    - Only active HR/Admin users can be assigned.
    - Updates the ticket's assigned user.
    """,
)
async def assign_ticket(
    ticket_id: int,
    payload: TicketAssign,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_admin_or_hr),
):
    if ticket_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid ticket ID.",
        )

    return await ticket_service.assign_ticket(
        db,
        ticket_id=ticket_id,
        assigned_to_id=payload.assigned_to_id,
    )


# --------------------------------------------------
# HR/Admin: Update ticket
# --------------------------------------------------

@router.patch(
    "/admin/{ticket_id}",
    response_model=TicketResponse,
    summary="Update Ticket",
    description="""
    Update the status, priority, or resolution details of a support ticket.

    **Access:** HR and Admin only.

    **Supported status values:**
    - `open`
    - `in_progress`
    - `pending_employee`
    - `resolved`
    - `closed`

    **Supported priority values:**
    - `low`
    - `medium`
    - `high`
    - `urgent`

    **Details:**
    - Allows HR/Admin to manage ticket progress.
    - Resolution details are required when resolving a ticket.
    - Status transitions are validated by the service layer.
    - Resolution and closure timestamps are maintained automatically.
    """,
)
async def update_ticket(
    ticket_id: int,
    payload: TicketUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_admin_or_hr),
):
    if ticket_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid ticket ID.",
        )

    return await ticket_service.update_ticket(
        db,
        ticket_id=ticket_id,
        payload=payload,
    )
