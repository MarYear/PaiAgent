from typing import Any
from app.engine.handlers.base import BaseNodeHandler
from app.engine.context import ExecutionContext


class EndHandler(BaseNodeHandler):
    async def execute(
        self, context: ExecutionContext, node_id: str, node_config: dict[str, Any]
    ) -> dict[str, Any]:
        edges = context.node_outputs.get("__edges__", [])
        upstream = self.get_upstream_output(context, edges, node_id)
        return upstream
