import psycopg

from fastapi import APIRouter
from fastapi import HTTPException
from pydantic import BaseModel
from typing import Optional

from backend.database import db_connection

router = APIRouter(prefix="/devices", tags=["Devices"])


class DeviceCreate(BaseModel):
    device_id: int
    site_id: int
    management_ip: Optional[str] = None
    hostname: str
    model: Optional[str] = None
    manufacturer: Optional[str] = None


class DeviceUpdate(BaseModel):
    site_id: int
    management_ip: Optional[str] = None
    hostname: str
    model: Optional[str] = None
    manufacturer: Optional[str] = None


@router.get("")
def get_devices():
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT d.device_id, d.hostname, s.building_name, s.room
                FROM network_device d
                JOIN network_site s ON d.site_id = s.site_id
                ORDER BY d.device_id
            """)

            rows = cur.fetchall()

    return [
        {
            "device_id": row[0],
            "hostname": row[1],
            "building_name": row[2],
            "room": row[3],
        }
        for row in rows
    ]


@router.post("", status_code=201)
def create_device(device: DeviceCreate):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO network_device (device_id, site_id, management_ip, hostname, model, manufacturer)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        device.device_id,
                        device.site_id,
                        device.management_ip,
                        device.hostname,
                        device.model,
                        device.manufacturer,
                    ),
                )
        return {"message": "Device created successfully"}

    except psycopg.errors.UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Device ID already exists"
        )

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="The selected site does not exist"
        )


@router.put("/{device_id}")
def update_device(device_id: int, device: DeviceUpdate):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE network_device
                    SET site_id=%s,
                        hostname=%s,
                        management_ip=%s,
                        model=%s,
                        manufacturer=%s
                    WHERE device_id=%s""",
                    (
                        device.site_id,
                        device.hostname,
                        device.management_ip,
                        device.model,
                        device.manufacturer,
                        device_id,
                    ),
                )

                if cur.rowcount == 0:
                    raise HTTPException(
                        status_code=404,
                        detail="Device not found"
                    )
        return {"message": "Device Updated Successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=400,
            detail="The selected site does not exist"
        )


@router.delete("/{device_id}")
def delete_device(device_id: int):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    DELETE FROM network_device
                    WHERE device_id = %s
                    """,
                    (device_id,),
                )

                if cur.rowcount == 0:
                    raise HTTPException(
                        status_code=404,
                        detail="Device not found"
                    )

        return {"message": f"Device {device_id} deleted successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(
            status_code=409,
            detail="Device cannot be deleted because it is referenced by other records"
        )
