from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    app_name: str = "PaiAgent"
    debug: bool = True
    host: str = "0.0.0.0"
    port: int = 8000

    database_url: str = "sqlite+aiosqlite:///./paiagent.db"

    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"

    fishaudio_api_key: str = ""
    fishaudio_api_url: str = "https://api.fish.audio/v1/tts"

    audio_storage_path: str = "./static/audio"
    audio_base_url: str = "http://localhost:8000/static/audio"

    cors_origins: str = "http://localhost:5173"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
