
async function loadDevices() {
    const response = await fetch("/devices");

    if (!response.ok) {
        console.error("Failed to load devices");
        return;
    }

    const devices = await response.json();
    const table = document.getElementById("devices-table");

    table.innerHTML = "";

    for (const device of devices) {
        const row = document.createElement("tr");

        const values = [
            device.device_id,
            device.hostname,
            device.building_name,
            device.room
        ];

        for (const value of values) {
            const cell = document.createElement("td");
            cell.textContent = value ?? "-";
            row.appendChild(cell);
        }

        table.appendChild(row);
    }
}
