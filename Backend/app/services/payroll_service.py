# Payroll service: salary calculation, permissions, caching and payroll records.

# Decimal avoids floating point errors in money calculations.
from decimal import Decimal, ROUND_HALF_UP

# HTTP errors and the async database session.
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

# Model, schemas, repository, cache helpers, roles and access control.
from app.models.payroll import Payroll
from app.schemas.payroll import EmployeePayrollResponse, PayrollCreate, PayrollResponse, PayrollUpdate
from app.repositories import payroll_repository as payroll_repo
import hashlib
import json

from app.core.cache import (
    get_cache,
    set_cache,
    delete_cache_pattern,
)
from app.core.permissions import Role
from app.core.access_control import check_employee_access


# Reusable money constants.
ZERO = Decimal("0.00")
TWO_PLACES = Decimal("0.01")

# Builds a unique cache key from the user and the filters.
def payroll_cache_key(
    operation: str,
    current_user,
    **filters,
) -> str:

    payload = {
        "user_id": current_user.id,
        "role": current_user.role,
        **filters,
    }

    serialized = json.dumps(
        payload,
        sort_keys=True,
        default=str,
    )

    digest = hashlib.sha256(
        serialized.encode("utf-8")
    ).hexdigest()

    return f"payroll:{operation}:{digest}"


def money(value: Decimal | int | float | None) -> Decimal:
    """Convert a value into a two-decimal Decimal."""

    return Decimal(str(value if value is not None else 0)).quantize(
        TWO_PLACES,
        rounding=ROUND_HALF_UP,
    )


