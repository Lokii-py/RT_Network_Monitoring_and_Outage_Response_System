"""
Generate Simulated Network Observations for registered singularity devices.
"""

import logging
import os
import random
import signal
import time
from datetime import datetime, timezone

import psycopg

INTERVAL_SECONDS = 60
STOP = False

def request_stop(signum, frame):
    global STOP
    STOP = True

def db_connection():
    return psycopg.connect(
        host=os.getenv("PGHOST", "127.0.0.1"),
        port=int(os.getenv("PGPORT", "5432")),
        dbname=os.getenv("PGDATABASE", "singularity"),
        user=os.getenv("PGUSER", "postgres"),
        password=os.environ["PGPASSWORD"],
        connect_timeout=5,
    )

def generate_observation():
    """Return a coherent (Status, latency_ms, packet_loss_pct) tuple"""
    status = random.choices(
        population=["UP", "DEGRADED", "DOWN"],
        weights=[90, 8, 2],
        k=1,
    )[0]

    if status == "UP":
        return status, random.randint(5, 45), round(random.uniform(0,1), 2)

    if status == "DEGRADED":
        return status, random.randint(100, 350), round(random.uniform(3,25), 2)

    return status, None, 100.0

def record_cycle(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT device_id FROM network_device")
        device_ids = [row[0] for row in cur.fetchall()]

        observed_at = datetime.now(timezone.utc)

        for device_id in device_ids:
            status, latency_ms, packet_loss_pct = generate_observation()

            cur.execute(
                """
                INSERT INTO device_observation
                (device_id, observed_at, status, latency_ms, packet_loss_pct)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (device_id, observed_at, status, latency_ms, packet_loss_pct),
            )

        conn.commit()
        return len(device_ids)

def main():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s"
    )

    signal.signal(signal.SIGINT, request_stop)
    signal.signal(signal.SIGTERM, request_stop)

    logging.info("Singularity emulator started")

    with db_connection() as conn:

        while not STOP:
            started = time.monotonic()

            try:
                device_count = record_cycle(conn)
                logging.info("Recorded %s observations", device_count)

            except (psycopg.Error, OSError) as exc:
                conn.rollback()
                logging.error("Monitoring cycle failed: %s", exc)

            # Wait until 60 seconds have elapsed since cycle started
            while not STOP and time.monotonic() - started < INTERVAL_SECONDS:
                time.sleep(0.5)

    logging.info("Singularity emulator stopped")


if __name__ == "__main__":
    main()