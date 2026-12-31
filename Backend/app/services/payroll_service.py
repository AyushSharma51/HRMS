
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.payroll import Payroll
from app.schemas.payroll import (
    EmployeePayrollResponse,
    PayrollCreate,
    PayrollResponse,
    PayrollUpdate,
    PayrollStatusUpdate,
    PayrollBulkGenerateRequest,
    PayrollBulkGenerateResult,
    PayrollBulkGenerateResponse,
)

from app.repositories import payroll_repository as payroll_repo
from app.repositories import employee_repository as employee_repo
from app.repositories import salary_profile_repository as salary_profile_repo
from app.repositories import attendance_repository as attendance_repo
from app.repositories import leave_repository as leave_repo
from app.repositories import holiday_repository as holiday_repo

from app.core.cache import (
    get_cache,
    set_cache,
    delete_cache_pattern,
)
from app.core.permissions import Role
from app.core.access_control import (
    check_employee_access,
    get_user_employee,
)


# ============================================================
# CONSTANTS
# ============================================================

ZERO = Decimal("0.00")
ONE = Decimal("1.00")
HALF = Decimal("0.50")

TWO_PLACES = Decimal("0.01")

# Salary is divided by 30 irrespective of the number of
# calendar days in a particular month.
MONTHLY_SALARY_DIVISOR = Decimal("30")

# Quarterly paid-leave allowances.
QUARTERLY_CL_ALLOWANCE = Decimal("4.00")
QUARTERLY_SL_ALLOWANCE = Decimal("2.00")

# Leave year runs from April to March.
# Q1: April-June
# Q2: July-September
# Q3: October-December
# Q4: January-March


# ============================================================
# GENERAL HELPERS
# ============================================================

def money(value) -> Decimal:
    """
    Convert a number into Decimal with two decimal places.

    Decimal is used instead of float to avoid monetary
    calculation inaccuracies.
    """

    return Decimal(
        str(value if value is not None else 0)
    ).quantize(
        TWO_PLACES,
        rounding=ROUND_HALF_UP,
    )


def payroll_cache_key(
    operation: str,
    current_user,
    **filters,
) -> str:
    """
    Generate a unique cache key for a payroll operation.

    User ID and role are included so that cached results
    are not accidentally shared between different users.
    """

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


def month_range(year: int, month: int) -> tuple[date, date]:
    """
    Return the first and last calendar dates of a month.

    Both dates are inclusive.
    """

    last_day = monthrange(year, month)[1]

    return (
        date(year, month, 1),
        date(year, month, last_day),
    )


def iter_dates(
    start_date: date,
    end_date: date,
):
    """Yield every calendar date between two dates, inclusive."""

    current = start_date

    while current <= end_date:
        yield current
        current += timedelta(days=1)


def get_quarter_start(day: date) -> date:
    """
    Return the beginning of the financial-year quarter.

    Financial year:
        April-March
    """

    if day.month in (4, 5, 6):
        return date(day.year, 4, 1)

    if day.month in (7, 8, 9):
        return date(day.year, 7, 1)

    if day.month in (10, 11, 12):
        return date(day.year, 10, 1)

    if day.month in (1, 2, 3):
        return date(day.year, 1, 1)

    raise ValueError("Invalid month.")


def get_quarter_end(day: date) -> date:
    """Return the last day of the financial-year quarter."""

    if day.month in (4, 5, 6):
        return date(day.year, 6, 30)

    if day.month in (7, 8, 9):
        return date(day.year, 9, 30)

    if day.month in (10, 11, 12):
        return date(day.year, 12, 31)

    if day.month in (1, 2, 3):
        return date(day.year, 3, 31)

    raise ValueError("Invalid month.")


def round_leave_days(days: Decimal) -> Decimal:
    """
    Round leave days to the nearest half day.

    This preserves half-day attendance calculations.
    """

    return (
        (days * 2).quantize(
            Decimal("1"),
            rounding=ROUND_HALF_UP,
        )
        / 2
    ).quantize(TWO_PLACES)


# ============================================================
# INDIAN CURRENCY TO WORDS
# ============================================================