def number_to_words(number: int) -> str:
    """Convert a non-negative integer into Indian number words."""

    if number < 0:
        raise ValueError("Number cannot be negative.")

    # Word lists: a tens entry's index is its tens digit.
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

    # Recursive helper that converts one part of the number.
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
                ones[n // 100]
                + " Hundred"
                + (" " + convert(n % 100) if n % 100 else "")
            )

        # Indian grouping: crore, lakh, thousand.
        for divisor, label in [
            (10_000_000, "Crore"),
            (100_000, "Lakh"),
            (1000, "Thousand"),
        ]:
            if n >= divisor:
                return (
                    convert(n // divisor)
                    + " "
                    + label
                    + (" " + convert(n % divisor) if n % divisor else "")
                )

        return convert(n // 1000) + " Thousand" + (
            " " + convert(n % 1000) if n % 1000 else ""
        )

    return convert(number) or "Zero"


def amount_in_words(amount: Decimal) -> str:
    """Convert an amount into Indian Rupees words."""

    amount = money(amount)

    if amount < ZERO:
        raise ValueError("Amount cannot be negative.")

    # Split the amount into rupees and paise.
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
    employee_esi: Decimal,
    professional_tax: Decimal,
    other_deductions: Decimal,
    reimbursements: Decimal,
    employer_pf: Decimal,
    employer_esi: Decimal,
) -> dict:
    """Calculate payroll earnings, deductions and net payable."""

    # Round every input to two decimal places.
    values = {
        "basic": money(basic),
        "house_rent_allowance": money(house_rent_allowance),
        "special_allowance": money(special_allowance),
        "income_tax": money(income_tax),
        "provident_fund": money(provident_fund),
        "employee_esi": money(employee_esi),
        "professional_tax": money(professional_tax),
        "other_deductions": money(other_deductions),
        "reimbursements": money(reimbursements),
        "employer_pf": money(employer_pf),
        "employer_esi": money(employer_esi),
    }

    # No component may be negative.
    for field, value in values.items():
        if value < ZERO:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{field.replace('_', ' ').title()} cannot be negative.",
            )

    # Gross earnings = basic + HRA + special allowance.
    gross_earnings = money(
        values["basic"]
        + values["house_rent_allowance"]
        + values["special_allowance"]
    )

    # Deductions: tax, PF, ESI, professional tax and others.
    total_deductions = money(
        values["income_tax"]
        + values["provident_fund"]
        + values["employee_esi"]
        + values["professional_tax"]
        + values["other_deductions"]
    )

    total_net_pay = money(gross_earnings - total_deductions)

    if total_net_pay < ZERO:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Total deductions cannot exceed gross earnings.",
        )

    # Reimbursements are added after deductions.
    total_net_payable = money(
        total_net_pay + values["reimbursements"]
    )

    return {
        **values,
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
) -> Payroll:
    """Create payroll for an employee. Admin and HR only."""

    # Only Admin and HR may create payroll.
    if current_user.role not in {Role.ADMIN.value, Role.HR.value}:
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

    # One payroll per employee per month.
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

    # Company and designation details come from the employee.
    company = employee.company
    designation = employee.designation

    if not company:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Employee company information is missing.",
        )

    employee_name = (
        f"{employee.first_name or ''} {employee.last_name or ''}"
    ).strip()

    location = ", ".join(
        part.strip()
        for part in [employee.city, employee.state]
        if part and part.strip()
    )

    # These details must exist before a payslip can be created.
    required_fields = {
        "Company name": company.name,
        "Company address": company.address,
        "Employee name": employee_name,
        "Employee code": employee.employee_code,
        "Employee designation": designation.title if designation else None,
        "Employee grade level": employee.grade_level,
        "Employee location": location,
        "Bank name": employee.bank_name,
        "Bank account number": employee.account_number,
        "PAN number": employee.pan_number,
    }

    missing_fields = [
        field
        for field, value in required_fields.items()
        if value is None or not str(value).strip()
    ]

    if missing_fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Payroll cannot be created. Missing employee/company "
                "information: " + ", ".join(missing_fields)
            ),
        )

    # Calculate earnings, deductions and net payable.
    totals = calculate_payroll_totals(
        basic=payroll_data.basic,
        house_rent_allowance=payroll_data.house_rent_allowance,
        special_allowance=payroll_data.special_allowance,
        income_tax=payroll_data.income_tax,
        provident_fund=payroll_data.provident_fund,
        employee_esi=payroll_data.employee_esi,
        professional_tax=payroll_data.professional_tax,
        other_deductions=payroll_data.other_deductions,
        reimbursements=payroll_data.reimbursements,
        employer_pf=payroll_data.employer_pf,
        employer_esi=payroll_data.employer_esi,
    )

    payroll = Payroll(
        employee_id=employee.id,

        # Snapshots keep old payslips unchanged if employee or company details change.
        # Company snapshot
        company_name=company.name,
        company_address=company.address,

        # Employee snapshot
        employee_name=employee_name,
        employee_code=employee.employee_code,
        designation=designation.title,
        grade_level=employee.grade_level,
        location=location,

        # Pay period
        month=payroll_data.month,
        year=payroll_data.year,
        pay_date=payroll_data.pay_date,
        paid_days=payroll_data.paid_days,
        lop_days=payroll_data.lop_days,

        # Bank and tax snapshot
        bank_name=employee.bank_name,
        account_number=employee.account_number,
        pan_number=employee.pan_number,

        # Calculated earnings and deductions
        **totals,
    )

    created_payroll = await payroll_repo.create_payroll(
    db,
    payroll,
)

    # Cached payroll data is now out of date.
    await delete_cache_pattern("payroll:*")

    return created_payroll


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
) -> dict:
    """Retrieve payroll records according to the user's role."""

    # Validate filters here too, not only in the route.
    if page < 1 or not 1 <= page_size <= 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pagination values.",
        )

    if month is not None and not 1 <= month <= 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Month must be between 1 and 12.",
        )

    if from_month is not None and not 1 <= from_month <= 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="From month must be between 1 and 12.",
        )

    if to_month is not None and not 1 <= to_month <= 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="To month must be between 1 and 12.",
        )
        
    if year is not None and year < 2000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Year must be at least 2000.",
    )

    if from_year is not None and from_year < 2000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="From year must be at least 2000.",
        )

    if to_year is not None and to_year < 2000:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="To year must be at least 2000.",
        )

    # A period range needs all four values.
    range_values = [
        from_month,
        from_year,
        to_month,
        to_year,
    ]

    if any(value is not None for value in range_values):
        if not all(value is not None for value in range_values):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="All four date range parameters are required.",
            )

        if (from_year, from_month) > (to_year, to_month):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Start period cannot be after end period.",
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

    if (
        (min_net_payable is not None and min_net_payable < ZERO)
        or (max_net_payable is not None and max_net_payable < ZERO)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Net payable filters cannot be negative.",
        )

    # Apply the role-based scope: company for HR, own records for employees.
    # Initialize filters to prevent unbound variables.
    company_id = None
    filtered_employee_id = employee_id

    if current_user.role == Role.ADMIN.value:
        pass

    elif current_user.role == Role.HR.value:
        if not current_user.employee_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR employee profile not found.",
            )

        hr_employee = await payroll_repo.get_employee_by_id(
            db,
            current_user.employee_id,
        )

        if not hr_employee:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="HR employee profile not found.",
            )

        company_id = hr_employee.company_id

    elif current_user.role == Role.EMPLOYEE.value:
        if not current_user.employee_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Employee profile not found.",
            )

        filtered_employee_id = current_user.employee_id

    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied.",
        )
    
    cache_key = payroll_cache_key(
        "list",
        current_user,
        employee_id=filtered_employee_id,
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

    cached_result = await get_cache(cache_key)

    if cached_result is not None:
        return cached_result

    # Not cached: load from the database.
    records, total = await payroll_repo.get_payroll_records(
        db,
        employee_id=filtered_employee_id,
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

    # Round up so a partly filled last page is counted.
    total_pages = (total + page_size - 1) // page_size

    result = {
        "items": [
            PayrollResponse.model_validate(record).model_dump(mode="json")
            for record in records
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_previous": page > 1,
    }

    await set_cache(cache_key, result, ttl=120)

    return result


async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int,
    current_user,
) -> list[Payroll]:
    """Retrieve payroll history for an employee."""

    employee = await payroll_repo.get_employee_by_id(
        db,
        employee_id,
    )

    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found.",
        )

    await check_employee_access(
        db,
        current_user,
        employee_id,
    )

    cache_key = payroll_cache_key(
        "employee_history",
        current_user,
        employee_id=employee_id,
    )

    cached_result = await get_cache(cache_key)

    if cached_result is not None:
        return cached_result

    records = await payroll_repo.get_employee_payroll(
        db,
        employee_id,
    )

    # Uses the employee schema for every role.
    result = [
        EmployeePayrollResponse.model_validate(record).model_dump(
            mode="json"
        )
        for record in records
    ]

    await set_cache(cache_key, result, ttl=300)

    return result

async def get_payroll(
    db: AsyncSession,
    payroll_id: int,
    current_user,
) -> Payroll:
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
) -> Payroll:
    """Update an existing payroll record. Admin and HR only."""

    if current_user.role not in {Role.ADMIN.value, Role.HR.value}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update payroll.",
        )

    # Loads the record and checks access to its employee.
    payroll = await get_payroll(
        db,
        payroll_id,
        current_user,
    )

    update_data = payroll_data.model_dump(exclude_unset=True)

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    # Use new values where sent, otherwise keep the stored ones.
    paid_days = update_data.get("paid_days", payroll.paid_days)
    lop_days = update_data.get("lop_days", payroll.lop_days)

    if lop_days > paid_days:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="LOP days cannot exceed paid days.",
        )


    # Combine stored and new amounts so totals can be recalculated.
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

        "employee_esi": update_data.get(
            "employee_esi",
            payroll.employee_esi,
        ),

        "professional_tax": update_data.get(
            "professional_tax",
            payroll.professional_tax,
        ),

        "other_deductions": update_data.get(
            "other_deductions",
            payroll.other_deductions,
        ),

        "reimbursements": update_data.get(
            "reimbursements",
            payroll.reimbursements,
        ),

        "employer_pf": update_data.get(
            "employer_pf",
            payroll.employer_pf,
        ),

        "employer_esi": update_data.get(
            "employer_esi",
            payroll.employer_esi,
        ),
    }

    totals = calculate_payroll_totals(**values)


    # Save the changes, undoing them if anything fails.
    try:
        for field in ("pay_date", "paid_days", "lop_days"):
            if field in update_data:
                setattr(payroll, field, update_data[field])

        for field, value in totals.items():
            setattr(payroll, field, value)

        await db.commit()
        await db.refresh(payroll)
        await delete_cache_pattern("payroll:*")

        return payroll

    except Exception:
        await db.rollback()
        raise