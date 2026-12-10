from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from backend.routes import devices, dependencies, services, monitoring, dashboard, incidents, work_orders, technicians, ui_data

app = FastAPI(title="Singularity Network Monitoring API")

app.include_router(devices.router)
app.include_router(dependencies.router)
app.include_router(services.router)
app.include_router(monitoring.router)
app.include_router(dashboard.router)
app.include_router(incidents.router)
app.include_router(work_orders.router)
app.include_router(technicians.router)
app.include_router(ui_data.router)


app.mount("/static", StaticFiles(directory="frontend"), name="static")

@app.get("/")
def home():
    return FileResponse("frontend/index.html")