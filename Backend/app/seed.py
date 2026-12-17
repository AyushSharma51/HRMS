
import secrets

from sqlalchemy import select

from app.core.security import hash_password
from app.database import SessionLocal, engine
from app.models import Company, User


INITIAL_COMPANIES = [
    {"name": "NBMC Analytics", "code": "NBMC"},
    {"name": "SofSure", "code": "SOFSURE"},
]

ADMIN_EMAIL = "admin@hrms.local"


def seed_companies():
    print("Starting database seeding...")
    print(f"Database: {engine.url.database}")

    db = SessionLocal()

    try:
        for company_data in INITIAL_COMPANIES:
            existing_company = db.scalar(
                select(Company).where(
                    Company.code == company_data["code"]
                )
            )

            if existing_company:
                print(f"Already exists: {company_data['name']}")
                continue

            company = Company(**company_data)
            db.add(company)

            print(f"Inserted: {company_data['name']}")

        seed_admin_user(db)

        db.commit()
        print("Database seeding completed successfully.")

    except Exception as error:
        db.rollback()
        print(f"Seeding failed: {error}")
        raise

    finally:
        db.close()


def seed_admin_user(db):
    # Create the first Admin/HR account once; skip on later runs.
    existing_user = db.scalar(
        select(User).where(User.email == ADMIN_EMAIL)
    )

    if existing_user:
        print(f"Admin user already exists: {ADMIN_EMAIL}")
        return

    # Random temporary password, printed once so it can be recorded safely.
    temporary_password = secrets.token_urlsafe(12)

    db.add(
        User(
            email=ADMIN_EMAIL,
            hashed_password=hash_password(temporary_password),
            role="admin_hr",
        )
    )

    print(f"Created admin user: {ADMIN_EMAIL}")
    print(f"Temporary password: {temporary_password}")


if __name__ == "__main__":
    seed_companies()
