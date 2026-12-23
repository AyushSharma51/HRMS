from decimal import Decimal, ROUND_HALF_UP
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.payroll import Payroll
from app.schemas.payroll import PayrollCreate, PayrollUpdate
from app.repositories import payroll_repository as payroll_repo

from app.core.permissions import Role
from app.core.access_control import check_employee_access


ZERO = Decimal("0.00")
TWO_PLACES = Decimal("0.01")


def money(value: Decimal | int | float | None) -> Decimal:
    """Convert a value into a two-decimal Decimal."""
    return Decimal(str(value or 0)).quantize(
        TWO_PLACES,
        rounding=ROUND_HALF_UP,
    )


def number_to_words(number: int) -> str:
    """Convert an integer into Indian number words."""

    ones = [
        "", "One", "Two", "Three", "Four", "Five", "Six",
        "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
        "Thirteen", "Fourteen", "Fifteen", "Sixteen",
        "Seventeen", "Eighteen", "Nineteen",
    ]

    tens = [
        "", "", "Twenty", "Thirty", "Forty", "Fifty",
        "Sixty", "Seventy", "Eighty", "Ninety",
    ]

    def convert(n: int) -> str:
        if n == 0:
            return ""

        if n < 20:
            return ones[n]

        if n < 100:
            return tens[n // 10] + (
                " " + ones[n % 10] if n % 10 else ""
            )

        if n < 1000:
            return (
                ones[n // 100] + " Hundred"
                + (" " + convert(n % 100) if n % 100 else "")
            )

        for divisor, label in [
            (10_000_000, "Crore"),
            (100_000, "Lakh"),
            (1000, "Thousand"),
        ]:
            if n >= divisor:
                return (
                    convert(n // divisor)
                    + " " + label
                    + (" " + convert(n % divisor) if n % divisor else "")
                )

        return convert(n // 1000) + " Thousand" + (
            " " + convert(n % 1000) if n % 1000 else ""
        )

    return convert(number) or "Zero"



def amount_in_words(amount: Decimal) -> str:
    """Convert an amount into Indian Rupees words."""

    amount = money(amount)

    rupees = int(amount)
    paise = int((amount - Decimal(rupees)) * 100)

    result = f"{number_to_words(rupees)} Rupees"

    if paise:
        result += f" and {number_to_words(paise)} Paise"

    return result + " Only"



def calculate_payroll_totals(
    basic: Decimal,
    house_rent_allowance: Decimal,
    special_allowance: Decimal,
    income_tax: Decimal,
    provident_fund: Decimal,
    reimbursements: Decimal,
) -> dict:
    """Calculate all payroll totals."""

    basic = money(basic)
    house_rent_allowance = money(house_rent_allowance)
    special_allowance = money(special_allowance)
    income_tax = money(income_tax)
    provident_fund = money(provident_fund)
    reimbursements = money(reimbursements)

    gross_earnings = money(
        basic + house_rent_allowance + special_allowance
    )

    total_deductions = money(income_tax + provident_fund)

    total_net_pay = money(gross_earnings - total_deductions)

    if total_net_pay < ZERO:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Total deductions cannot exceed gross earnings.",
        )

    total_net_payable = money(total_net_pay + reimbursements)

    return {
        "basic": basic,
        "house_rent_allowance": house_rent_allowance,
        "special_allowance": special_allowance,
        "income_tax": income_tax,
        "provident_fund": provident_fund,
        "reimbursements": reimbursements,
        "gross_earnings": gross_earnings,
        "total_deductions": total_deductions,
        "total_net_pay": total_net_pay,
        "total_net_payable": total_net_payable,
        "amount_in_words": amount_in_words(total_net_payable),
    }


async def create_payroll(
    db: AsyncSession,
    payroll_data: PayrollCreate,
    current_user,
):
    """Create payroll for an employee. Admin and HR only."""

    if current_user.role not in [Role.ADMIN.value, Role.HR.value]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to create payroll.",
        )

    employee = await payroll_repo.get_employee_by_id(
        db,
        payroll_data.employee_id,
    )

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found.",
        )

    await check_employee_access(
        db,
        current_user,
        payroll_data.employee_id,
    )

    existing = await payroll_repo.get_existing_employee_payroll(
        db,
        payroll_data.employee_id,
        payroll_data.month,
        payroll_data.year,
    )

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payroll already exists for this employee and period.",
        )

    if payroll_data.lop_days > payroll_data.paid_days:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="LOP days cannot exceed paid days.",
        )

    # Employee/company snapshot fields
    company = employee.company

    totals = calculate_payroll_totals(
        basic=payroll_data.basic,
        house_rent_allowance=payroll_data.house_rent_allowance,
        special_allowance=payroll_data.special_allowance,
        income_tax=payroll_data.income_tax,
        provident_fund=payroll_data.provident_fund,
        reimbursements=payroll_data.reimbursements,
    )

    payroll = Payroll(
        employee_id=employee.id,

        company_name=company.name,
        company_address=company.address,

        employee_name=employee.name,
        employee_code=employee.employee_code,
        designation=employee.designation,
        grade_level=employee.grade_level,
        location=employee.location,

        month=payroll_data.month,
        year=payroll_data.year,
        pay_date=payroll_data.pay_date,
        paid_days=payroll_data.paid_days,
        lop_days=payroll_data.lop_days,

        bank_name=employee.bank_name,
        account_number=employee.account_number,
        pan_number=employee.pan_number,

        **totals,
    )

    return await payroll_repo.create_payroll(db, payroll)


