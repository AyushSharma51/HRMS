# Database setup: creates the async engine, session factory and base model class.

# Type hint for an async generator.
from collections.abc import AsyncGenerator

# SQLAlchemy async engine and session tools.
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
# Base class for ORM models.
from sqlalchemy.orm import DeclarativeBase

# Application settings, including the database URL.
from app.core.config import settings


# One engine is shared by the whole application.
engine = create_async_engine(
    settings.DATABASE_URL,
    # Test each connection before use, so dropped ones are replaced.
    pool_pre_ping=True,
    # Number of connections kept open in the pool.
    pool_size=5,
    # Extra connections allowed when the pool is busy.
    max_overflow=10,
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