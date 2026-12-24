
from pydantic import BaseModel, Field


class SymptomRequest(BaseModel):
    symptoms: str = Field(min_length=3, max_length=2000)
    duration: str
    severity: str
