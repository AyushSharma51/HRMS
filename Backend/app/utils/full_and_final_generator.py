from __future__ import annotations

from pathlib import Path

import fitz

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
TEMPLATE_PATH = TEMPLATES_DIR / "full-and-final.pdf"

FONT_SIZE = 10.0
FONT_REGULAR = "helv"   # Helvetica (close to Arial/Arimo used in template)
FONT_BOLD = "hebo"      # Helvetica Bold


def _insert_text(
    page: fitz.Page,
    *,
    x: float,
    baseline: float,
    value: str,
    fontsize: float = FONT_SIZE,
    bold: bool = False,
    max_width: float | None = None,
) -> None:
    if value is None or str(value).strip() == "":
        return

    value = str(value)
    fontname = FONT_BOLD if bold else FONT_REGULAR
    font = fitz.Font(fontname)

    while max_width and fontsize > 7.0 and font.text_length(value, fontsize=fontsize) > max_width:
        fontsize -= 0.25

    page.insert_text(
        (x, baseline),
        value,
        fontname=fontname,
        fontsize=fontsize,
        color=(0, 0, 0),
        overlay=True,
    )


def _redact_rect(page: fitz.Page, rect: fitz.Rect, padding: float = 0.8) -> None:
    area = fitz.Rect(rect.x0 - padding, rect.y0 - padding, rect.x1 + padding, rect.y1 + padding)
    page.add_redact_annot(area, fill=False)


def _collect_replacements(page: fitz.Page, replacements: list[dict]) -> None:
    for item in replacements:
        needle = item["needle"]
        value = item.get("value", "")
        if value is None or str(value).strip() == "":
            continue

        rects = page.search_for(needle)
        if not rects:
            continue

        # Optional position filters (useful when same token appears in different places).
        if item.get("y_min") is not None:
            rects = [r for r in rects if r.y0 >= item["y_min"]]
        if item.get("y_max") is not None:
            rects = [r for r in rects if r.y0 <= item["y_max"]]
        if item.get("x_min") is not None:
            rects = [r for r in rects if r.x0 >= item["x_min"]]
        if item.get("x_max") is not None:
            rects = [r for r in rects if r.x0 <= item["x_max"]]
        if not rects:
            continue

        if item.get("merge_rects", False) and rects:
            merged = fitz.Rect(rects[0])
            for r in rects[1:]:
                merged |= r
            rects = [merged]
        elif not item.get("all", True):
            rects = rects[:1]

        for idx, rect in enumerate(rects):
            if item.get("replace_rect", True):
                _redact_rect(page, rect)
            if item.get("insert_once", False) and idx > 0:
                continue

            # Use baseline close to original text baseline.
            baseline = rect.y0 + (rect.height * 0.78)
            item.setdefault("_hits", []).append(
                {
                    "x": item["insert_x"] if item.get("insert_x") is not None else rect.x0 + item.get("x_offset", 0.0),
                    "baseline": item["insert_baseline"] if item.get("insert_baseline") is not None else baseline,
                    "value": str(value),
                    "bold": item.get("bold", False),
                    "fontsize": item.get("fontsize", FONT_SIZE),
                    "max_width": item.get("max_width"),
                }
            )


def _apply_insertions(page: fitz.Page, replacements: list[dict]) -> None:
    for item in replacements:
        for hit in item.get("_hits", []):
            _insert_text(
                page,
                x=hit["x"],
                baseline=hit["baseline"],
                value=hit["value"],
                fontsize=hit["fontsize"],
                bold=hit["bold"],
                max_width=hit["max_width"],
            )


