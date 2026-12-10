import { byId, request, message, addRow, addActions, fillSelect, deviceLabel, optionalText, showSummary, dateText, rounded, statusClass } from "./common.js";
import { loadDependencies } from "./dependencies.js";
import { loadSites } from "./sites.js";

const form = byId("device-form");
let devices = [];
let editingDevice = null;

export async function loadDevices() {
    devices = await request("/ui/devices");
    renderDevices();
}

export async function loadDevicesPage() {
    await loadDevices();
    await Promise.all([loadSites(loadDevices), loadDependencies()]);
}

function renderDevices() {
    const search = byId("device-search").value.toLowerCase();
    const table = byId("devices-table");
    table.replaceChildren();
    for (const device of devices) {
        const searchText = [device.device_id, device.hostname, device.management_ip, device.building_name, device.device_type].join(" ").toLowerCase();
        if (!searchText.includes(search)) continue;
        const row = addRow(table, [device.device_id, device.hostname, device.device_type,
            device.building_name + " / " + (device.room ?? "—"), device.status || "No data"]);
        row.cells[4].className = statusClass(device.status);
        addActions(row, [
            { label: "View", run: () => viewDevice(device) },
            { label: "Edit", run: () => openDeviceForm(device) },
            { label: "Delete", run: () => deleteDevice(device.device_id) }
        ]);
    }
}

async function openDeviceForm(device = null) {
    message("device-message");
    try {
        const sites = await request("/ui/sites");
        form.reset();
        fillSelect(form.elements.site_id, sites, "site_id", site => site.building_name + " / Room " + (site.room ?? "—") + " (" + site.site_id + ")");
        editingDevice = device;
        form.elements.device_id.disabled = device !== null;
        form.elements.device_type.disabled = device !== null;
        byId("device-form-title").textContent = device ? "Edit Network Device" : "Add Network Device";
        if (device) {
            for (const key of ["device_id", "site_id", "device_type", "hostname", "management_ip", "model", "manufacturer", "routing_protocol", "port_count", "ssid"]) {
                form.elements[key].value = device[key] ?? "";
            }
        }
        updateDeviceFields();
        byId("device-form-container").hidden = false;
        byId("device-form-container").scrollIntoView({ block: "nearest" });
    } catch (error) {
        message("devices-message", error.message, true);
    }
}

function updateDeviceFields() {
    const type = form.elements.device_type.value;
    byId("routing-field").hidden = type !== "ROUTER";
    byId("port-field").hidden = type !== "SWITCH";
    byId("ssid-field").hidden = type !== "ACCESS_POINT";
    form.elements.port_count.required = type === "SWITCH";
    form.elements.ssid.required = type === "ACCESS_POINT";
}

form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const fields = form.elements;
    const type = fields.device_type.value;
    const device = {
        site_id: Number(fields.site_id.value),
        hostname: fields.hostname.value.trim(),
        management_ip: optionalText(fields.management_ip.value),
        model: optionalText(fields.model.value),
        manufacturer: optionalText(fields.manufacturer.value)
    };
    if (type === "ROUTER") device.routing_protocol = optionalText(fields.routing_protocol.value);
    if (type === "SWITCH") device.port_count = Number(fields.port_count.value);
    if (type === "ACCESS_POINT") device.ssid = fields.ssid.value.trim();
    try {
        if (editingDevice) {
            // The backend treats null routing_protocol as no update, so do not promise a clear operation.
            if (type === "ROUTER" && editingDevice.routing_protocol != null && device.routing_protocol == null) {
                throw new Error("Enter a routing protocol; the current update API cannot clear it.");
            }
            await request("/devices/" + editingDevice.device_id, "PUT", device);
        } else {
            device.device_id = Number(fields.device_id.value);
            device.device_type = type;
            await request("/devices", "POST", device);
        }
        byId("device-form-container").hidden = true;
        byId("device-monitoring").hidden = true;
        message("devices-message", "Device saved successfully.");
        await loadDevicesPage();
    } catch (error) {
        message("device-message", error.message, true);
        if (byId("device-form-container").hidden) message("devices-message", error.message, true);
    }
});

async function deleteDevice(id) {
    if (!confirm("Delete device " + id + "? Its monitoring history may also be deleted.")) return;
    try {
        await request("/devices/" + id, "DELETE");
        byId("device-monitoring").hidden = true;
        byId("device-form-container").hidden = true;
        message("devices-message", "Device deleted.");
        await loadDevicesPage();
    } catch (error) {
        message("devices-message", error.message, true);
    }
}

async function viewDevice(device) {
    byId("device-monitoring").hidden = false;
    byId("monitoring-title").textContent = "Device " + deviceLabel(device);
    showSummary("device-details", [["Type", device.device_type], ["IP", device.management_ip], ["Model", device.model],
        ["Manufacturer", device.manufacturer], ["Site", device.building_name + " / Room " + (device.room ?? "—")],
        ...(device.device_type === "ROUTER" ? [["Routing protocol", device.routing_protocol]] : []),
        ...(device.device_type === "SWITCH" ? [["Port count", device.port_count]] : []),
        ...(device.device_type === "ACCESS_POINT" ? [["SSID", device.ssid]] : [])]);
    byId("monitoring-details").replaceChildren();
    message("monitoring-message", "Loading latest observation…");
    byId("device-monitoring").scrollIntoView({ block: "nearest" });
    const title = byId("monitoring-title").textContent;
    try {
        const data = await request("/monitoring/devices/" + device.device_id);
        if (title !== byId("monitoring-title").textContent) return;
        showSummary("monitoring-details", [["Latest status", data.status], ["Latency", data.latency_ms == null ? "—" : data.latency_ms + " ms"],
            ["Packet loss", rounded(data.packet_loss_pct, "%")], ["Observed at (UTC)", dateText(data.observed_at)]]);
        message("monitoring-message");
    } catch (error) {
        if (title === byId("monitoring-title").textContent) message("monitoring-message", error.message, true);
    }
}

byId("device-search").addEventListener("input", renderDevices);
byId("add-device-btn").addEventListener("click", () => openDeviceForm());
byId("cancel-device-btn").addEventListener("click", () => { byId("device-form-container").hidden = true; });
byId("close-monitoring").addEventListener("click", () => { byId("device-monitoring").hidden = true; });
byId("device-type").addEventListener("change", updateDeviceFields);