def number_to_words(number: int) -> str:
    """Convert a non-negative integer into Indian number words."""

    if number < 0:
        raise ValueError("Number cannot be negative.")

    ones = [
        "",
        "One",
        "Two",
        "Three",
        "Four",
        "Five",
        "Six",
        "Seven",
        "Eight",
        "Nine",
        "Ten",
        "Eleven",
        "Twelve",
        "Thirteen",
        "Fourteen",
        "Fifteen",
        "Sixteen",
        "Seventeen",
        "Eighteen",
        "Nineteen",
    ]

    tens = [
        "",
        "",
        "Twenty",
        "Thirty",
        "Forty",
        "Fifty",
        "Sixty",
        "Seventy",
        "Eighty",
        "Ninety",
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
                ones[n // 100]
                + " Hundred"
                + (
                    " " + convert(n % 100)
                    if n % 100
                    else ""
                )
            )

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
                    + (
                        " " + convert(n % divisor)
                        if n % divisor
                        else ""
                    )
                )

        return ""

    return convert(number) or "Zero"


def amount_in_words(amount: Decimal) -> str:
    """Convert an amount into Indian Rupees and Paise words."""

    amount = money(amount)

    if amount < ZERO:
        raise ValueError("Amount cannot be negative.")

    rupees = int(amount)

    paise = int(
        (amount - Decimal(rupees)) * 100
    )

    result = f"{number_to_words(rupees)} Rupees"

    if paise:
        result += (
            f" and {number_to_words(paise)} Paise"
        )

    return result + " Only"


# ============================================================
# PAYROLL TOTAL CALCULATION
# ============================================================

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
    """
    Calculate gross earnings, deductions and net payable.

    Employer PF and employer ESI are stored separately.
    They are not deducted from the employee's net salary.
    """

    values = {
        "basic": money(basic),
        "house_rent_allowance": money(
            house_rent_allowance
        ),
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

    # Validate every monetary component.
    for field, value in values.items():

        if value < ZERO:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"{field.replace('_', ' ').title()} "
                    "cannot be negative."
                ),
            )

    # Gross earnings consist of the three earning components.
    gross_earnings = money(
        values["basic"]
        + values["house_rent_allowance"]
        + values["special_allowance"]
    )

    # Employee deductions.
    total_deductions = money(
        values["income_tax"]
        + values["provident_fund"]
        + values["employee_esi"]
        + values["professional_tax"]
        + values["other_deductions"]
    )

    total_net_pay = money(
        gross_earnings - total_deductions
    )

    if total_net_pay < ZERO:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Total deductions cannot exceed gross earnings."
            ),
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
        "amount_in_words": amount_in_words(
            total_net_payable
        ),
    }


# ============================================================
# SALARY PROFILE CALCULATION
# ============================================================

def get_profile_for_day(
    profiles: list,
    day: date,
):
    """
    Find the salary profile effective on a particular date.

    Salary profile history is sorted newest first, so the
    first matching profile is used.
    """

    for profile in profiles:

        if profile.effective_from > day:
            continue

        if (
            profile.effective_to is not None
            and profile.effective_to < day
        ):
            continue

        return profile

    return None


def calculate_monthly_salary(
    profiles: list,
    start_date: date,
    end_date: date,
) -> dict:
    """
    Calculate salary for a payroll month.

    Every profile is applied only for the dates on which
    it was effective.

    Example:
        Profile A: effective April 1-15
        Profile B: effective April 16 onwards

    Each profile contributes its monthly component / 30
    multiplied by the number of effective calendar days.
    """

    totals = {
        "basic": ZERO,
        "house_rent_allowance": ZERO,
        "special_allowance": ZERO,
        "income_tax": ZERO,
        "provident_fund": ZERO,
        "employee_esi": ZERO,
        "professional_tax": ZERO,
        "other_deductions": ZERO,
        "employer_pf": ZERO,
        "employer_esi": ZERO,
    }

    for day in iter_dates(start_date, end_date):

        profile = get_profile_for_day(
            profiles,
            day,
        )

        if profile is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "No salary profile is effective for "
                    f"{day.isoformat()}."
                ),
            )

        for component in totals:

            monthly_amount = money(
                getattr(profile, component, ZERO)
            )

            daily_amount = (
                monthly_amount / MONTHLY_SALARY_DIVISOR
            )

            totals[component] += daily_amount

    # Round accumulated amounts only after summing the daily values.
    return {
        field: money(value)
        for field, value in totals.items()
    }