async def get_payroll_records(
    db: AsyncSession,
    current_user,
    *,
    page: int = 1,
    page_size: int = 10,
    employee_id: int | None = None,
    month: int | None = None,
    year: int | None = None,
    from_month: int | None = None,
    from_year: int | None = None,
    to_month: int | None = None,
    to_year: int | None = None,
    search: str | None = None,
    min_net_payable: Decimal | None = None,
    max_net_payable: Decimal | None = None,
    sort_by: str = "created_at",
    sort_order: str = "desc",
):
    """Retrieve payroll records according to the user's role."""

    if page < 1 or not 1 <= page_size <= 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pagination values.",
        )

    company_id = None

    if current_user.role == Role.ADMIN.value:
        pass

    elif current_user.role == Role.HR.value:
        company_id = current_user.company_id

        if not company_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR account is not associated with a company.",
            )

    elif current_user.role == Role.EMPLOYEE.value:
        employee_id = current_user.employee_id

        if not employee_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Employee profile not found.",
            )

    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied.",
        )

    if (
        min_net_payable is not None
        and max_net_payable is not None
        and min_net_payable > max_net_payable
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Minimum amount cannot exceed maximum amount.",
        )

    records, total = await payroll_repo.get_payroll_records(
        db,
        employee_id=employee_id,
        company_id=company_id,
        month=month,
        year=year,
        from_month=from_month,
        from_year=from_year,
        to_month=to_month,
        to_year=to_year,
        search=search,
        min_net_payable=min_net_payable,
        max_net_payable=max_net_payable,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )

    total_pages = (total + page_size - 1) // page_size

    return {
        "items": records,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_previous": page > 1,
    }


async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int,
    current_user,
):
    """Retrieve payroll history for an employee."""

    await check_employee_access(db, current_user, employee_id)

    employee = await payroll_repo.get_employee_by_id(
        db,
        employee_id,
    )

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found.",
        )

    return await payroll_repo.get_employee_payroll(
        db,
        employee_id,
    )


async def get_payroll(
    db: AsyncSession,
    payroll_id: int,
    current_user,
):
    """Retrieve a single payroll record with role-based access."""

    payroll = await payroll_repo.get_payroll_by_id(
        db,
        payroll_id,
    )

    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll record not found.",
        )

    await check_employee_access(
        db,
        current_user,
        payroll.employee_id,
    )

    return payroll


async def update_payroll(
    db: AsyncSession,
    payroll_id: int,
    payroll_data: PayrollUpdate,
    current_user,
):
    """Update an existing payroll record. Admin and HR only."""

    if current_user.role not in [Role.ADMIN.value, Role.HR.value]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update payroll.",
        )

    payroll = await get_payroll(db, payroll_id, current_user)

    update_data = payroll_data.model_dump(exclude_unset=True)

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    if (
        update_data.get("lop_days", payroll.lop_days)
        > update_data.get("paid_days", payroll.paid_days)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="LOP days cannot exceed paid days.",
        )

    # Recalculate totals using updated and existing values
    values = {
        "basic": update_data.get("basic", payroll.basic),
        "house_rent_allowance": update_data.get(
            "house_rent_allowance",
            payroll.house_rent_allowance,
        ),
        "special_allowance": update_data.get(
            "special_allowance",
            payroll.special_allowance,
        ),
        "income_tax": update_data.get(
            "income_tax",
            payroll.income_tax,
        ),
        "provident_fund": update_data.get(
            "provident_fund",
            payroll.provident_fund,
        ),
        "reimbursements": update_data.get(
            "reimbursements",
            payroll.reimbursements,
        ),
    }

    totals = calculate_payroll_totals(**values)

    for field in ("pay_date", "paid_days", "lop_days"):
        if field in update_data:
            setattr(payroll, field, update_data[field])

    for field, value in totals.items():
        setattr(payroll, field, value)

    try:
        await db.commit()
        await db.refresh(payroll)
        return payroll
    except Exception:
        await db.rollback()
        raise
