
from fastapi import APIRouter
from backend.database import db_connection

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard():
    with db_connection() as conn:
        with conn.cursor() as cur:

            # Total registered devices
            cur.execute("SELECT COUNT(*) FROM network_device")
            total_devices = cur.fetchone()[0]

            # Latest status of each device
            cur.execute("""
                SELECT status, COUNT(*)
                FROM (
                    SELECT DISTINCT ON (device_id)
                        device_id, status
                    FROM device_observation
                    ORDER BY device_id, observed_at DESC
                ) AS latest
                GROUP BY status
            """)

            status_counts = dict(cur.fetchall())

            # Active incidents
            cur.execute("""
                SELECT COUNT(*)
                FROM incident
                WHERE status IN ('OPEN', 'INVESTIGATING')
            """)
            active_incidents = cur.fetchone()[0]

            # Open work orders
            cur.execute("""
                SELECT COUNT(*)
                FROM work_order
                WHERE status IN ('OPEN', 'IN PROGRESS')
            """)
            open_work_orders = cur.fetchone()[0]

    return {
        "total_devices": total_devices,
        "devices_up": status_counts.get("UP", 0),
        "devices_down": status_counts.get("DOWN", 0),
        "devices_degraded": status_counts.get("DEGRADED", 0),
        "active_incidents": active_incidents,
        "open_work_orders": open_work_orders
    }
