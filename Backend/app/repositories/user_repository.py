# User repository: database queries for the User model.

# select builds SQL SELECT statements.
from sqlalchemy import select
# Database session type, used to run queries.
from sqlalchemy.orm import Session

# User database model.
from app.models import User


# Inserts a new user and returns the saved record.
def create_user(db: Session, user_data: dict) -> User:
    # Convert the validated dictionary into a SQLAlchemy object.
    user = User(**user_data)

    db.add(user)
    db.commit()
    # Reload to get database-generated values such as the ID.
    db.refresh(user)

    return user


# Returns the user with this ID, or None if not found.
def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


# Returns the user with this email, or None if not found.
def get_user_by_email(db: Session, email: str) -> User | None:
    # Emails are stored lowercase, so normalize before comparing.
    statement = select(User).where(User.email == email.strip().lower())
    return db.scalar(statement)