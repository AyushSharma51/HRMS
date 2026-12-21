import os
from pathlib import Path

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env", override=False)


class Settings:
    APP_NAME: str = "HRMS"

    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"

    DATABASE_URL: str | None = os.getenv("DATABASE_URL")
    REDIS_URL: str | None = os.getenv("REDIS_URL")

    SECRET_KEY: str | None = os.getenv("SECRET_KEY")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")

    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
    )

    def __init__(self) -> None:
        if not self.DATABASE_URL:
            raise ValueError(
                "DATABASE_URL environment variable is missing."
            )

        if not self.SECRET_KEY:
            raise ValueError(
                "SECRET_KEY environment variable is missing."
            )

        # Ensure PostgreSQL uses the asynchronous asyncpg driver.
        if self.DATABASE_URL.startswith("postgres://"):
            self.DATABASE_URL = self.DATABASE_URL.replace(
                "postgres://",
                "postgresql+asyncpg://",
                1,
            )

        elif self.DATABASE_URL.startswith("postgresql://"):
            self.DATABASE_URL = self.DATABASE_URL.replace(
                "postgresql://",
                "postgresql+asyncpg://",
                1,
            )


settings = Settings()