# ============================================================
# LEAVE AND ATTENDANCE CALCULATION
# ============================================================

def is_working_weekday(day: date) -> bool:
    """
    Monday-Friday are treated as normal working weekdays.

    Saturday and Sunday are excluded from automatic
    missing-attendance CL calculations.
    """

    return day.weekday() < 5


def get_leave_type(value) -> str:
    """Normalize an enum or string leave type."""

    return str(
        getattr(value, "value", value)
    ).lower()


def calculate_leave_usage(
    start_date: date,
    end_date: date,
    attendance_records: list,
    approved_leaves: list,
    holidays: list,
) -> dict:
    """
    Calculate CL and SL usage for a payroll month.

    Rules:
    - Approved CL consumes the CL allowance.
    - Approved SL consumes the SL allowance.
    - Missing attendance on a working weekday consumes CL.
    - Half-day attendance consumes 0.5 CL.
    - Bereavement leave does not consume CL or SL allowance.
    - Weekends and company holidays are not automatic CL days.

    Approved leave takes precedence over missing attendance.
    This prevents the same day from being counted twice.
    """

    attendance_by_date = {
        record.work_date: record
        for record in attendance_records
    }

    holiday_dates = {
        holiday.holiday_date
        for holiday in holidays
        if not holiday.is_optional
    }

    # Each date is stored with its leave type.
    approved_leave_by_date = {}

    for leave in approved_leaves:

        leave_type = get_leave_type(
            leave.leave_type
        )

        leave_start = max(
            leave.from_date,
            start_date,
        )

        leave_end = min(
            leave.to_date,
            end_date,
        )

        for day in iter_dates(
            leave_start,
            leave_end,
        ):

            # Only working weekdays consume leave allowance.
            if not is_working_weekday(day):
                continue

            if day in holiday_dates:
                continue

            approved_leave_by_date[day] = leave_type

    casual_days = ZERO
    sick_days = ZERO
    bereavement_days = ZERO

    for day in iter_dates(start_date, end_date):

        if not is_working_weekday(day):
            continue

        if day in holiday_dates:
            continue

        # Approved leave is handled before attendance.
        approved_type = approved_leave_by_date.get(day)

        if approved_type is not None:

            if approved_type in {
                "casual",
                "casual_leave",
                "cl",
            }:
                casual_days += ONE

            elif approved_type in {
                "sick",
                "sick_leave",
                "sl",
            }:
                sick_days += ONE

            elif approved_type in {
                "bereavement",
                "bereavement_leave",
            }:
                bereavement_days += ONE

            continue

        attendance = attendance_by_date.get(day)

        # No record on a working weekday:
        # automatically consume one CL day.
        if attendance is None:
            casual_days += ONE
            continue

        attendance_status = str(
            getattr(attendance.status, "value", attendance.status)
        ).lower()

        # A half-day attendance consumes half a CL day.
        if attendance_status == "half_day":
            casual_days += HALF

        # An explicitly absent day also consumes CL.
        elif attendance_status == "absent":
            casual_days += ONE

        # Present, late and other non-absence statuses do not
        # consume the CL allowance.

    return {
        "casual_days": round_leave_days(casual_days),
        "sick_days": round_leave_days(sick_days),
        "bereavement_days": round_leave_days(
            bereavement_days
        ),
    }


