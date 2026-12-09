
from fastapi import APIRouter, HTTPException
from backend.database import db_connection

router = APIRouter(prefix="/monitoring", tags=["Monitoring"])


@router.get("/devices/{device_id}")
def get_device_monitoring(device_id: int):
    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT status, latency_ms, packet_loss_pct, observed_at
                FROM device_observation
                WHERE device_id = %s
                ORDER BY observed_at DESC
                LIMIT 1
                """,
                (device_id,)
            )

            row = cur.fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="No monitoring observations found for this device"
        )

    return {
        "device_id": device_id,
        "status": row[0],
        "latency_ms": row[1],
        "packet_loss_pct": float(row[2]) if row[2] is not None else None,
        "observed_at": row[3]
    }



@router.get("/statistics")
def get_monitoring_statistics(hours: int = 24):
    if hours <= 0:
        raise HTTPException(
            status_code=400,
            detail="Hours must be greater than zero"
        )

    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    AVG(latency_ms),
                    MAX(latency_ms),
                    AVG(packet_loss_pct)
                FROM device_observation
                WHERE observed_at >= NOW() - (%s * INTERVAL '1 hour')
                """,
                (hours,)
            )

            stats = cur.fetchone()

            cur.execute(
                """
                SELECT COUNT(*)
                FROM incident
                WHERE start_time >= NOW() - (%s * INTERVAL '1 hour')
                """,
                (hours,)
            )

            incident_count = cur.fetchone()[0]

    return {
        "hours": hours,
        "average_latency_ms": float(stats[0]) if stats[0] is not None else None,
        "maximum_latency_ms": stats[1],
        "average_packet_loss_pct": float(stats[2]) if stats[2] is not None else None,
        "incident_count": incident_count
    }


@router.get("/trends")
def get_monitoring_trends(hours: int = 24):
    if hours <= 0:
        raise HTTPException(400, "Hours must be greater than zero")

    with db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    date_trunc('hour', observed_at) AS hour,
                    AVG(latency_ms),
                    AVG(packet_loss_pct),
                    100.0 * COUNT(*) FILTER (WHERE status = 'UP')
                          / COUNT(*) AS availability
                FROM device_observation
                WHERE observed_at >= NOW() - (%s * INTERVAL '1 hour')
                GROUP BY date_trunc('hour', observed_at)
                ORDER BY hour
                """,
                (hours,)
            )

            rows = cur.fetchall()

    return [
        {
            "time": row[0],
            "average_latency_ms": float(row[1]) if row[1] is not None else None,
            "average_packet_loss_pct": float(row[2]) if row[2] is not None else None,
            "availability_pct": float(row[3])
        }
        for row in rows
    ]
