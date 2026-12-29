
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.employee import Employee

router = APIRouter(
    prefix="/organization",
    tags=["Organization"],
)


@router.get("/tree")
async def get_organization_tree(
    company_id: int = Query(..., gt=0),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:

    # Fetch all active, non-deleted employees belonging to the company.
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
        .order_by(Employee.first_name, Employee.last_name)
    )

    result = await db.execute(statement)
    employees = result.scalars().all()

    if not employees:
        raise HTTPException(
            status_code=404,
            detail="No active employees found for this company.",
        )

    # Create a lookup dictionary for all employees.
    employee_map: dict[int, dict[str, Any]] = {}

    for employee in employees:
        employee_map[employee.id] = {
            "id": employee.id,
            "employee_code": employee.employee_code,
            "first_name": employee.first_name,
            "last_name": employee.last_name,
            "full_name": f"{employee.first_name} {employee.last_name}".strip(),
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

    # Build the organisation hierarchy.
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
            # Manager is missing, deleted, or belongs to another company.
            # Keep the employee visible instead of silently dropping them.
            roots.append(employee_data)

    return {
        "company_id": company_id,
        "total_employees": len(employees),
        "organization": roots,
    }
