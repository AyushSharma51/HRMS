# Database setup: creates the async engine, session factory and base model class.

# Type hint for an async generator.
from collections.abc import AsyncGenerator
import os
from pathlib import Path
# SQLAlchemy async engine and session tools.
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
# Base class for ORM models.
from sqlalchemy.orm import DeclarativeBase
from dotenv import load_dotenv
# Application settings, including the database URL.
from app.core.config import settings


# Load .env from the Backend root directory
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise ValueError("DATABASE_URL environment variable is missing.")

# One engine is shared by the whole application.
engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_size=2,
    max_overflow=0,
    pool_timeout=30,
    pool_recycle=1800,
    pool_pre_ping=True,
)

# Factory that creates a new database session.
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    # Keep object values readable after a commit.
    expire_on_commit=False,
    # Don't send pending changes to the database automatically before queries.
    autoflush=False,
)


# All database models inherit from this class.
class Base(DeclarativeBase):
    pass


# Dependency that gives each request its own session and closes it afterwards.
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session