import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env", override=False)


class Settings:
    APP_NAME: str = "HRMS"
    DEBUG: bool = True
    DATABASE_URL: str | None = os.getenv("DATABASE_URL")
    SECRET_KEY: str | None = os.getenv("SECRET_KEY")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
    )

    def __init__(self) -> None:
        if not self.DATABASE_URL:
            raise ValueError("DATABASE_URL environment variable is missing.")
        if not self.SECRET_KEY:
            raise ValueError("SECRET_KEY environment variable is missing.")


settings = Settings()