def calculate_quarterly_lop(
    current_usage: dict,
    previous_usage: dict,
    previously_charged_lop: Decimal,
) -> Decimal:
    """
    Calculate the LOP generated by the current payroll month.

    CL and SL have separate quarterly allowances.

    We compare cumulative excess through the current month
    with cumulative excess through the previous month.

    Previously charged LOP is then subtracted to prevent
    charging the same excess twice.
    """

    current_cl_excess = max(
        ZERO,
        current_usage["casual_days"]
        - QUARTERLY_CL_ALLOWANCE,
    )

    current_sl_excess = max(
        ZERO,
        current_usage["sick_days"]
        - QUARTERLY_SL_ALLOWANCE,
    )

    previous_cl_excess = max(
        ZERO,
        previous_usage["casual_days"]
        - QUARTERLY_CL_ALLOWANCE,
    )

    previous_sl_excess = max(
        ZERO,
        previous_usage["sick_days"]
        - QUARTERLY_SL_ALLOWANCE,
    )

    current_total_excess = (
        current_cl_excess + current_sl_excess
    )

    previous_total_excess = (
        previous_cl_excess + previous_sl_excess
    )

    # Only the additional excess generated this month.
    new_excess = max(
        ZERO,
        current_total_excess - previous_total_excess,
    )

    # Avoid charging LOP already included in an earlier payroll.
    additional_lop = max(
        ZERO,
        new_excess - previously_charged_lop,
    )

    return round_leave_days(additional_lop)


async def get_leave_and_attendance_data(
    db: AsyncSession,
    employee,
    start_date: date,
    end_date: date,
) -> dict:
    """
    Fetch the employee's attendance, approved leaves and
    company holidays for the payroll period.
    """

    attendance_records = await attendance_repo.list_records(
        db,
        company_id=employee.company_id,
        employee_id=employee.id,
        from_date=start_date,
        to_date=end_date,
        limit=100,
    )

    approved_leaves = (
        await leave_repo.get_approved_leaves_for_period(
            db,
            employee_id=employee.id,
            from_date=start_date,
            to_date=end_date,
        )
    )

    holidays = await holiday_repo.list_holidays(
        db,
        company_id=employee.company_id,
        from_date=start_date,
        to_date=end_date,
    )

    return {
        "attendance_records": attendance_records,
        "approved_leaves": approved_leaves,
        "holidays": holidays,
    }


async def calculate_employee_leave_usage(
    db: AsyncSession,
    employee,
    period_start: date,
    period_end: date,
) -> tuple[dict, dict]:
    """
    Calculate cumulative leave usage through the current
    payroll month and through the previous month.

    Leave before the employee's joining date is excluded.
    Quarterly allowances remain unchanged.
    """

    quarter_start = get_quarter_start(period_start)

    # An employee cannot accumulate leave usage before joining.
    employment_start = max(
        quarter_start,
        employee.joining_date,
    )

    previous_month_end = period_start - timedelta(days=1)

    # Fetch attendance and leave records from employment start.
    current_data = await get_leave_and_attendance_data(
        db,
        employee,
        employment_start,
        period_end,
    )

    current_usage = calculate_leave_usage(
        employment_start,
        period_end,
        current_data["attendance_records"],
        current_data["approved_leaves"],
        current_data["holidays"],
    )

    # No previous usage if the employee joined during this month.
    if previous_month_end < employment_start:
        previous_usage = {
            "casual_days": ZERO,
            "sick_days": ZERO,
            "bereavement_days": ZERO,
        }

    else:
        previous_data = await get_leave_and_attendance_data(
            db,
            employee,
            employment_start,
            previous_month_end,
        )

        previous_usage = calculate_leave_usage(
            employment_start,
            previous_month_end,
            previous_data["attendance_records"],
            previous_data["approved_leaves"],
            previous_data["holidays"],
        )

    return current_usage, previous_usage
# ============================================================
# PREVIOUS PAYROLL LOP
# ============================================================

async def get_previously_charged_lop(
    db: AsyncSession,
    employee_id: int,
    quarter_start: date,
    current_month_start: date,
) -> Decimal:
    """
    Retrieve LOP already charged in earlier payroll months
    of the current quarter.

    Payroll records store an aggregate lop_days value.
    """

    records = await payroll_repo.get_employee_payroll(
        db,
        employee_id,
    )

    total_lop = ZERO

    for record in records:

        record_start = date(
            record.year,
            record.month,
            1,
        )

        # Ignore the current month and later months.
        if record_start >= current_month_start:
            continue

        # Ignore payroll records outside the quarter.
        if record_start < quarter_start:
            continue

        # Only approved or paid payrolls are considered finalized.
        if record.status not in {"approved", "paid"}:
            continue

        total_lop += Decimal(str(record.lop_days or 0))

    return round_leave_days(total_lop)


