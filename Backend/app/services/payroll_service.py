
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.employee import Employee
from app.models.payroll import Payroll
from app.schemas.payroll import PayrollCreate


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
    basic_salary = Decimal(str(payroll_data.basic_salary))
    pf = Decimal(str(payroll_data.pf or 0))
    esi = Decimal(str(payroll_data.esi or 0))

    gross_salary = basic_salary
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
        db.refresh(payroll)

        return payroll

    except Exception:
        db.rollback()
        raise


def get_payroll_records(db: Session):
    return db.query(Payroll).all()


def get_employee_payroll(db: Session, employee_id: int):

    employee = db.query(Employee).filter(
        Employee.id == employee_id
    ).first()

    if not employee:
        raise ValueError("Employee not found")

    return db.query(Payroll).filter(
        Payroll.employee_id == employee_id
    ).all()


def get_payroll(db: Session, payroll_id: int):

    payroll = db.query(Payroll).filter(
        Payroll.id == payroll_id
    ).first()

    if not payroll:
        raise ValueError("Payroll record not found")

    return payroll
