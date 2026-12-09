
import psycopg

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.database import db_connection

router = APIRouter(prefix="/dependencies", tags=["Dependencies"])


class DependencyCreate(BaseModel):
    dependent_device_id: int
    upstream_device_id: int


@router.post("", status_code=201)
def create_dependency(dependency: DependencyCreate):
    if dependency.dependent_device_id == dependency.upstream_device_id:
        raise HTTPException(
            status_code=400,
            detail="A device cannot depend on itself"
        )

    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO depends_on
                        (dependent_device_id, upstream_device_id)
                    VALUES (%s, %s)
                    """,
                    (
                        dependency.dependent_device_id,
                        dependency.upstream_device_id,
                    ),
                )

        return {"message": "Dependency created successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="One or both device IDs do not exist"
        )

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Dependency already exists"
        )


@router.get("")
def get_dependencies():
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT dependent_device_id, upstream_device_id
                FROM depends_on
                ORDER BY dependent_device_id
            """)

            rows = cur.fetchall()

    return [
        {
            "dependent_device_id": row[0],
            "upstream_device_id": row[1]
        }
        for row in rows
    ]
