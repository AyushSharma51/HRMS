import os
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env", override=False)


def get_supabase_url(database_url: str | None) -> str | None:
    """Extract the Supabase project URL from its database URL."""

    if not database_url:
        return None

    parsed = urlparse(database_url)
    username = parsed.username or ""

    # Supabase pooler username: postgres.PROJECT_REF
    if username.startswith("postgres."):
        project_ref = username.removeprefix("postgres.")

        if project_ref:
            return f"https://{project_ref}.supabase.co"

    # Direct Supabase database hostname: db.PROJECT_REF.supabase.co
    hostname = parsed.hostname or ""

    if hostname.startswith("db.") and hostname.endswith(".supabase.co"):
        return f"https://{hostname.removeprefix('db.')}"

    return None


class Settings:
    APP_NAME: str = "HRMS"

    DEBUG: bool = os.getenv(
        "DEBUG", "false"
    ).lower() == "true"

    DATABASE_URL: str | None = os.getenv("DATABASE_URL")
    REDIS_URL: str | None = os.getenv("REDIS_URL")

    SECRET_KEY: str | None = os.getenv("SECRET_KEY")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")

    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
    )

    # Supabase configuration
    SUPABASE_URL: str | None = get_supabase_url(DATABASE_URL)

    SUPABASE_SECRET_KEY: str | None = os.getenv(
        "SUPABASE_SECRET_KEY"
    )

    SUPABASE_STORAGE_BUCKET: str = os.getenv(
        "SUPABASE_STORAGE_BUCKET",
        "employee-photos",
    )
    TOTP_ENCRYPTION_KEY: str | None = os.getenv(
        "TOTP_ENCRYPTION_KEY"
    )

    def __init__(self) -> None:
        if not self.DATABASE_URL:
            raise ValueError("DATABASE_URL is missing.")

        if not self.SECRET_KEY:
            raise ValueError("SECRET_KEY is missing.")

        if not self.SUPABASE_SECRET_KEY:
            raise ValueError("SUPABASE_SECRET_KEY is missing.")

        if not self.SUPABASE_URL:
            raise ValueError(
                "Could not determine Supabase project URL "
                "from DATABASE_URL. Check your database username."
            )

        # Convert standard PostgreSQL URLs to async SQLAlchemy URLs.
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
