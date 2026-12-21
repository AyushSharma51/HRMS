
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.core.security import hash_password
from app.models.employee import Employee
from app.models.user import User


# Change these values before running the script.
ADMIN_EMPLOYEE_CODE = "SOFSURE-001"
ADMIN_PASSWORD = "test123"


def seed_admin(db: Session) -> None:
    # Find an existing employee.
    employee = (
        db.query(Employee)
        .filter(
            Employee.employee_code == ADMIN_EMPLOYEE_CODE,
            Employee.is_deleted.is_(False),
        )
        .first()
    )

    if not employee:
        print(f"Employee {ADMIN_EMPLOYEE_CODE} not found.")
        return

    if not employee.email:
        print("Employee does not have an email address.")
        return

    email = employee.email.strip().lower()

    # Check whether this employee already has an account.
    existing_user = (
        db.query(User)
        .filter(
            (User.employee_id == employee.id)
            | (User.email == email)
        )
        .first()
    )

    if existing_user:
        print(f"User account already exists for {email}.")
        return

    user = User(
        employee_id=employee.id,
        email=email,
        hashed_password=hash_password(ADMIN_PASSWORD),
        role="admin",
        is_active=True,
    )

    db.add(user)
    db.commit()

    print("Admin account created successfully.")
    print(f"Employee: {employee.first_name} {employee.last_name}")
    print(f"Email: {email}")
    print("Role: admin")


def main() -> None:
    db = SessionLocal()

    try:
        seed_admin(db)
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
