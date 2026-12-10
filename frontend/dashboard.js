
async function loadDashboard() {
    const response = await fetch("/dashboard");
    const data = await response.json();

    document.getElementById("total-devices").textContent = data.total_devices;
    document.getElementById("devices-up").textContent = data.devices_up;
    document.getElementById("devices-down").textContent = data.devices_down;
    document.getElementById("devices-degraded").textContent = data.devices_degraded;
    document.getElementById("active-incidents").textContent = data.active_incidents;
    document.getElementById("open-work-orders").textContent = data.open_work_orders;
}

loadDashboard();
