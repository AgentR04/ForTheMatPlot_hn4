from functools import lru_cache
from pathlib import Path

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env", env_prefix="CIRCULENS_", extra="ignore"
    )

    database_url: str = ""  # a SQLite file in data_dir unless set
    data_dir: Path = BACKEND_DIR / "data"
    public_url: str = "http://localhost:5173"
    static_dir: Path = BACKEND_DIR.parent / "frontend" / "dist"
    log_level: str = "INFO"

    # Demo mode seeds an example plant and shows one-click accounts on the sign-in page.
    demo: bool = False
    # For a demo that strangers share: people and places cannot be changed, notes are not kept.
    demo_locked: bool = False
    secure_cookies: bool = False
    session_days: int = 7

    # Ed25519 private key (PEM). If empty, a key is created in data_dir on first use.
    signing_key_pem: str = ""
    # Public keys of earlier signing keys, base64, comma-separated. After a key change, passports
    # signed with an earlier key stay verifiable only if its public key is listed here.
    retired_public_keys: str = ""

    # Any OpenAI-compatible chat endpoint. The default is a local Ollama.
    llm_enabled: bool = True
    llm_base_url: str = "http://localhost:11434/v1"
    llm_model: str = "qwen2.5:3b"
    llm_api_key: str = ""
    llm_timeout_s: float = 20.0

    # WhatsApp Business Cloud API. The channel stays off until all four are set.
    whatsapp_token: str = ""
    whatsapp_phone_id: str = ""
    whatsapp_verify_token: str = ""
    whatsapp_app_secret: str = ""

    auditor_interval_hours: float = 4.0

    @model_validator(mode="after")
    def _default_database(self):
        self.database_url = (self.database_url
                             or f"sqlite:///{(self.data_dir / 'circulens.db').as_posix()}")
        return self

    @property
    def locked(self) -> bool:
        return self.demo and self.demo_locked

    @property
    def whatsapp_configured(self) -> bool:
        return all(
            (
                self.whatsapp_token,
                self.whatsapp_phone_id,
                self.whatsapp_verify_token,
                self.whatsapp_app_secret,
            )
        )


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    return settings
