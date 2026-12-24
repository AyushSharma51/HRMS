from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.core.permissions import Role


class UserCreate(BaseModel):
    employee_code: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=8, max_length=72)
    role: Role = Role.EMPLOYEE


class UserUpdate(BaseModel):
    role: Role | None = None
    is_active: bool | None = None


class UserResponse(BaseModel):
    id: int
    employee_id: int
    email: str
    role: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_previous: bool