# ============================================================
# CREATE PAYROLL
# ============================================================


async def create_payroll(
    db: AsyncSession,
    payroll_data: PayrollCreate,
    current_user,
) -> Payroll:
    """
    Generate a payroll record from the employee's salary profile.

    Payroll generation is restricted to Admin and HR.

    The salary profile supplies recurring salary components.
    Attendance and approved leave records determine LOP.
    """

    # --------------------------------------------------------
    # 1. Authorization
    # --------------------------------------------------------

    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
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
        employee.id,
    )

    # --------------------------------------------------------
    # 2. Prevent duplicate payroll
    # --------------------------------------------------------

    existing = await payroll_repo.get_existing_employee_payroll(
        db,
        employee.id,
        payroll_data.month,
        payroll_data.year,
    )

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Payroll already exists for this employee "
                "and period."
            ),
        )

    # --------------------------------------------------------
    # 3. Determine payroll dates
    # --------------------------------------------------------

    period_start, period_end = month_range(
        payroll_data.year,
        payroll_data.month,
    )

    # Salary cannot be generated before the employee joins.
    salary_start_date = max(
        period_start,
        employee.joining_date,
    )

    if salary_start_date > period_end:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Employee joined after the requested payroll period."
            ),
        )

    # --------------------------------------------------------
    # 4. Load salary profile history
    # --------------------------------------------------------

    profiles = await salary_profile_repo.get_salary_profile_history(
        db,
        employee.id,
    )

    if not profiles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "No salary profile exists for this employee."
            ),
        )

    # Calculate salary components across all profile revisions
    # effective during the employee's eligible salary period.
    salary = calculate_monthly_salary(
        profiles,
        salary_start_date,
        period_end,
    )

    # Use the profile effective on the employee's
    # first eligible salary date.
    first_day_profile = get_profile_for_day(
        profiles,
        salary_start_date,
    )

    if first_day_profile is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "No salary profile is effective from the "
                "employee's salary start date."
            ),
        )

    # --------------------------------------------------------
    # 5. Calculate leave usage and LOP
    # --------------------------------------------------------

    current_usage, previous_usage = (
        await calculate_employee_leave_usage(
            db,
            employee,
            period_start,
            period_end,
        )
    )

    quarter_start = get_quarter_start(period_start)

    previously_charged_lop = (
        await get_previously_charged_lop(
            db,
            employee.id,
            quarter_start,
            period_start,
        )
    )

    lop_days = calculate_quarterly_lop(
        current_usage,
        previous_usage,
        previously_charged_lop,
    )

    # --------------------------------------------------------
    # 6. Calculate LOP monetary deduction
    # --------------------------------------------------------

    # Daily salary uses the fixed 30-day divisor.
    #
    # Basic, HRA and special allowance are all included
    # because LOP reduces the employee's gross earnings.
    gross_earnings = money(
        salary["basic"]
        + salary["house_rent_allowance"]
        + salary["special_allowance"]
    )

    daily_gross_salary = money(
        gross_earnings / MONTHLY_SALARY_DIVISOR
    )

    lop_deduction = money(
        daily_gross_salary * lop_days
    )

    # --------------------------------------------------------
    # 7. Prepare other deductions
    # --------------------------------------------------------

    # The existing Payroll model does not contain a separate
    # lop_deduction field.
    #
    # Therefore, LOP is included in other_deductions.
    other_deductions = money(
        salary["other_deductions"] + lop_deduction
    )

    # --------------------------------------------------------
    # 8. Calculate final payroll totals
    # --------------------------------------------------------

    totals = calculate_payroll_totals(
        basic=salary["basic"],
        house_rent_allowance=salary["house_rent_allowance"],
        special_allowance=salary["special_allowance"],
        income_tax=salary["income_tax"],
        provident_fund=salary["provident_fund"],
        employee_esi=salary["employee_esi"],
        professional_tax=salary["professional_tax"],
        other_deductions=other_deductions,
        reimbursements=payroll_data.reimbursements,
        employer_pf=salary["employer_pf"],
        employer_esi=salary["employer_esi"],
    )

    # --------------------------------------------------------
    # 9. Employee and company snapshot
    # --------------------------------------------------------

    company = employee.company
    designation = employee.designation

    if not company:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Employee company information is missing.",
        )

    employee_name = (
        f"{employee.first_name or ''} "
        f"{employee.last_name or ''}"
    ).strip()

    location = ", ".join(
        part.strip()
        for part in [
            employee.city,
            employee.state,
        ]
        if part and part.strip()
    )

    required_fields = {
        "Company name": company.name,
        "Company address": company.address,
        "Employee name": employee_name,
        "Employee code": employee.employee_code,
        "Employee designation": (
            designation.title if designation else None
        ),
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
                "Payroll cannot be created. Missing information: "
                + ", ".join(missing_fields)
            ),
        )

    # --------------------------------------------------------
    # 10. Calculate paid days
    # --------------------------------------------------------

    # Only calendar days from the employee's eligible
    # salary start date are considered.
    eligible_calendar_days = (
        period_end - salary_start_date
    ).days + 1

    paid_days = (
        eligible_calendar_days - int(lop_days)
    )

    if paid_days < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Calculated paid days cannot be negative.",
        )

    # --------------------------------------------------------
    # 11. Create payroll snapshot
    # --------------------------------------------------------

    payroll = Payroll(
        employee_id=employee.id,
        salary_profile_id=first_day_profile.id,

        # Draft payroll can be reviewed before approval.
        status="draft",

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
        paid_days=paid_days,
        lop_days=int(lop_days),

        # Bank and tax snapshot
        bank_name=employee.bank_name,
        account_number=employee.account_number,
        pan_number=employee.pan_number,

        # Earnings and deductions
        **totals,
    )

    # --------------------------------------------------------
    # 12. Save payroll
    # --------------------------------------------------------

    try:
        created_payroll = await payroll_repo.create_payroll(
            db,
            payroll,
        )

        # Invalidate cached payroll data.
        await delete_cache_pattern("payroll:*")

        return created_payroll

    except Exception:
        await db.rollback()
        raise
