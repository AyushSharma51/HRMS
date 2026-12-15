from pydantic import BaseModel, ConfigDict, Field

class DesignationCreate(BaseModel):
    title: str = Field(min_length=2, max_length=100)
    company_id: int


class DesignationUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=100)
    is_active: bool | None = None


class DesignationResponse(BaseModel):
    id: int
    title: str
    company_id: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
