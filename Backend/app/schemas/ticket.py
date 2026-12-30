
from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


# --------------------------------------------------
# Enums
# --------------------------------------------------

class TicketCategory(str, Enum):
    TECHNICAL_ISSUE = "technical_issue"
    PAYROLL_SALARY = "payroll_salary"
    ATTENDANCE_LEAVE = "attendance_leave"
    EMPLOYEE_INFORMATION = "employee_information"
    GENERAL_QUERY = "general_query"


class TicketPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class TicketStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    PENDING_EMPLOYEE = "pending_employee"
    RESOLVED = "resolved"
    CLOSED = "closed"


# --------------------------------------------------
# Ticket creation
# --------------------------------------------------

class TicketCreate(BaseModel):
    subject: str = Field(
        min_length=5,
        max_length=200,
    )

    description: str = Field(
        min_length=10,
        max_length=5000,
    )

    category: TicketCategory = TicketCategory.GENERAL_QUERY
    priority: TicketPriority = TicketPriority.MEDIUM


# --------------------------------------------------
# Ticket update (HR/Admin)
# --------------------------------------------------

class TicketUpdate(BaseModel):
    status: TicketStatus | None = None
    priority: TicketPriority | None = None

    resolution: str | None = Field(
        default=None,
        min_length=5,
        max_length=5000,
    )


# --------------------------------------------------
# Ticket assignment (HR/Admin)
# --------------------------------------------------

class TicketAssign(BaseModel):
    assigned_to_id: int = Field(gt=0)


# --------------------------------------------------
# Ticket message creation
# --------------------------------------------------

class TicketMessageCreate(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=5000,
    )


# --------------------------------------------------
# Ticket message sender
# --------------------------------------------------

class TicketMessageSender(BaseModel):
    id: int
    employee_id: int
    email: str
    role: str
    employee_name: str

    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------
# Ticket message response
# --------------------------------------------------

class TicketMessageResponse(BaseModel):
    id: int
    ticket_id: int
    sender: TicketMessageSender
    message: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------
# Ticket response
# --------------------------------------------------

class TicketResponse(BaseModel):
    id: int
    ticket_number: str
    employee_id: int
    assigned_to_id: int | None

    subject: str
    description: str
    category: TicketCategory
    priority: TicketPriority
    status: TicketStatus

    resolution: str | None
    resolved_at: datetime | None
    closed_at: datetime | None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------
# Ticket detail with conversation
# --------------------------------------------------

class TicketDetailResponse(TicketResponse):
    messages: list[TicketMessageResponse] = Field(
        default_factory=list,
    )


# --------------------------------------------------
# Paginated ticket response
# --------------------------------------------------

class TicketListResponse(BaseModel):
    total: int
    page: int
    page_size: int
    tickets: list[TicketResponse]
