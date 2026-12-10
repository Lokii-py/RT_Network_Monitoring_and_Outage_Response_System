from typing import Optional

import psycopg
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.database import db_connection


router = APIRouter(prefix="/technicians", tags=["Technicians"])


class AssignmentRequest(BaseModel):
    work_order_id: int
    technician_id: int


class TechnicianCreate(BaseModel):
    technician_id: int = Field(gt=0)
    first_name: str = Field(min_length=1, max_length=50)
    middle_name: Optional[str] = Field(default=None, max_length=50)
    last_name: str = Field(min_length=1, max_length=50)
    email: str = Field(min_length=1, max_length=100)


@router.post("")
def create_technician(technician: TechnicianCreate):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO technician (
                        technician_id,
                        first_name,
                        middle_name,
                        last_name,
                        email
                    )
                    VALUES (%s, %s, %s, %s, %s)
                """, (
                    technician.technician_id,
                    technician.first_name,
                    technician.middle_name,
                    technician.last_name,
                    technician.email
                ))

        return {"message": "Technician created successfully"}

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Technician ID already exists"
        )


@router.post("/assign")
def assign_technician(assignment: AssignmentRequest):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                # Lock the work order until the assignment transaction finishes.
                cur.execute("""
                    SELECT status
                    FROM work_order
                    WHERE work_order_id = %s
                    FOR UPDATE
                """, (assignment.work_order_id,))

                order = cur.fetchone()

                if order is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Work order not found"
                    )

                if order[0] not in ("OPEN", "IN PROGRESS"):
                    raise HTTPException(
                        status_code=409,
                        detail="Technicians can only be assigned to active work orders"
                    )

                cur.execute("""
                    INSERT INTO assigned_to (
                        work_order_id,
                        technician_id
                    )
                    VALUES (%s, %s)
                """, (
                    assignment.work_order_id,
                    assignment.technician_id
                ))

        return {"message": "Technician assigned successfully"}

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Technician is already assigned"
        )

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=404,
            detail="Technician or work order does not exist"
        )


@router.get("/work-orders/{work_order_id}")
def get_assignments(work_order_id: int):
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT work_order_id, status, completed_at
                FROM work_order
                WHERE work_order_id = %s
            """, (work_order_id,))

            order = cur.fetchone()

            if order is None:
                raise HTTPException(
                    status_code=404,
                    detail="Work order not found"
                )

            cur.execute("""
                SELECT t.technician_id, t.first_name, t.last_name, t.email
                FROM technician t
                JOIN assigned_to a
                    ON t.technician_id = a.technician_id
                WHERE a.work_order_id = %s
                ORDER BY t.technician_id
            """, (work_order_id,))

            rows = cur.fetchall()

    technicians = []

    for row in rows:
        technicians.append({
            "technician_id": row[0],
            "first_name": row[1],
            "last_name": row[2],
            "email": row[3]
        })

    return {
        "work_order_id": order[0],
        "status": order[1],
        "completed_at": order[2],
        "technicians": technicians
    }
