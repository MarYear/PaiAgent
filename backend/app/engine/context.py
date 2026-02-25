from dataclasses import dataclass, field
from typing import Any


@dataclass
class ExecutionContext:
    execution_id: str
    workflow_id: str
    input_data: dict[str, Any]
    node_outputs: dict[str, Any] = field(default_factory=dict)
    status: str = "running"
    error: str | None = None

    def get_node_output(self, node_id: str) -> Any:
        return self.node_outputs.get(node_id)

    def set_node_output(self, node_id: str, output: Any) -> None:
        self.node_outputs[node_id] = output
