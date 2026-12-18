
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import User


def create_user(db: Session, user_data: dict) -> User:
    user = User(**user_data)

    db.add(user)
    db.commit()
    db.refresh(user)

    return user


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def get_user_by_email(db: Session, email: str) -> User | None:
    statement = select(User).where(
        User.email == email.strip().lower()
    )
    return db.scalar(statement)


def get_user_by_employee_id(
    db: Session,
    employee_id: int,
) -> User | None:
    statement = select(User).where(
        User.employee_id == employee_id
    )
    return db.scalar(statement)


def get_all_users(db: Session) -> list[User]:
    statement = select(User).order_by(User.id)
    return list(db.scalars(statement).all())


def update_user(
    db: Session,
    user: User,
    update_data: dict,
) -> User:
    for field, value in update_data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    return user


def deactivate_user(db: Session, user: User) -> User:
    user.is_active = False

    db.commit()
    db.refresh(user)

    return user
