from __future__ import annotations

from pathlib import Path

import fitz

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"
TEMPLATE_PATH = TEMPLATES_DIR / "assets-submit-letter.pdf"

FONT_SIZE = 10.0
FONT_REGULAR = "helv"
FONT_BOLD = "hebo"

# Layout
LEFT_X = 63.71
TABLE_X0 = 60.0
TABLE_X1 = 540.0
COL_SR = 67.0
COL_ITEM = 114.0
COL_QTY = 238.0
COL_COND = 300.0
COL_REMARKS = 429.0

MAX_ITEMS_PAGE_1 = 10
BOTTOM_ON_SAME_PAGE_MAX = 5


def _font(bold: bool = False) -> fitz.Font:
    return fitz.Font(FONT_BOLD if bold else FONT_REGULAR)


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
    font = _font(bold)
    while max_width and fontsize > 7.0 and font.text_length(value, fontsize=fontsize) > max_width:
        fontsize -= 0.25
    page.insert_text((x, baseline), value, fontname=fontname, fontsize=fontsize, color=(0, 0, 0), overlay=True)


def _redact_rect(page: fitz.Page, rect: fitz.Rect, padding: float = 0.8) -> None:
    page.add_redact_annot(
        fitz.Rect(rect.x0 - padding, rect.y0 - padding, rect.x1 + padding, rect.y1 + padding),
        fill=False,
    )