# ============================================================
# BULK PAYROLL GENERATION
# ============================================================

async def generate_bulk_payroll(
    db: AsyncSession,
    payroll_data: PayrollBulkGenerateRequest,
    current_user,
) -> PayrollBulkGenerateResponse:
    """
    Generate draft payroll records for all eligible employees.

    Admin:
        Can generate payroll across all companies.

    HR:
        Can generate payroll only for their own company.

    Employee:
        Cannot generate bulk payroll.

    Existing payroll records are never overwritten.
    Each employee is processed independently.
    """

    # --------------------------------------------------------
    # 1. Authorization
    # --------------------------------------------------------

    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to generate bulk payroll.",
        )

    # --------------------------------------------------------
    # 2. Determine company scope
    # --------------------------------------------------------

    company_id = None

    if current_user.role == Role.HR.value:
        current_employee = await get_user_employee(
            db,
            current_user,
        )

        company_id = current_employee.company_id

    # --------------------------------------------------------
    # 3. Determine payroll period
    # --------------------------------------------------------

    _, period_end = month_range(
        payroll_data.year,
        payroll_data.month,
    )

    # --------------------------------------------------------
    # 4. Fetch eligible employees
    # --------------------------------------------------------

    employees = await employee_repo.get_employees_for_payroll_generation(
        db,
        period_end=period_end,
        company_id=company_id,
    )

        # Capture employee details before processing.
    # Each payroll creation commits the session and may expire
    # ORM objects already loaded in this session.
    candidates = [
        {
            "id": employee.id,
            "code": employee.employee_code,
            "name": (
                f"{employee.first_name or ''} "
                f"{employee.last_name or ''}"
            ).strip() or f"Employee #{employee.id}",
        }
        for employee in employees
    ]

    results: list[PayrollBulkGenerateResult] = []

    created = 0
    skipped = 0
    failed = 0

    # --------------------------------------------------------
    # 5. Generate payroll employee by employee
    # --------------------------------------------------------

    for candidate in candidates:

        individual_request = PayrollCreate(
            employee_id=candidate["id"],
            month=payroll_data.month,
            year=payroll_data.year,
            pay_date=payroll_data.pay_date,
            paid_days=0,
        )

        try:
            await create_payroll(
                db,
                individual_request,
                current_user,
            )

            created += 1

            results.append(
                PayrollBulkGenerateResult(
                    employee_id=candidate["id"],
                    employee_code=candidate["code"],
                    employee_name=candidate["name"],
                    status="created",
                    message="Payroll generated successfully.",
                )
            )

        except HTTPException as exc:

            # Authorization failures must stop the entire operation.
            if exc.status_code == status.HTTP_403_FORBIDDEN:
                raise

            if exc.status_code == status.HTTP_409_CONFLICT:
                skipped += 1
                result_status = "skipped"
            else:
                failed += 1
                result_status = "failed"

            results.append(
                PayrollBulkGenerateResult(
                    employee_id=candidate["id"],
                    employee_code=candidate["code"],
                    employee_name=candidate["name"],
                    status=result_status,
                    message=str(exc.detail),
                )
            )

        except Exception:
            await db.rollback()

            failed += 1

            results.append(
                PayrollBulkGenerateResult(
                    employee_id=candidate["id"],
                    employee_code=candidate["code"],
                    employee_name=candidate["name"],
                    status="failed",
                    message="Unexpected database or processing error.",
                )
            )

    # --------------------------------------------------------
    # 6. Return generation summary
    # --------------------------------------------------------

    return PayrollBulkGenerateResponse(
        total_eligible=len(candidates),
        created=created,
        skipped=skipped,
        failed=failed,
        results=results,
    )

