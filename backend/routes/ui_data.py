"""Additional queries used by the Singularity frontend."""

from typing import Optional

import psycopg
from psycopg.rows import dict_row
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend.database import db_connection

router = APIRouter(prefix="/ui", tags=["Frontend Data"])


@router.get("/devices")
def get_device_details():
    with db_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("""
                SELECT d.device_id, d.site_id, d.hostname, d.management_ip,
                       d.model, d.manufacturer, s.building_name, s.floor, s.room,
                       CASE
                           WHEN r.device_id IS NOT NULL THEN 'ROUTER'
                           WHEN sw.device_id IS NOT NULL THEN 'SWITCH'
                           WHEN ap.device_id IS NOT NULL THEN 'ACCESS_POINT'
                           ELSE 'OTHER'
                       END AS device_type,
                       r.routing_protocol, sw.port_count, ap.ssid,
                       latest.status, latest.observed_at
                FROM network_device d
                JOIN network_site s ON d.site_id = s.site_id
                LEFT JOIN router r ON d.device_id = r.device_id
                LEFT JOIN switch sw ON d.device_id = sw.device_id
                LEFT JOIN access_point ap ON d.device_id = ap.device_id
                LEFT JOIN LATERAL (
                    SELECT status, observed_at
                    FROM device_observation
                    WHERE device_id = d.device_id
                    ORDER BY observed_at DESC
                    LIMIT 1
                ) latest ON TRUE
                ORDER BY d.device_id
            """)
            return cur.fetchall()


@router.get("/sites")
def get_sites():
    with db_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("SELECT site_id, building_name, floor, room FROM network_site ORDER BY site_id")
            return cur.fetchall()


class SiteUpdate(BaseModel):
    building_name: str
    floor: Optional[str] = None
    room: Optional[str] = None


class SiteCreate(SiteUpdate):
    site_id: int


@router.post("/sites")
def create_site(site: SiteCreate):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    INSERT INTO network_site (site_id, building_name, floor, room)
                    VALUES (%s, %s, %s, %s)
                """, (site.site_id, site.building_name, site.floor, site.room))
        return {"message": "Site created successfully"}
    except psycopg.errors.UniqueViolation:
        raise HTTPException(409, "Site ID already exists")


@router.put("/sites/{site_id}")
def update_site(site_id: int, site: SiteUpdate):
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                UPDATE network_site
                SET building_name = %s, floor = %s, room = %s
                WHERE site_id = %s
            """, (site.building_name, site.floor, site.room, site_id))
            if cur.rowcount == 0:
                raise HTTPException(404, "Site not found")
    return {"message": "Site updated successfully"}


@router.delete("/sites/{site_id}")
def delete_site(site_id: int):
    try:
        with db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM network_site WHERE site_id = %s", (site_id,))
                if cur.rowcount == 0:
                    raise HTTPException(404, "Site not found")
        return {"message": "Site deleted successfully"}
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(409, "Site cannot be deleted while devices are registered there")


@router.get("/technicians")
def get_technicians():
    with db_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("""
                SELECT technician_id, first_name, last_name, email
                FROM technician ORDER BY technician_id
            """)
            return cur.fetchall()


@router.get("/supports")
def get_service_devices():
    with db_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("SELECT service_id, device_id FROM supports ORDER BY service_id, device_id")
            return cur.fetchall()


@router.get("/affects")
def get_affected_devices():
    with db_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("SELECT incident_id, device_id FROM affects ORDER BY incident_id, device_id")
            return cur.fetchall()


@router.get("/assignments")
def get_assignments():
    with db_connection() as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("""
                SELECT a.work_order_id, t.technician_id, t.first_name, t.last_name
                FROM assigned_to a
                JOIN technician t ON a.technician_id = t.technician_id
                ORDER BY a.work_order_id, t.technician_id
            """)
            return cur.fetchall()
