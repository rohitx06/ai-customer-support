from dotenv import load_dotenv
from pydantic import ValidationInfo, field_validator
from pydantic_settings import BaseSettings

# Load .env into the environment so Pydantic AI can read GOOGLE_API_KEY.
load_dotenv()


class Settings(BaseSettings):
    google_client_id: str
    google_client_secret: str
    google_refresh_token: str
    database_url: str
    classifier_model: str = "google:gemini-3.5-flash-lite"
    agent_model: str = "google:gemini-3.5-flash-lite"
    poll_interval_seconds: int = 60
    dashboard_username: str = "admin"
    dashboard_password: str = ""

    @field_validator("classifier_model", "agent_model")
    @classmethod
    def migrate_legacy_model(cls, value: str, info: ValidationInfo) -> str:
        # Older deployments may still export these settings in the parent process.
        if value.strip().lower().startswith(("anthropic:", "claude-", "openai:", "gpt-")):
            return cls.model_fields[info.field_name].default
        return value


settings = Settings()