def generate_full_and_final_pdf(
    *,
    employee_name: str,
    employee_code: str,
    designation: str,
    department: str,
    company_name: str,
    ref_no: str,
    letter_date: str,
    last_working_day: str,
    amount_in_words: str,
    payment_mode: str,
    payment_timeline: str,
    net_amount: str,
) -> bytes:
    """Fill the Full and Final Settlement template with provided values."""
    if not TEMPLATE_PATH.is_file():
        raise FileNotFoundError(f"Document template not found: {TEMPLATE_PATH}")

    # Company names used in this template.
    company_name = "Sofsure"
    company_legal_name = "Sofsure Solutions Pvt. Ltd."

    net_amount_clean = str(net_amount).strip().replace("₹", "").strip()
    net_amount_display = f"Rs. {net_amount_clean}"

    last_working_day_display = str(last_working_day).strip()
    if last_working_day_display and not last_working_day_display.endswith("."):
        last_working_day_display = f"{last_working_day_display}."

    doc = fitz.open(TEMPLATE_PATH)
    try:
        page1 = doc[0]
        page1_replacements: list[dict] = [
            # Ref No and letter date
            {"needle": "Ref No-SSS/HR/297", "value": f"Ref No-{ref_no}", "bold": True, "fontsize": 10.0, "max_width": 220, "all": False},
            {"needle": "Date- 29.12.2026", "value": f"Date- {letter_date}", "bold": False, "fontsize": 10.0, "max_width": 180, "all": False},

            # Employee details (replace label line with label + value)
            {"needle": "Employee ID:", "value": f"Employee ID: {employee_code}", "bold": False, "fontsize": 10.0, "max_width": 300, "all": False},
            {"needle": "Designation:", "value": f"Designation: {designation}", "bold": False, "fontsize": 10.0, "max_width": 300, "all": False},
            {"needle": "Department:", "value": f"Department: {department}", "bold": False, "fontsize": 10.0, "max_width": 300, "all": False},

            # Name placeholders
            {"needle": "Dear Mr./Ms.", "value": f"Dear {employee_name}", "bold": False, "fontsize": 10.0, "max_width": 320, "all": False},
            {"needle": "Mr./Ms.", "value": employee_name, "bold": False, "fontsize": 10.0, "max_width": 260, "all": False, "y_max": 260},

            # Company name (replace full sentence to avoid spacing gaps)
            {"needle": "This is with reference to the conclusion of your employment with (Company Name). As per the company's",
             "value": f"This is with reference to the conclusion of your employment with {company_name}. As per the company's",
             "bold": False, "fontsize": 10.0, "max_width": 500, "all": False},

            # Last working day
            {"needle": "(Date).", "value": last_working_day_display, "bold": False, "fontsize": 10.0, "max_width": 160, "all": False},

            # Settlement details
            {"needle": "(Amount In Word)", "value": amount_in_words, "bold": False, "fontsize": 10.0, "max_width": 360, "all": False},
            {"needle": "NEFT / IMPS / RTGS", "value": payment_mode, "bold": False, "fontsize": 10.0, "max_width": 260, "all": False},
            {"needle": "Within working 45 Days", "value": payment_timeline, "bold": False, "fontsize": 10.0, "max_width": 260, "all": False},

            # Net amount (template splits ₹ and Amount into separate rects)
            {"needle": "₹Amount", "value": net_amount_display, "bold": False, "fontsize": 10.0, "max_width": 180, "all": True, "insert_once": True},
        ]

        _collect_replacements(page1, page1_replacements)

        page2 = doc[1] if doc.page_count > 1 else None
        page2_replacements: list[dict] = []
        if page2 is not None:
            page2_replacements = [
                {"needle": "We appreciate your association with (Company Name) and thank you for your contributions during your",
                 "value": f"We appreciate your association with {company_name} and thank you for your contributions during your",
                 "bold": False, "fontsize": 10.0, "max_width": 500, "all": False},
                {"needle": "For (Company Name)",
                 "value": f"For {company_legal_name}",
                 "bold": False, "fontsize": 10.0, "max_width": 320, "all": False},

                # Acknowledgement line (replace full line to keep spacing natural for any name length)
                {"needle": "I, Mr./Ms.(Name), acknowledge receipt of this Full and Final Settlement Letter and confirm receipt of",
                 "value": f"I, {employee_name}, acknowledge receipt of this Full and Final Settlement Letter and confirm receipt of",
                 "bold": False, "fontsize": 10.0, "max_width": 500, "all": False, "merge_rects": True},

                # Page 2 keeps the ₹ glyph; replace only the amount token.
                {"needle": "(amount)", "value": net_amount_clean, "bold": False, "fontsize": 10.0, "max_width": 160, "all": True},
                {"needle": "Employee Name:", "value": f"Employee Name: {employee_name}", "bold": False, "fontsize": 10.0, "max_width": 320, "all": False},
                {"needle": "Date:", "value": f"Date: {letter_date}", "bold": False, "fontsize": 10.0, "max_width": 220, "all": False},
            ]
            _collect_replacements(page2, page2_replacements)

        page1.apply_redactions(
            images=fitz.PDF_REDACT_IMAGE_NONE,
            graphics=fitz.PDF_REDACT_LINE_ART_NONE,
        )
        if page2 is not None:
            page2.apply_redactions(
                images=fitz.PDF_REDACT_IMAGE_NONE,
                graphics=fitz.PDF_REDACT_LINE_ART_NONE,
            )

        _apply_insertions(page1, page1_replacements)
        if page2 is not None:
            _apply_insertions(page2, page2_replacements)

        return doc.tobytes(garbage=4, deflate=True, clean=True)
    finally:
        doc.close()