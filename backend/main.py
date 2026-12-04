from fastapi import FastAPI
from backend.routes import devices

app = FastAPI(title="Singularity Network Monitoring API")

app.include_router(devices.router)
