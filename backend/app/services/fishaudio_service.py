import os
import uuid
import httpx
from app.config import get_settings

settings = get_settings()


async def text_to_speech(
    text: str,
    voice_id: str = "",
    speed: float = 1.0,
    execution_id: str = "",
) -> dict:
    """Call Fish Audio TTS API and save the resulting audio file."""

    filename = f"{execution_id or uuid.uuid4().hex}.mp3"
    filepath = os.path.join(settings.audio_storage_path, filename)
    os.makedirs(os.path.dirname(filepath), exist_ok=True)

    headers = {
        "Authorization": f"Bearer {settings.fishaudio_api_key}",
        "Content-Type": "application/json",
    }

    payload: dict = {
        "text": text,
        "format": "mp3",
    }
    if voice_id:
        payload["reference_id"] = voice_id
    if speed != 1.0:
        payload["speed"] = speed

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(
            settings.fishaudio_api_url,
            headers=headers,
            json=payload,
        )
        response.raise_for_status()

        with open(filepath, "wb") as f:
            f.write(response.content)

    audio_url = f"{settings.audio_base_url}/{filename}"

    return {
        "audio_url": audio_url,
        "audio_filename": filename,
    }
