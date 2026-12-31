from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.access_control import check_employee_access, get_user_company_id
from app.core.permissions import Role, require_roles
from app.database import get_db
from app.models.company import Company
from app.models.designation import Designation
from app.models.employee import Employee
from app.models.user import User
from app.schemas.employee_document import AssetsSubmitLetterPayload, FullAndFinalPayload
from app.utils.assets_submit_letter_generator import generate_assets_submit_letter_pdf
from app.utils.full_and_final_generator import generate_full_and_final_pdf

router = APIRouter(
    prefix="/employee-documents",
    tags=["Employee Documents"],
)

# Registry: add new document types here (template + payload schema + generator).
DOCUMENT_REGISTRY: dict[str, dict[str, Any]] = {
    "full-and-final": {
        "label": "Full and Final Settlement",
        "template": "full-and-final.pdf",
        "payload_model": FullAndFinalPayload,
    },
    "assets-submit-letter": {
        "label": "Assets Submit Letter",
        "template": "assets-submit-letter.pdf",
        "payload_model": AssetsSubmitLetterPayload,
    },
}


def _get_document_config(document_type: str) -> tuple[str, dict[str, Any]]:
    raw = (document_type or "").strip()
    normalized = raw.lower().replace("_", "-").replace(" ", "-")
    while "--" in normalized:
        normalized = normalized.replace("--", "-")

    if normalized in DOCUMENT_REGISTRY:
        return normalized, DOCUMENT_REGISTRY[normalized]

    # Accept label input (e.g. "Full and Final Settlement")
    raw_lower = raw.lower()
    for key, value in DOCUMENT_REGISTRY.items():
        if raw_lower == value["label"].strip().lower():
            return key, value

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Unsupported document type: {document_type}",
    )


def _safe_filename_part(value: str) -> str:
    cleaned = "".join(ch if ch.isalnum() or ch in ("-", "_") else "-" for ch in (value or "").strip())
    cleaned = cleaned.strip("-")
    return cleaned or "document"


@router.get("/types")
async def list_document_types(
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    return [
        {"type": key, "label": value["label"]}
        for key, value in DOCUMENT_REGISTRY.items()
    ]


@router.get("/employees")
async def list_document_employees(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    stmt = (
        select(Employee)
        .options(selectinload(Employee.company), selectinload(Employee.designation))
        .where(Employee.is_deleted.is_(False))
        .order_by(Employee.first_name.asc(), Employee.last_name.asc())
    )

    # HR is limited to their own company.
    if current_user.role == Role.HR.value:
        own_company_id = await get_user_company_id(db, current_user)
        if own_company_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not associated with a company.",
            )
        stmt = stmt.where(Employee.company_id == own_company_id)

    result = await db.execute(stmt)
    employees = result.scalars().all()

    return [
        {
            "id": emp.id,
            "employee_code": emp.employee_code,
            "name": f"{emp.first_name} {emp.last_name}".strip(),
            "email": emp.email,
            "designation": emp.designation.title if emp.designation else None,
            "company_name": emp.company.name if emp.company else None,
            "joining_date": emp.joining_date.isoformat() if emp.joining_date else None,
            "employment_status": emp.employment_status,
        }
        for emp in employees
    ]


@router.post("/{employee_id}/{document_type}")
async def generate_employee_document(
    employee_id: int,
    document_type: str,
    body: dict[str, Any] = Body(
        ...,
        example={
            "employee_name": "",
            "employee_code": "",
            "designation": "",
            "department": "Engineering",
            "company_name": "",
            "ref_no": "SSS/HR/297",
            "letter_date": "30-12-2026",
            "last_working_day": "15-12-2026",
            "amount_in_words": "Two Lakh Twelve Thousand Rupees Only",
            "net_amount": "2,12,000",
            "payment_mode": "NEFT / IMPS / RTGS",
            "payment_timeline": "Within working 45 Days",
        },
    ),
    download: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(Role.ADMIN, Role.HR)),
):
    document_type, config = _get_document_config(document_type)

    # Validate payload for the selected document type.
    try:
        payload = config["payload_model"].model_validate(body)
    except Exception as exc:
        if hasattr(exc, "errors"):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=exc.errors())
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid document payload.")

    # Enforce HR company scope / employee existence.
    employee = await check_employee_access(db, current_user, employee_id)

    company = None
    designation_title = None

    if employee.company_id:
        company = (
            await db.execute(select(Company).where(Company.id == employee.company_id))
        ).scalar_one_or_none()

    if employee.designation_id:
        designation = (
            await db.execute(select(Designation).where(Designation.id == employee.designation_id))
        ).scalar_one_or_none()
        designation_title = designation.title if designation else None

    # Auto-fill from DB; admin-provided values override when present.
    employee_name = (payload.employee_name or "").strip() or f"{employee.first_name} {employee.last_name}".strip()
    employee_code = (payload.employee_code or "").strip() or (employee.employee_code or "")
    designation_value = (payload.designation or "").strip() or (designation_title or "")
    department = (payload.department or "").strip()
    company_name = (getattr(payload, "company_name", None) or "").strip() or (company.name if company else "")

    if not department:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Department is required for this document.",
        )

    try:
        if document_type == "full-and-final":
            pdf_bytes = generate_full_and_final_pdf(
                employee_name=employee_name,
                employee_code=employee_code,
                designation=designation_value,
                department=department,
                company_name=company_name,
                ref_no=payload.ref_no.strip(),
                letter_date=payload.letter_date.strip(),
                last_working_day=payload.last_working_day.strip(),
                amount_in_words=payload.amount_in_words.strip(),
                payment_mode=payload.payment_mode.strip(),
                payment_timeline=payload.payment_timeline.strip(),
                net_amount=payload.net_amount.strip(),
            )
        elif document_type == "assets-submit-letter":
            pdf_bytes = generate_assets_submit_letter_pdf(
                employee_name=employee_name,
                employee_code=employee_code,
                designation=designation_value,
                department=department,
                letter_date=payload.letter_date.strip(),
                last_working_day=payload.last_working_day.strip(),
                items=[item.model_dump() for item in payload.items],
                received_by_name=(payload.received_by_name or "").strip(),
                received_by_date=(payload.received_by_date or "").strip(),
                employee_signature_date=(payload.employee_signature_date or "").strip(),
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Unsupported document type: {document_type}",
            )
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document template is not configured on the server.",
        )

    filename = f"{document_type}-{_safe_filename_part(employee_code or str(employee_id))}.pdf"
    disposition = "attachment" if download else "inline"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'{disposition}; filename="{filename}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )