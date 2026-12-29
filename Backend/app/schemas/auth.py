from pydantic import BaseModel, ConfigDict
from pydantic import Field


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    employee_id: int | None
    is_active: bool
    totp_enabled: bool

    model_config = ConfigDict(from_attributes=True)

from pydantic import Field


class TotpSetupResponse(BaseModel):
    secret: str
    provisioning_uri: str
    qr_code_base64: str
    backup_codes: list[str]


class TotpVerifySetupRequest(BaseModel):
    code: str = Field(min_length=6, max_length=6)
    
class ChangePasswordVerifyRequest(BaseModel):
    code: str = Field(min_length=6, max_length=6)

class ChangePasswordVerifyResponse(BaseModel):
    change_token: str

class ChangePasswordRequest(BaseModel):
    change_token: str
    new_password: str = Field(min_length=8, max_length=72)
    
class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)


class ForgotPasswordVerifyRequest(BaseModel):
    challenge_token: str
    code: str = Field(min_length=6, max_length=6)


class ForgotPasswordVerifyResponse(BaseModel):
    reset_token: str


class ResetPasswordRequest(BaseModel):
    reset_token: str
    new_password: str = Field(min_length=8, max_length=72)
    
class BackupCodeVerifyRequest(BaseModel):
    code: str = Field(min_length=8, max_length=10)


class ForgotPasswordVerifyBackupRequest(BaseModel):
    challenge_token: str
    code: str = Field(min_length=8, max_length=10)