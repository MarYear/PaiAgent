from pydantic import BaseModel
from typing import Any
from datetime import datetime


class ExecutionRunRequest(BaseModel):
    workflow_id: str
    input_data: dict[str, Any] = {}


class ExecutionResponse(BaseModel):
    id: str
    workflow_id: str
    status: str
    input_data: dict[str, Any] | None = None
    output_data: dict[str, Any] | None = None
    error_message: str | None = None
    started_at: datetime
    completed_at: datetime | None = None
    duration_ms: int | None = None

    model_config = {"from_attributes": True}


class NodeLogResponse(BaseModel):
    id: str
    execution_id: str
    node_id: str
    node_type: str
    status: str
    input_data: dict[str, Any] | None = None
    output_data: dict[str, Any] | None = None
    error_message: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    sequence_order: int

    model_config = {"from_attributes": True}
