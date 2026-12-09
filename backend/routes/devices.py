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
    device_type: str
    management_ip: Optional[str] = None
    hostname: str
    model: Optional[str] = None
    manufacturer: Optional[str] = None
    routing_protocol: Optional[str] = None
    port_count: Optional[int] = None
    ssid: Optional[str] = None


class DeviceUpdate(BaseModel):
    site_id: int
    management_ip: Optional[str] = None
    hostname: str
    model: Optional[str] = None
    manufacturer: Optional[str] = None

    routing_protocol: Optional[str] = None
    port_count: Optional[int] = None
    ssid: Optional[str] = None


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

    if device.device_type not in ["ROUTER", "SWITCH", "ACCESS_POINT", "OTHER"]:
        raise HTTPException(400, "Invalid device type")

    if device.device_type == "SWITCH" and device.port_count is None:
        raise HTTPException(400, "Switch requires port_count")

    if device.device_type == "ACCESS_POINT" and not device.ssid:
        raise HTTPException(400, "Access point requires ssid")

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

                if device.device_type == "ROUTER":
                    cur.execute(
                        """
                        INSERT INTO router (device_id, routing_protocol)
                        VALUES (%s, %s)
                        """,
                        (device.device_id, device.routing_protocol)
                    )

                elif device.device_type == "SWITCH":
                    cur.execute(
                        """
                        INSERT INTO switch (device_id, port_count)
                        VALUES (%s, %s)
                        """,
                        (device.device_id, device.port_count)
                    )

                elif device.device_type == "ACCESS_POINT":
                    cur.execute(
                        """
                        INSERT INTO access_point (device_id, ssid)
                        VALUES (%s, %s)
                        """,
                        (device.device_id, device.ssid)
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

                # Update general device information
                cur.execute(
                    """
                    UPDATE network_device
                    SET site_id = %s,
                        hostname = %s,
                        management_ip = %s,
                        model = %s,
                        manufacturer = %s
                    WHERE device_id = %s
                    """,
                    (
                        device.site_id,
                        device.hostname,
                        device.management_ip,
                        device.model,
                        device.manufacturer,
                        device_id
                    )
                )

                if cur.rowcount == 0:
                    raise HTTPException(404, "Device not found")

                # Check the device subtype
                cur.execute(
                    "SELECT 1 FROM router WHERE device_id = %s",
                    (device_id,)
                )
                is_router = cur.fetchone() is not None

                cur.execute(
                    "SELECT 1 FROM switch WHERE device_id = %s",
                    (device_id,)
                )
                is_switch = cur.fetchone() is not None

                cur.execute(
                    "SELECT 1 FROM access_point WHERE device_id = %s",
                    (device_id,)
                )
                is_access_point = cur.fetchone() is not None

                # Validate subtype information
                if device.routing_protocol is not None and not is_router:
                    raise HTTPException(400, "Device is not a router")

                if device.port_count is not None and not is_switch:
                    raise HTTPException(400, "Device is not a switch")

                if device.ssid is not None and not is_access_point:
                    raise HTTPException(400, "Device is not an access point")

                # Update subtype information
                if device.routing_protocol is not None:
                    cur.execute(
                        """
                        UPDATE router
                        SET routing_protocol = %s
                        WHERE device_id = %s
                        """,
                        (device.routing_protocol, device_id)
                    )

                if device.port_count is not None:
                    cur.execute(
                        """
                        UPDATE switch
                        SET port_count = %s
                        WHERE device_id = %s
                        """,
                        (device.port_count, device_id)
                    )

                if device.ssid is not None:
                    cur.execute(
                        """
                        UPDATE access_point
                        SET ssid = %s
                        WHERE device_id = %s
                        """,
                        (device.ssid, device_id)
                    )

        return {"message": "Device updated successfully"}

    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(400, "The selected site does not exist")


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
