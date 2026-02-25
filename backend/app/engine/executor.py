import asyncio
import logging
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.engine.context import ExecutionContext
from app.engine.handlers.base import BaseNodeHandler
from app.engine.handlers.user_input_handler import UserInputHandler
from app.engine.handlers.llm_handler import LLMHandler
from app.engine.handlers.tts_handler import TTSHandler
from app.engine.handlers.end_handler import EndHandler
from app.models.execution import ExecutionRecord, NodeExecutionLog

logger = logging.getLogger(__name__)

HANDLER_MAP: dict[str, BaseNodeHandler] = {
    "user_input": UserInputHandler(),
    "llm": LLMHandler(),
    "tts_tool": TTSHandler(),
    "end": EndHandler(),
}


def topological_sort(
    nodes: list[dict[str, Any]], edges: list[dict[str, Any]]
) -> list[str]:
    """Return node IDs in topological order using Kahn's algorithm."""
    in_degree: dict[str, int] = {n["id"]: 0 for n in nodes}
    adjacency: dict[str, list[str]] = defaultdict(list)

    for edge in edges:
        src, tgt = edge["source"], edge["target"]
        adjacency[src].append(tgt)
        in_degree[tgt] = in_degree.get(tgt, 0) + 1

    queue = deque(nid for nid, deg in in_degree.items() if deg == 0)
    order: list[str] = []

    while queue:
        nid = queue.popleft()
        order.append(nid)
        for neighbor in adjacency[nid]:
            in_degree[neighbor] -= 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)

    if len(order) != len(nodes):
        raise ValueError("Workflow contains a cycle")

    return order


class WorkflowExecutor:
    def __init__(self, db: AsyncSession, event_queue: asyncio.Queue | None = None):
        self.db = db
        self.event_queue = event_queue

    async def _push_event(self, event_type: str, data: dict[str, Any]) -> None:
        if self.event_queue:
            await self.event_queue.put({"event": event_type, "data": data})

    async def execute(
        self,
        execution: ExecutionRecord,
        nodes: list[dict[str, Any]],
        edges: list[dict[str, Any]],
    ) -> ExecutionRecord:
        context = ExecutionContext(
            execution_id=execution.id,
            workflow_id=execution.workflow_id,
            input_data=execution.input_data or {},
        )
        # Store edges in context so handlers can access upstream outputs
        context.node_outputs["__edges__"] = edges

        node_map = {n["id"]: n for n in nodes}

        try:
            order = topological_sort(nodes, edges)
        except ValueError as e:
            execution.status = "failed"
            execution.error_message = str(e)
            execution.completed_at = datetime.now(timezone.utc)
            await self.db.commit()
            await self._push_event("execution_error", {"error": str(e)})
            return execution

        execution.status = "running"
        execution.started_at = datetime.now(timezone.utc)
        await self.db.commit()

        for seq, node_id in enumerate(order):
            node = node_map[node_id]
            node_type = node.get("type", "unknown")
            node_config = node.get("data", {}).get("config", {})

            handler = HANDLER_MAP.get(node_type)
            if not handler:
                err = f"Unknown node type: {node_type}"
                execution.status = "failed"
                execution.error_message = err
                execution.completed_at = datetime.now(timezone.utc)
                await self.db.commit()
                await self._push_event("execution_error", {"error": err})
                return execution

            # Create node log
            node_log = NodeExecutionLog(
                execution_id=execution.id,
                node_id=node_id,
                node_type=node_type,
                status="running",
                started_at=datetime.now(timezone.utc),
                sequence_order=seq,
            )
            self.db.add(node_log)
            await self.db.commit()

            await self._push_event(
                "node_start",
                {
                    "node_id": node_id,
                    "node_type": node_type,
                    "log_id": node_log.id,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                },
            )

            try:
                output = await handler.execute(context, node_id, node_config)
                context.set_node_output(node_id, output)

                node_log.status = "success"
                node_log.output_data = output
                node_log.completed_at = datetime.now(timezone.utc)
                await self.db.commit()

                await self._push_event(
                    "node_complete",
                    {
                        "node_id": node_id,
                        "node_type": node_type,
                        "output": output,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                    },
                )
            except Exception as e:
                logger.exception(f"Node {node_id} ({node_type}) failed")
                node_log.status = "failed"
                node_log.error_message = str(e)
                node_log.completed_at = datetime.now(timezone.utc)
                await self.db.commit()

                execution.status = "failed"
                execution.error_message = f"Node {node_id} failed: {e}"
                execution.completed_at = datetime.now(timezone.utc)
                await self.db.commit()

                await self._push_event(
                    "node_error",
                    {"node_id": node_id, "node_type": node_type, "error": str(e)},
                )
                await self._push_event(
                    "execution_error",
                    {"error": f"Node {node_id} failed: {e}"},
                )
                return execution

        # All nodes completed
        # Get the output from the last node (end node)
        end_node_ids = [n["id"] for n in nodes if n.get("type") == "end"]
        final_output = {}
        if end_node_ids:
            final_output = context.get_node_output(end_node_ids[0]) or {}
        else:
            # fallback: use output from last node in order
            final_output = context.get_node_output(order[-1]) or {}

        execution.status = "success"
        execution.output_data = final_output
        execution.completed_at = datetime.now(timezone.utc)
        if execution.started_at:
            delta = execution.completed_at - execution.started_at
            execution.duration_ms = int(delta.total_seconds() * 1000)
        await self.db.commit()

        await self._push_event(
            "execution_complete",
            {
                "output": final_output,
                "audio_url": final_output.get("audio_url"),
                "duration_ms": execution.duration_ms,
            },
        )

        return execution
