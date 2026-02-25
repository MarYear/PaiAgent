from abc import ABC, abstractmethod
from typing import Any
from app.engine.context import ExecutionContext


class BaseNodeHandler(ABC):
    @abstractmethod
    async def execute(
        self, context: ExecutionContext, node_id: str, node_config: dict[str, Any]
    ) -> dict[str, Any]:
        """Execute node logic and return output data."""
        ...

    def get_upstream_output(
        self, context: ExecutionContext, edges: list[dict], node_id: str
    ) -> dict[str, Any]:
        """Collect outputs from all upstream nodes connected to this node."""
        merged: dict[str, Any] = {}
        for edge in edges:
            if edge.get("target") == node_id:
                source_id = edge["source"]
                upstream = context.get_node_output(source_id)
                if isinstance(upstream, dict):
                    merged.update(upstream)
        return merged
