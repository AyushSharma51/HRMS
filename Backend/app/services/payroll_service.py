# Payroll service: creates payroll records and fetches them.

# Decimal avoids floating point rounding errors in money calculations.
from decimal import Decimal

# Database session type, used to run queries.
from sqlalchemy.orm import Session

# Database models and the request schema for creating payroll.
from app.models.employee import Employee
from app.models.payroll import Payroll
from app.schemas.payroll import PayrollCreate


# Creates a payroll record for one employee for a given month and year.
def create_payroll(db: Session, payroll_data: PayrollCreate):

    # 1. Check whether employee exists
    employee = db.query(Employee).filter(
        Employee.id == payroll_data.employee_id
    ).first()

    if not employee:
        raise ValueError("Employee not found")

    # 2. Check for duplicate payroll
    existing_payroll = db.query(Payroll).filter(
        Payroll.employee_id == payroll_data.employee_id,
        Payroll.month == payroll_data.month,
        Payroll.year == payroll_data.year
    ).first()

    if existing_payroll:
        raise ValueError(
            "Payroll already exists for this employee and month"
        )

    # 3. Calculate salary
    # Convert through str so float inaccuracies are not carried into Decimal.
    basic_salary = Decimal(str(payroll_data.basic_salary))
    # A missing PF or ESI is treated as 0.
    pf = Decimal(str(payroll_data.pf or 0))
    esi = Decimal(str(payroll_data.esi or 0))

    # Gross salary currently has only the basic salary (no allowances).
    gross_salary = basic_salary
    # Net salary is gross salary minus deductions.
    net_salary = gross_salary - pf - esi

    if net_salary < 0:
        raise ValueError(
            "Total deductions cannot exceed gross salary"
        )

    # 4. Create payroll record
    payroll = Payroll(
        employee_id=payroll_data.employee_id,
        basic_salary=basic_salary,
        pf=pf,
        esi=esi,
        gross_salary=gross_salary,
        net_salary=net_salary,
        month=payroll_data.month,
        year=payroll_data.year
    )

    # 5. Save to database
    try:
        db.add(payroll)
        db.commit()
        # Reload to get database-generated values such as the ID.
        db.refresh(payroll)

        return payroll

    except Exception:
        # Undo the failed transaction, then pass the error on.
        db.rollback()
        raise


# Returns all payroll records.
def get_payroll_records(db: Session):
    return db.query(Payroll).all()


# Returns all payroll records of one employee.
def get_employee_payroll(db: Session, employee_id: int):

    # Check the employee first, so an unknown ID is not just an empty list.
    employee = db.query(Employee).filter(
        Employee.id == employee_id
    ).first()

    if not employee:
        raise ValueError("Employee not found")

    return db.query(Payroll).filter(
        Payroll.employee_id == employee_id
    ).all()


# Returns one payroll record by its ID.
def get_payroll(db: Session, payroll_id: int):

    payroll = db.query(Payroll).filter(
        Payroll.id == payroll_id
    ).first()

    if not payroll:
        raise ValueError("Payroll record not found")

    return payroll