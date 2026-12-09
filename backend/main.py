from fastapi import FastAPI
from backend.routes import devices, dependencies, services, monitoring, dashboard, incidents, work_orders, technicians

app = FastAPI(title="Singularity Network Monitoring API")

app.include_router(devices.router)
app.include_router(dependencies.router)
app.include_router(services.router)
app.include_router(monitoring.router)
app.include_router(dashboard.router)
app.include_router(incidents.router)
app.include_router(work_orders.router)
app.include_router(technicians.router)