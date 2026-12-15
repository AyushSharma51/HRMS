import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env", override=False)


class Settings:
    APP_NAME: str = "HRMS"
    DEBUG: bool = True
    DATABASE_URL: str | None = os.getenv("DATABASE_URL")

    def __init__(self) -> None:
        if not self.DATABASE_URL:
            raise ValueError("DATABASE_URL environment variable is missing.")


settings = Settings()