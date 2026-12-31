from __future__ import annotations

from calendar import month_name
from decimal import Decimal, InvalidOperation
from pathlib import Path

import fitz


TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
TEMPLATE_PATH = TEMPLATES_DIR / "payslip_template.pdf"
INTER_BOLD_PATH = TEMPLATES_DIR / "Inter-Bold.otf"
INTER_REGULAR_PATH = TEMPLATES_DIR / "Inter-Regular.otf"


# Fields that are not 9 pt in the template.
FONT_SIZES = {
    "month_year": 13.0,
    "total_net_payable": 19.0,
    "amount_in_words": 11.0,
    "gross_earnings": 10.0,
    "total_deductions": 10.0,
}


# Sample values with no database column: erased and left empty.
BLANK_RECTS = [
    (164.5, 189.0, 252.0, 202.0),  # Department
    (441.5, 144.5, 549.0, 157.5),  # PF Number
    (441.5, 167.0, 503.0, 180.0),  # ESI Number
    (441.5, 188.5, 513.0, 201.5),  # UAN Number
]


# Add a field name here to print it in regular weight instead of bold.
REGULAR_KEYS = set()


# Each entry is (sample-text bounding box, insertion x, baseline y, alignment).
# Coordinates are taken from the supplied SofSure A4 PDF (595.28 x 841.89 pt).
FIELDS = {
    "month_year": ((467.0, 66.5, 544.0, 82.0), 543.0, 77.2, "right"),

    "employee_code": ((164.5, 123.0, 210.5, 137.5), 165.6, 133.0, "left"),
    "employee_name": ((164.5, 144.5, 242.5, 159.0), 165.6, 154.4, "left"),
    "designation": ((164.5, 167.0, 270.0, 181.5), 165.6, 176.9, "left"),

    # Department is intentionally left blank.
    "joining_date": ((164.5, 211.0, 223.0, 226.0), 165.6, 221.3, "left"),
    "bank_name": ((164.5, 231.5, 215.0, 247.0), 165.6, 242.0, "left"),
    "account_number": ((164.5, 251.5, 257.0, 267.5), 165.6, 263.0, "left"),

    "pan_number": ((441.5, 122.5, 505.5, 137.5), 442.7, 133.0, "left"),

    # PF Number, ESI Number and UAN Number are intentionally left blank.
    "paid_days": ((441.5, 210.5, 456.5, 225.5), 442.7, 221.0, "left"),
    "lop_days": ((441.5, 231.5, 450.5, 246.0), 442.7, 241.8, "left"),

    "basic": ((205.5, 304.5, 268.5, 318.0), 267.4, 314.5, "right"),
    "hra": ((205.5, 326.0, 263.0, 339.5), 261.9, 336.2, "right"),
    "special_allowance": ((205.5, 348.0, 265.0, 361.5), 263.7, 358.3, "right"),
    "reimbursements": ((205.5, 369.8, 268.5, 383.5), 267.4, 380.1, "right"),
    "gross_earnings": ((199.0, 394.5, 272.0, 410.5), 271.1, 406.8, "right"),

    "provident_fund": ((473.0, 304.0, 536.0, 317.5), 535.2, 313.8, "right"),
    "professional_tax": ((473.0, 325.8, 536.0, 339.5), 535.2, 335.6, "right"),
    "employee_esi": ((473.0, 347.5, 536.0, 361.2), 535.2, 357.4, "right"),
    "income_tax": ((473.0, 369.2, 536.0, 383.0), 535.2, 379.1, "right"),
    "other_deductions": ((473.0, 391.0, 536.0, 404.8), 535.2, 400.9, "right"),
    "total_deductions": ((463.0, 413.5, 536.0, 429.5), 535.2, 425.0, "right"),

    "total_net_payable": ((408.0, 469.5, 532.0, 494.5), 530.9, 487.0, "right"),
    "amount_in_words": ((54.5, 540.5, 256.0, 556.5), 55.8, 552.0, "left"),

    "employer_pf": ((91.0, 618.5, 150.0, 633.0), 148.3, 629.0, "right"),
    "employer_esi": ((266.0, 618.5, 317.0, 633.0), 315.6, 629.0, "right"),
    "employer_total": ((445.0, 618.5, 503.0, 633.0), 501.7, 629.0, "right"),
}


def _to_decimal(value) -> Decimal:
    """Convert a numeric value safely to Decimal."""

    try:
        return Decimal(str(value if value is not None else 0))
    except (InvalidOperation, TypeError, ValueError):
        return Decimal("0")


def _format_money(value) -> str:
    """Format money using Indian digit grouping."""

    amount = _to_decimal(value).quantize(Decimal("0.01"))

    whole, decimals = f"{abs(amount):.2f}".split(".")

    if len(whole) > 3:
        last_three = whole[-3:]
        remaining = whole[:-3]
        pairs = []

        while remaining:
            pairs.insert(0, remaining[-2:])
            remaining = remaining[:-2]

        whole = ",".join(pairs + [last_three])

    sign = "-" if amount < 0 else ""

    return f"{sign}Rs.{whole}.{decimals}"


def _format_days(value) -> str:
    """
    Format attendance and LOP days without losing fractional values.
    Examples:
        2       -> 2
        2.00    -> 2
        1.50    -> 1.5
        0.50    -> 0.5
    """

    days = _to_decimal(value).quantize(Decimal("0.01"))

    return format(days.normalize(), "f")


