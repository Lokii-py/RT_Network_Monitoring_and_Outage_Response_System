import psycopg
from fastapi import HTTPException
from pydantic import BaseModel

from fastapi import APIRouter
from backend.database import db_connection

router = APIRouter(prefix="/services", tags=["Services"])

class ServiceCreate(BaseModel):
    service_id: int
    service_name: str
    criticality_level: int


class ServiceUpdate(BaseModel):
    service_name: str
    criticality_level: int

class ServiceDevice(BaseModel):
    device_id: int


@router.get("")
def get_services():
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT service_id, service_name, criticality_level
                FROM service
                ORDER BY service_id
            """)

            rows = cur.fetchall()

    return [
        {
            "service_id": row[0],
            "service_name": row[1],
            "criticality_level": row[2]
        }
        for row in rows
    ]


@router.post("")
def create_service(service: ServiceCreate):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO service
                        (service_id, service_name, criticality_level)
                    VALUES (%s, %s, %s)
                    """,
                    (
                        service.service_id,
                        service.service_name,
                        service.criticality_level
                    )
                )

        return {"message": "Service created successfully"}

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Service ID already exists"
        )


@router.put("/{service_id}")
def update_service(service_id: int, service: ServiceUpdate):
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE service
                SET service_name = %s,
                    criticality_level = %s
                WHERE service_id = %s
                """,
                (
                    service.service_name,
                    service.criticality_level,
                    service_id
                )
            )

            if cur.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail="Service not found"
                )

    return {"message": "Service updated successfully"}


@router.delete("/{service_id}")
def delete_service(service_id: int):
    with db_connection() as conn:
        with conn.cursor() as cur:

            cur.execute(
                "DELETE FROM supports WHERE service_id = %s",
                (service_id,)
            )

            cur.execute(
                "DELETE FROM service WHERE service_id = %s",
                (service_id,)
            )

            if cur.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail="Service not found"
                )

    return {"message": "Service deleted successfully"}


@router.post("/{service_id}/devices")
def assign_device_to_service(service_id: int, device: ServiceDevice):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO supports (service_id, device_id)
                    VALUES (%s, %s)
                    """,
                    (service_id, device.device_id)
                )

        return {"message": "Device assigned to service successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="Service or device does not exist"
        )

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Device already supports this service"
        )
