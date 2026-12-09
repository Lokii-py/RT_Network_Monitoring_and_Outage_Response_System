
import psycopg

from datetime import datetime
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

from backend.database import db_connection

router = APIRouter(prefix="/work-orders", tags=["Work Orders"])


class WorkOrderCreate(BaseModel):
    work_order_id: int
    incident_id: int
    created_at: datetime
    priority: int
    status: str
    description: str
    completed_at: Optional[datetime] = None


class WorkOrderUpdate(BaseModel):
    priority: int
    status: str
    description: str
    completed_at: Optional[datetime] = None


@router.get("")
def get_work_orders():
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT work_order_id, incident_id, created_at,
                       priority, status, description, completed_at
                FROM work_order
                ORDER BY created_at DESC
            """)

            rows = cur.fetchall()

    return [
        {
            "work_order_id": row[0],
            "incident_id": row[1],
            "created_at": row[2],
            "priority": row[3],
            "status": row[4],
            "description": row[5],
            "completed_at": row[6]
        }
        for row in rows
    ]


@router.post("")
def create_work_order(work_order: WorkOrderCreate):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO work_order
                    (work_order_id, incident_id, created_at,
                     priority, status, description, completed_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        work_order.work_order_id,
                        work_order.incident_id,
                        work_order.created_at,
                        work_order.priority,
                        work_order.status,
                        work_order.description,
                        work_order.completed_at
                    )
                )

        return {"message": "Work order created successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="Incident does not exist"
        )

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Work order ID already exists"
        )


@router.put("/{work_order_id}")
def update_work_order(work_order_id: int, work_order: WorkOrderUpdate):
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE work_order
                SET priority = %s,
                    status = %s,
                    description = %s,
                    completed_at = %s
                WHERE work_order_id = %s
                """,
                (
                    work_order.priority,
                    work_order.status,
                    work_order.description,
                    work_order.completed_at,
                    work_order_id
                )
            )

            if cur.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail="Work order not found"
                )

    return {"message": "Work order updated successfully"}
