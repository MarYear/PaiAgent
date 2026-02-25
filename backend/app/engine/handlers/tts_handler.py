from typing import Any
from app.engine.handlers.base import BaseNodeHandler
from app.engine.context import ExecutionContext
from app.services.fishaudio_service import text_to_speech


class TTSHandler(BaseNodeHandler):
    async def execute(
        self, context: ExecutionContext, node_id: str, node_config: dict[str, Any]
    ) -> dict[str, Any]:
        edges = context.node_outputs.get("__edges__", [])
        upstream = self.get_upstream_output(context, edges, node_id)

        text = upstream.get("generated_text", upstream.get("prompt", ""))
        voice_id = node_config.get("voiceId", "")
        speed = node_config.get("speed", 1.0)

        result = await text_to_speech(
            text=text,
            voice_id=voice_id,
            speed=speed,
            execution_id=context.execution_id,
        )

        return result