def _mask_account(value: str | None) -> str:
    """Mask bank account number, retaining its last four digits."""

    if not value:
        return ""

    value = str(value).strip()

    return ("X" * max(0, len(value) - 4)) + value[-4:]


def _insert_inter_bold(
    page: fitz.Page,
    key: str,
    value: str,
) -> None:
    """Insert a formatted field using the configured Inter font."""

    if value is None or str(value).strip() == "":
        return

    _, x, baseline, alignment = FIELDS[key]

    value = str(value)
    regular = key in REGULAR_KEYS

    font_path = str(
        INTER_REGULAR_PATH if regular else INTER_BOLD_PATH
    )

    font = fitz.Font(fontfile=font_path)
    fontsize = FONT_SIZES.get(key, 9.0)

    # Keep the requested font size unless a long value exceeds its column.
    if alignment == "right":
        max_width = 130
    else:
        max_width = 500 if key == "amount_in_words" else 110

    while (
        fontsize > 7.0
        and font.text_length(value, fontsize=fontsize) > max_width
    ):
        fontsize -= 0.25

    text_width = font.text_length(value, fontsize=fontsize)

    insert_x = (
        x - text_width
        if alignment == "right"
        else x
    )

    page.insert_text(
        (insert_x, baseline),
        value,
        fontname="InterRegular" if regular else "InterBold",
        fontfile=font_path,
        fontsize=fontsize,
        color=(0, 0, 0),
        overlay=True,
    )


def generate_payslip_pdf(
    payroll,
    joining_date=None,
    is_draft_preview: bool = False,
) -> bytes:
    """
    Fill the supplied SofSure PDF template with one Payroll record.

    This function only formats and renders payroll data.
    All salary, attendance, deduction and LOP calculations
    must already have been performed by the backend.

    Draft previews are clearly marked as unofficial documents.
    """

    # Validate required template and font files.
    required_files = [
        TEMPLATE_PATH,
        INTER_BOLD_PATH,
        INTER_REGULAR_PATH,
    ]

    for file_path in required_files:
        if not file_path.is_file():
            raise FileNotFoundError(
                f"Required payslip file not found: {file_path}"
            )

    doc = fitz.open(TEMPLATE_PATH)

    try:
        page = doc[0]

        # Remove only the sample values.
        # fill=False avoids painting white boxes over the template.
        # LINE_ART_NONE preserves the existing table lines.
        for rect in (
            [field[0] for field in FIELDS.values()]
            + BLANK_RECTS
        ):
            page.add_redact_annot(
                fitz.Rect(*rect),
                fill=False,
            )

        page.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_NONE,
            graphics=fitz.PDF_REDACT_LINE_ART_NONE,
        )

        values = {
            "month_year": (
                f"{month_name[int(payroll.month)]} {payroll.year}"
            ),

            "employee_code": payroll.employee_code or "",
            "employee_name": payroll.employee_name or "",
            "designation": payroll.designation or "",

            "joining_date": (
                joining_date.strftime("%Y-%m-%d")
                if joining_date
                else ""
            ),

            "bank_name": payroll.bank_name or "",
            "account_number": _mask_account(
                payroll.account_number
            ),
            "pan_number": payroll.pan_number or "",

            "paid_days": _format_days(payroll.paid_days),
            "lop_days": _format_days(payroll.lop_days),

            "basic": _format_money(payroll.basic),
            "hra": _format_money(payroll.house_rent_allowance),
            "special_allowance": _format_money(
                payroll.special_allowance
            ),
            "reimbursements": _format_money(
                payroll.reimbursements
            ),
            "gross_earnings": _format_money(
                payroll.gross_earnings
            ),

            "provident_fund": _format_money(
                payroll.provident_fund
            ),
            "professional_tax": _format_money(
                payroll.professional_tax
            ),
            "employee_esi": _format_money(
                payroll.employee_esi
            ),
            "income_tax": _format_money(
                payroll.income_tax
            ),
            "other_deductions": _format_money(
                payroll.other_deductions
            ),
            "total_deductions": _format_money(
                payroll.total_deductions
            ),

            "total_net_payable": _format_money(
                payroll.total_net_payable
            ),

            "amount_in_words": payroll.amount_in_words or "",

            "employer_pf": _format_money(
                payroll.employer_pf
            ),
            "employer_esi": _format_money(
                payroll.employer_esi
            ),

            "employer_total": _format_money(
                _to_decimal(payroll.employer_pf)
                + _to_decimal(payroll.employer_esi)
            ),
        }

        # Insert all values into their predefined positions.
        for key, value in values.items():
            _insert_inter_bold(
                page,
                key,
                value,
            )

        # Add a visible warning to draft preview PDFs only.
        # Official approved/paid payslips remain unchanged.
        if is_draft_preview:
            page.insert_textbox(
                fitz.Rect(40, 805, 555, 835),
                "DRAFT PREVIEW - NOT AN OFFICIAL PAYSLIP",
                fontname="helv",
                fontsize=12,
                color=(0.8, 0.1, 0.1),
                align=1,
                overlay=True,
            )

        return doc.tobytes(
            garbage=4,
            deflate=True,
            clean=True,
        )

    finally:
        doc.close()