def _collect_replacements(page: fitz.Page, replacements: list[dict]) -> None:
    for item in replacements:
        value = item.get("value", "")
        if value is None or str(value).strip() == "":
            continue
        rects = page.search_for(item["needle"])
        if not rects:
            continue
        if item.get("y_min") is not None:
            rects = [r for r in rects if r.y0 >= item["y_min"]]
        if item.get("y_max") is not None:
            rects = [r for r in rects if r.y0 <= item["y_max"]]
        if not rects:
            continue
        if item.get("merge_rects", False):
            merged = fitz.Rect(rects[0])
            for r in rects[1:]:
                merged |= r
            rects = [merged]
        elif not item.get("all", True):
            rects = rects[:1]
        for idx, rect in enumerate(rects):
            _redact_rect(page, rect)
            if item.get("insert_once", False) and idx > 0:
                continue
            baseline = rect.y0 + (rect.height * 0.78)
            item.setdefault("_hits", []).append(
                {
                    "x": item.get("insert_x", rect.x0 + item.get("x_offset", 0.0)),
                    "baseline": item.get("insert_baseline", baseline),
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


def _draw_table(
    page: fitz.Page,
    *,
    start_y: float,
    items: list[dict],
    start_index: int = 0,
) -> float:
    header_h = 24.0
    row_h = 28.0
    rows = max(len(items), 1)

    # Header box
    page.draw_rect(fitz.Rect(TABLE_X0, start_y, TABLE_X1, start_y + header_h), color=(0, 0, 0), width=0.8)
    col_lines = [105.0, 230.0, 292.0, 420.0]
    for x in col_lines:
        page.draw_line((x, start_y), (x, start_y + header_h + rows * row_h), color=(0, 0, 0), width=0.6)

    header_baseline = start_y + 16
    _insert_text(page, x=COL_SR, baseline=header_baseline, value="Sr.No.", bold=True, fontsize=10)
    _insert_text(page, x=COL_ITEM, baseline=header_baseline, value="Item Description", bold=True, fontsize=10)
    _insert_text(page, x=COL_QTY, baseline=header_baseline, value="Quantity", bold=True, fontsize=10)
    _insert_text(page, x=COL_COND, baseline=header_baseline, value="Condition at Return", bold=True, fontsize=10)
    _insert_text(page, x=COL_REMARKS, baseline=header_baseline, value="Remarks (if any)", bold=True, fontsize=10)

    for i, item in enumerate(items):
        y0 = start_y + header_h + (i * row_h)
        y1 = y0 + row_h
        page.draw_rect(fitz.Rect(TABLE_X0, y0, TABLE_X1, y1), color=(0, 0, 0), width=0.6)
        baseline = y0 + 18
        _insert_text(page, x=COL_SR, baseline=baseline, value=str(start_index + i + 1), bold=True, fontsize=10)
        _insert_text(page, x=COL_ITEM, baseline=baseline, value=item.get("item_description", ""), bold=False, fontsize=10, max_width=110)
        _insert_text(page, x=COL_QTY, baseline=baseline, value=item.get("quantity", ""), bold=False, fontsize=10, max_width=45)
        _insert_text(page, x=COL_COND, baseline=baseline, value=item.get("condition_at_return", ""), bold=False, fontsize=10, max_width=110)
        _insert_text(page, x=COL_REMARKS, baseline=baseline, value=item.get("remarks", "") or "", bold=False, fontsize=10, max_width=110)

    if not items:
        y0 = start_y + header_h
        y1 = y0 + row_h
        page.draw_rect(fitz.Rect(TABLE_X0, y0, TABLE_X1, y1), color=(0, 0, 0), width=0.6)

    return start_y + header_h + (rows * row_h)


def _build_top_replacements(
    *,
    employee_name: str,
    employee_code: str,
    designation: str,
    department: str,
    company_name: str,
    letter_date: str,
    last_working_day_display: str,
) -> list[dict]:
    return [
        {"needle": "Date: ", "value": f"Date: {letter_date}", "bold": True, "fontsize": 10.0, "max_width": 220, "all": False, "y_max": 215},
        {"needle": "Employee Name:", "value": f"Employee Name: {employee_name}", "bold": True, "fontsize": 10.0, "max_width": 320, "all": False, "y_max": 225},
        {"needle": "Employee ID:", "value": f"Employee ID: {employee_code}", "bold": True, "fontsize": 10.0, "max_width": 320, "all": False, "y_max": 240},
        {"needle": "Designation:", "value": f"Designation: {designation}", "bold": True, "fontsize": 10.0, "max_width": 320, "all": False, "y_max": 255},
        {"needle": "Department:", "value": f"Department: {department}", "bold": True, "fontsize": 10.0, "max_width": 320, "all": False, "y_max": 270},
        {"needle": "Company Name: ", "value": f"Company Name: {company_name}", "bold": True, "fontsize": 10.0, "max_width": 320, "all": False, "y_max": 285},
        {"needle": "This is to formally acknowledge that I, (Name), have returned the following office accessories",
         "value": f"This is to formally acknowledge that I, {employee_name}, have returned the following office accessories",
         "bold": False, "fontsize": 10.0, "max_width": 500, "all": False, "merge_rects": True},
        # Replace the full sentence line to avoid leftover "These items..." spacing gap.
        {"needle": "issued to me during my employment at (Company Name). These items were returned on my final",
         "value": f"issued to me during my employment at {company_name}. These items were returned on my final",
         "bold": False, "fontsize": 10.0, "max_width": 500, "all": False, "merge_rects": True},
        {"needle": "working day, (Date).",
         "value": f"working day, {last_working_day_display}",
         "bold": False, "fontsize": 10.0, "max_width": 220, "all": False},
    ]


def _draw_bottom_section(
    page: fitz.Page,
    *,
    start_y: float,
    employee_name: str,
    letter_date: str,
    received_by_name: str,
    received_by_date: str,
    employee_signature_date: str,
) -> None:
    y = start_y
    _insert_text(page, x=LEFT_X, baseline=y, value="I confirm that all the items listed above have been returned in the stated condition and that I have no", fontsize=10, bold=False)
    y += 14
    _insert_text(page, x=LEFT_X, baseline=y, value="office property in my possession.", fontsize=10, bold=False)

    y += 34
    _insert_text(page, x=LEFT_X, baseline=y, value="Employee Signature: ________________________", fontsize=10, bold=False)
    y += 24
    _insert_text(page, x=LEFT_X, baseline=y, value=f"Employee Name: {employee_name}", fontsize=10, bold=False, max_width=320)
    y += 18
    sig_date = (employee_signature_date or letter_date or "").strip()
    _insert_text(page, x=LEFT_X, baseline=y, value=f"Date: {sig_date}", fontsize=10, bold=False, max_width=220)

    y += 36
    _insert_text(page, x=LEFT_X, baseline=y, value="Received by (HR/Admin): _____________________", fontsize=10, bold=False)
    y += 20
    _insert_text(page, x=LEFT_X, baseline=y, value=f"Name: {(received_by_name or '').strip()}", fontsize=10, bold=False, max_width=320)
    y += 18
    _insert_text(page, x=LEFT_X, baseline=y, value=f"Date: {(received_by_date or '').strip()}", fontsize=10, bold=False, max_width=220)


def generate_assets_submit_letter_pdf(
    *,
    employee_name: str,
    employee_code: str,
    designation: str,
    department: str,
    letter_date: str,
    last_working_day: str,
    items: list[dict],
    received_by_name: str = "",
    received_by_date: str = "",
    employee_signature_date: str = "",
) -> bytes:
    if not TEMPLATE_PATH.is_file():
        raise FileNotFoundError(f"Document template not found: {TEMPLATE_PATH}")

    company_name = "Sofsure"
    last_working_day_display = str(last_working_day).strip()
    if last_working_day_display and not last_working_day_display.endswith("."):
        last_working_day_display = f"{last_working_day_display}."

    total = len(items)
    first_page_items = items[:MAX_ITEMS_PAGE_1]
    remaining_items = items[MAX_ITEMS_PAGE_1:]

    bottom_on_page1 = total <= BOTTOM_ON_SAME_PAGE_MAX
    needs_second_page = (not bottom_on_page1) or bool(remaining_items)

    doc = fitz.open(TEMPLATE_PATH)
    try:
        if needs_second_page:
            src = fitz.open(TEMPLATE_PATH)
            doc.insert_pdf(src, from_page=0, to_page=0)
            src.close()

        # ----- Page 1 -----
        page1 = doc[0]
        page1_replacements = _build_top_replacements(
            employee_name=employee_name,
            employee_code=employee_code,
            designation=designation,
            department=department,
            company_name=company_name,
            letter_date=letter_date,
            last_working_day_display=last_working_day_display,
        )
        _collect_replacements(page1, page1_replacements)

        # Clear table+bottom area on page 1.
        page1.add_redact_annot(fitz.Rect(45.0, 340.0, 560.0, 700.0), fill=False)
        page1.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)
        _apply_insertions(page1, page1_replacements)

        table_end_y = _draw_table(page1, start_y=352.0, items=first_page_items, start_index=0)

        if bottom_on_page1:
            _draw_bottom_section(
                page1,
                start_y=table_end_y + 28.0,
                employee_name=employee_name,
                letter_date=letter_date,
                received_by_name=received_by_name,
                received_by_date=received_by_date,
                employee_signature_date=employee_signature_date,
            )

        # ----- Page 2 (only when needed) -----
        if needs_second_page:
            page2 = doc[1]

            # Keep title/footer/branding, remove top info/body and old table/bottom content.
            page2.add_redact_annot(fitz.Rect(45.0, 170.0, 560.0, 700.0), fill=False)
            page2.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)

            # If there are remaining rows (>10), continue table on page 2.
            next_y = 200.0
            if remaining_items:
                next_y = _draw_table(page2, start_y=200.0, items=remaining_items, start_index=len(first_page_items)) + 28.0
            else:
                # 6-10 items: table is fully on page 1, only bottom content goes to page 2.
                next_y = 210.0

            _draw_bottom_section(
                page2,
                start_y=next_y,
                employee_name=employee_name,
                letter_date=letter_date,
                received_by_name=received_by_name,
                received_by_date=received_by_date,
                employee_signature_date=employee_signature_date,
            )

        return doc.tobytes(garbage=4, deflate=True, clean=True)
    finally:
        doc.close()