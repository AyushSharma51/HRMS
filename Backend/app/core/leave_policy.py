from datetime import date
from enum import Enum


class LeaveType(str, Enum):
    CASUAL = "casual"
    SICK = "sick"
    BEREAVEMENT = "bereavement"


# Yearly allowance for every employee, per leave type.
LEAVE_ALLOWANCE: dict[LeaveType, int] = {
    LeaveType.CASUAL: 12,
    LeaveType.SICK: 6,
    LeaveType.BEREAVEMENT: 5,
}

# Strict rule: one application can cover at most 3 days.
MAX_DAYS_PER_REQUEST = 3


def leave_year(d: date) -> int:
    """Return the leave year for a date. Leave year starts April 1.

    Jan–Mar belongs to the previous year's leave cycle.
    Apr–Dec belongs to the current year's leave cycle.

    Example:
        leave_year(date(2026, 1, 15))  -> 2025  (Apr 2025 – Mar 2026)
        leave_year(date(2026, 4, 1))   -> 2026  (Apr 2026 – Mar 2027)
        leave_year(date(2026, 12, 31)) -> 2026  (Apr 2026 – Mar 2027)
    """
    if d.month >= 4:
        return d.year
    return d.year - 1


def leave_year_start(year: int) -> date:
    """First day of a leave year (April 1)."""
    return date(year, 4, 1)


def leave_year_end(year: int) -> date:
    """Last day of a leave year (March 31)."""
    return date(year + 1, 3, 31)