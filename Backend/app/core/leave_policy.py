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