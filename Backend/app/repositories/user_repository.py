from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import User


def create_user(db: Session, user_data: dict) -> User:
    # Convert the validated dictionary into a SQLAlchemy object.
    user = User(**user_data)

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def get_user_by_email(db: Session, email: str) -> User | None:
    # Emails are stored lowercase, so normalize before comparing.
    statement = select(User).where(User.email == email.strip().lower())
    return db.scalar(statement)
