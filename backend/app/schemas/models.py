from typing import Any, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=8000)
    conversation_id: Optional[str] = None
    attached_file_id: Optional[str] = None


class ResearchRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1000)
    max_sources: int = Field(default=6, ge=1, le=10)


class ActionDecisionRequest(BaseModel):
    decision_notes: Optional[str] = None
    approved_by: str = "Operations Manager"


class ImportPreviewRequest(BaseModel):
    file_id: str
    target_table: Optional[str] = None
    column_mapping: Optional[dict[str, str]] = None


class ImportConfirmRequest(BaseModel):
    file_id: str
    target_table: str
    column_mapping: dict[str, str]


class ReconciliationDecisionRequest(BaseModel):
    invoice_id: str
    notes: Optional[str] = None
    confirmed_by: str = "Finance Controller"


class ProviderSettingsUpdate(BaseModel):
    primary_provider: Optional[str] = None
    fallback_provider: Optional[str] = None
    enable_fallback: Optional[bool] = None
    groq_model: Optional[str] = None
    openrouter_model: Optional[str] = None


class ApiResponse(BaseModel):
    success: bool = True
    data: Any = None
    message: Optional[str] = None
    meta: dict[str, Any] = Field(default_factory=dict)
