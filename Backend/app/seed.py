
from sqlalchemy import select

from app.database import SessionLocal, engine
from app.models import Company


INITIAL_COMPANIES = [
    {"name": "NBMC Analytics", "code": "NBMC"},
    {"name": "SofSure", "code": "SOFSURE"},
]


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

        db.commit()
        print("Database seeding completed successfully.")

    except Exception as error:
        db.rollback()
        print(f"Seeding failed: {error}")
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_companies()
