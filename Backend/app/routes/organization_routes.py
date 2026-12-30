
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.core.permissions import Role, require_roles
from app.core.access_control import check_company_access
from app.models.employee import Employee
from app.models.user import User


router = APIRouter(
    prefix="/organization",
    tags=["Organization"],
)


@router.get("/tree")
async def get_organization_tree(
    company_id: int | None = Query(default=None, gt=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(
        require_roles(Role.ADMIN, Role.HR, Role.EMPLOYEE)
    ),
) -> dict[str, Any]:

    # HR and Employees automatically use their own company.
    if current_user.role in (
        Role.HR.value,
        Role.EMPLOYEE.value,
    ):
        if not current_user.employee_id:
            raise HTTPException(
                status_code=403,
                detail="Your employee record is unavailable.",
            )

        employee_result = await db.execute(
            select(Employee).where(
                Employee.id == current_user.employee_id,
                Employee.is_deleted.is_(False),
            )
        )

        current_employee = employee_result.scalar_one_or_none()

        if current_employee is None:
            raise HTTPException(
                status_code=403,
                detail="Your employee record is unavailable.",
            )

        company_id = current_employee.company_id

    # Admin must provide a company ID.
    elif company_id is None:
        raise HTTPException(
            status_code=400,
            detail="Please select a company.",
        )

    # Verify access to the requested company.
    await check_company_access(
        db,
        current_user,
        company_id,
    )

    # Fetch active employees from the selected company.
    statement = (
        select(Employee)
        .where(
            Employee.company_id == company_id,
            Employee.is_deleted.is_(False),
            Employee.employment_status == "Active",
        )
        .options(
            selectinload(Employee.designation),
        )
        .order_by(
            Employee.first_name,
            Employee.last_name,
        )
    )

    result = await db.execute(statement)
    employees = result.scalars().all()

    if not employees:
        raise HTTPException(
            status_code=404,
            detail="No active employees found for this company.",
        )

    # Create employee lookup.
    employee_map: dict[int, dict[str, Any]] = {}

    for employee in employees:
        employee_map[employee.id] = {
            "id": employee.id,
            "employee_code": employee.employee_code,
            "first_name": employee.first_name,
            "last_name": employee.last_name,
            "full_name": (
                f"{employee.first_name} {employee.last_name}"
            ).strip(),
            "email": employee.email,
            "profile_photo_path": employee.profile_photo_path,
            "designation": (
                employee.designation.title
                if employee.designation
                else None
            ),
            "designation_id": employee.designation_id,
            "reporting_manager_id": employee.reporting_manager_id,
            "team_members": [],
        }

    # Build hierarchy.
    roots = []

    for employee in employees:
        employee_data = employee_map[employee.id]
        manager_id = employee.reporting_manager_id

        if manager_id is None:
            roots.append(employee_data)

        elif manager_id in employee_map:
            employee_map[manager_id]["team_members"].append(
                employee_data
            )

        else:
            # Keep employees visible if their manager is unavailable.
            roots.append(employee_data)

    return {
        "company_id": company_id,
        "total_employees": len(employees),
        "organization": roots,
    }