# ============================================================
# LIST PAYROLL RECORDS
# ============================================================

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
    """Retrieve payroll records with role-based filtering."""

    # Validate pagination.
    if page < 1 or not 1 <= page_size <= 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pagination values.",
        )

    # Validate month filters.
    for field, value in {
        "Month": month,
        "From month": from_month,
        "To month": to_month,
    }.items():

        if value is not None and not 1 <= value <= 12:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{field} must be between 1 and 12.",
            )

    # Validate year filters.
    for field, value in {
        "Year": year,
        "From year": from_year,
        "To year": to_year,
    }.items():

        if value is not None and value < 2000:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{field} must be at least 2000.",
            )

    range_values = [
        from_month,
        from_year,
        to_month,
        to_year,
    ]

    # If any range parameter is supplied, all four are required.
    if any(value is not None for value in range_values):

        if not all(value is not None for value in range_values):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "All four date range parameters are required."
                ),
            )

        if (from_year, from_month) > (to_year, to_month):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Start period cannot be after end period."
                ),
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
        min_net_payable is not None
        and min_net_payable < ZERO
    ) or (
        max_net_payable is not None
        and max_net_payable < ZERO
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Net payable filters cannot be negative.",
        )

    # --------------------------------------------------------
    # Role-based filtering
    # --------------------------------------------------------

    company_id = None
    filtered_employee_id = employee_id

    if current_user.role == Role.ADMIN.value:
        # Admin can see all companies.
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

        # HR can see payroll only for their company.
        company_id = hr_employee.company_id

    elif current_user.role == Role.EMPLOYEE.value:

        if not current_user.employee_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Employee profile not found.",
            )

        # Employees can only see their own payroll.
        filtered_employee_id = current_user.employee_id

    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied.",
        )

    # --------------------------------------------------------
    # Cache lookup
    # --------------------------------------------------------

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

    # --------------------------------------------------------
    # Database query
    # --------------------------------------------------------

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

    total_pages = (
        (total + page_size - 1) // page_size
    )

    result = {
        "items": [
            PayrollResponse.model_validate(
                record
            ).model_dump(mode="json")
            for record in records
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_previous": page > 1,
    }

    await set_cache(
        cache_key,
        result,
        ttl=120,
    )

    return result


# ============================================================
# EMPLOYEE PAYROLL HISTORY
# ============================================================

async def get_employee_payroll(
    db: AsyncSession,
    employee_id: int,
    current_user,
):
    """Retrieve payroll history for one employee."""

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

    result = [
        EmployeePayrollResponse.model_validate(
            record
        ).model_dump(mode="json")
        for record in records
    ]

    await set_cache(
        cache_key,
        result,
        ttl=300,
    )

    return result


# ============================================================
# GET SINGLE PAYROLL
# ============================================================

async def get_payroll(
    db: AsyncSession,
    payroll_id: int,
    current_user,
) -> Payroll:
    """Retrieve one payroll record after checking permissions."""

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


# ============================================================
# UPDATE PAYROLL
# ============================================================

async def update_payroll(
    db: AsyncSession,
    payroll_id: int,
    payroll_data: PayrollUpdate,
    current_user,
) -> Payroll:
    """
    Update an existing draft payroll.

    Approved and paid payrolls are immutable so that
    finalized payslips remain reliable historical records.
    """

    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update payroll.",
        )

    payroll = await get_payroll(
        db,
        payroll_id,
        current_user,
    )

    # Only draft records can be edited.
    if payroll.status != "draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Only draft payroll records can be updated."
            ),
        )

    update_data = payroll_data.model_dump(
        exclude_unset=True
    )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    # --------------------------------------------------------
    # Validate attendance day values
    # --------------------------------------------------------

    paid_days = update_data.get(
        "paid_days",
        payroll.paid_days,
    )

    lop_days = update_data.get(
        "lop_days",
        payroll.lop_days,
    )

    if lop_days > paid_days:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="LOP days cannot exceed paid days.",
        )

    # --------------------------------------------------------
    # Combine existing and updated monetary values
    # --------------------------------------------------------

    values = {
        "basic": update_data.get(
            "basic",
            payroll.basic,
        ),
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

    # Recalculate all totals instead of manually updating
    # gross earnings, deductions and net payable separately.
    totals = calculate_payroll_totals(
        **values
    )

    # --------------------------------------------------------
    # Save changes
    # --------------------------------------------------------

    try:

        for field in (
            "pay_date",
            "paid_days",
            "lop_days",
        ):

            if field in update_data:
                setattr(
                    payroll,
                    field,
                    update_data[field],
                )

        for field, value in totals.items():
            setattr(
                payroll,
                field,
                value,
            )

        await db.commit()
        await db.refresh(payroll)

        # Updated payroll means cached lists and history
        # must be refreshed on the next request.
        await delete_cache_pattern("payroll:*")

        return payroll

    except Exception:
        await db.rollback()
        raise

# ============================================================
# UPDATE PAYROLL STATUS
# ============================================================

async def update_payroll_status(
    db: AsyncSession,
    payroll_id: int,
    payroll_data: PayrollStatusUpdate,
    current_user,
) -> Payroll:
    """
    Approve or mark an existing payroll as paid.

    Allowed transitions:
        draft -> approved
        approved -> paid

    Finalized payroll records cannot move backwards.
    """

    # --------------------------------------------------------
    # 1. Authorization
    # --------------------------------------------------------

    if current_user.role not in {
        Role.ADMIN.value,
        Role.HR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update payroll status.",
        )

    # --------------------------------------------------------
    # 2. Retrieve payroll and verify employee access
    # --------------------------------------------------------

    payroll = await get_payroll(
        db,
        payroll_id,
        current_user,
    )

    # --------------------------------------------------------
    # 3. Validate status transition
    # --------------------------------------------------------

    allowed_transitions = {
        "draft": "approved",
        "approved": "paid",
    }

    expected_status = allowed_transitions.get(
        payroll.status
    )

    if expected_status is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Payroll with status '{payroll.status}' "
                "cannot be changed further."
            ),
        )

    if payroll_data.status != expected_status:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Invalid status transition. "
                f"Payroll with status '{payroll.status}' "
                f"can only be changed to '{expected_status}'."
            ),
        )

    # --------------------------------------------------------
    # 4. Update status
    # --------------------------------------------------------

    try:
        updated_payroll = await payroll_repo.update_payroll_status(
            db,
            payroll,
            payroll_data.status,
        )

        # Invalidate all cached payroll records and histories.
        await delete_cache_pattern("payroll:*")

        return updated_payroll

    except Exception:
        await db.rollback()
        raise