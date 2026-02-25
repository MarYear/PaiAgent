from typing import Any
from app.engine.handlers.base import BaseNodeHandler
from app.engine.context import ExecutionContext


class UserInputHandler(BaseNodeHandler):
    async def execute(
        self, context: ExecutionContext, node_id: str, node_config: dict[str, Any]
    ) -> dict[str, Any]:
        return {"prompt": context.input_data.get("prompt", "")}
