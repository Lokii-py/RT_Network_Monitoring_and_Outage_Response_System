
import psycopg
from datetime import datetime
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List

from backend.database import db_connection

router = APIRouter(prefix="/incidents", tags=["Incidents"])


class IncidentCreate(BaseModel):
    incident_id: int
    start_time: datetime
    severity: int
    status: str
    description: str
    device_ids: List[int]


@router.post("")
def create_incident(incident: IncidentCreate):
    if not incident.device_ids:
        raise HTTPException(
            status_code=400,
            detail="Select at least one affected device"
        )

    try:
        with db_connection() as conn:
            with conn.cursor() as cur:

                cur.execute(
                    """
                    INSERT INTO incident
                        (incident_id, start_time, severity, status, description)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        incident.incident_id,
                        incident.start_time,
                        incident.severity,
                        incident.status,
                        incident.description
                    )
                )

                for device_id in incident.device_ids:
                    cur.execute(
                        """
                        INSERT INTO affects (device_id, incident_id)
                        VALUES (%s, %s)
                        """,
                        (device_id, incident.incident_id)
                    )

        return {"message": "Incident created successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="One or more devices do not exist"
        )

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Incident ID or affected device association already exists"
        )
