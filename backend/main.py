from fastapi import FastAPI
from backend.routes import devices, dependencies, services
from backend.routes import devices, dependencies, services, monitoring

app = FastAPI(title="Singularity Network Monitoring API")

app.include_router(devices.router)
app.include_router(dependencies.router)
app.include_router(services.router)
app.include_router(monitoring.router)