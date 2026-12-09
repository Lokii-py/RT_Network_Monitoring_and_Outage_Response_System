
import psycopg

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend.database import db_connection

router = APIRouter(prefix="/technicians", tags=["Technicians"])


class TechnicianAssignment(BaseModel):
    work_order_id: int
    technician_id: int


@router.get("/work-orders/{work_order_id}")
def get_assigned_technicians(work_order_id: int):
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT status, completed_at FROM work_order WHERE work_order_id = %s",
                (work_order_id,)
            )

            work_order = cur.fetchone()

            if work_order is None:
                raise HTTPException(
                    status_code=404,
                    detail="Work order not found"
                )

            cur.execute(
                """
                SELECT t.technician_id, t.first_name, t.last_name, t.email
                FROM technician t
                JOIN assigned_to a ON t.technician_id = a.technician_id
                WHERE a.work_order_id = %s
                ORDER BY t.technician_id
                """,
                (work_order_id,)
            )

            rows = cur.fetchall()

    return {
        "work_order_id": work_order_id,
        "status": work_order[0],
        "completed_at": work_order[1],
        "technicians": [
            {
                "technician_id": row[0],
                "first_name": row[1],
                "last_name": row[2],
                "email": row[3]
            }
            for row in rows
        ]
    }


@router.post("/assign")
def assign_technician(assignment: TechnicianAssignment):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO assigned_to (work_order_id, technician_id)
                    VALUES (%s, %s)
                    """,
                    (assignment.work_order_id, assignment.technician_id)
                )

        return {"message": "Technician assigned successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="Work order or technician does not exist"
        )

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Technician is already assigned to this work order"
        )
