from pydantic import BaseModel, ConfigDict


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    employee_id: int | None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
