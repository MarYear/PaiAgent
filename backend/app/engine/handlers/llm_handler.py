from typing import Any
from app.engine.handlers.base import BaseNodeHandler
from app.engine.context import ExecutionContext
from app.services.openai_service import generate_text


class LLMHandler(BaseNodeHandler):
    async def execute(
        self, context: ExecutionContext, node_id: str, node_config: dict[str, Any]
    ) -> dict[str, Any]:
        edges = context.node_outputs.get("__edges__", [])
        upstream = self.get_upstream_output(context, edges, node_id)

        prompt = upstream.get("prompt", "")
        model = node_config.get("model", "gpt-4")
        temperature = node_config.get("temperature", 0.7)
        max_tokens = node_config.get("maxTokens", 2000)
        system_prompt = node_config.get("systemPrompt", "")

        generated_text = await generate_text(
            prompt=prompt,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            system_prompt=system_prompt,
        )

        return {"generated_text": generated_text}
