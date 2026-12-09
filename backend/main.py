from fastapi import FastAPI
from backend.routes import devices, dependencies, services

app = FastAPI(title="Singularity Network Monitoring API")

app.include_router(devices.router)
app.include_router(dependencies.router)
app.include_router(services.router)