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

from pydantic import Field


class TotpSetupResponse(BaseModel):
    secret: str
    provisioning_uri: str
    qr_code_base64: str
    backup_codes: list[str]


class TotpVerifySetupRequest(BaseModel):
    code: str = Field(min_length=6, max_length=6)