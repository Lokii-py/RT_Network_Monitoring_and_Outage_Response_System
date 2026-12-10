
import {
    byId,
    request,
    message,
    addRow,
    addActions,
    fillSelect,
    deviceLabel,
    optionalText,
    showSummary,
    dateText,
    rounded,
    statusClass
} from "./common.js";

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
    await loadSites(loadDevices);
    await loadDependencies();
}


function renderDevices() {
    const search = byId("device-search").value.toLowerCase();

    const table = byId("devices-table");
    table.replaceChildren();

    for (const device of devices) {
        const searchValues = [
            device.device_id,
            device.hostname,
            device.management_ip,
            device.building_name,
            device.device_type
        ];

        const searchText = searchValues.join(" ").toLowerCase();

        if (!searchText.includes(search)) {
            continue;
        }

        const location = device.building_name + " / " + (device.room ?? "-");

        const row = addRow(table, [
            device.device_id,
            device.hostname,
            device.device_type,
            location,
            device.status || "No data"
        ]);

        row.cells[4].className = statusClass(device.status);

        addActions(row, [
            {
                label: "View",
                run: () => viewDevice(device)
            },
            {
                label: "Edit",
                run: () => openDeviceForm(device)
            },
            {
                label: "Delete",
                run: () => deleteDevice(device.device_id)
            }
        ]);
    }
}


async function openDeviceForm(device = null) {
    message("device-message");

    try {
        const sites = await request("/ui/sites");

        form.reset();

        fillSelect(
            form.elements.site_id,
            sites,
            "site_id",
            site => site.building_name + " / Room " +
                (site.room ?? "-") + " (" + site.site_id + ")"
        );

        editingDevice = device;

        const fields = form.elements;

        if (device !== null) {
            fields.device_id.disabled = true;
            fields.device_type.disabled = true;

            byId("device-form-title").textContent = "Edit Network Device";

            fields.device_id.value = device.device_id;
            fields.site_id.value = device.site_id;
            fields.device_type.value = device.device_type;
            fields.hostname.value = device.hostname ?? "";
            fields.management_ip.value = device.management_ip ?? "";
            fields.model.value = device.model ?? "";
            fields.manufacturer.value = device.manufacturer ?? "";
            fields.routing_protocol.value = device.routing_protocol ?? "";
            fields.port_count.value = device.port_count ?? "";
            fields.ssid.value = device.ssid ?? "";

        } else {
            fields.device_id.disabled = false;
            fields.device_type.disabled = false;

            byId("device-form-title").textContent = "Add Network Device";
        }

        updateDeviceFields();

        const container = byId("device-form-container");

        container.hidden = false;
        container.scrollIntoView({ block: "nearest" });

    } catch (error) {
        message("devices-message", error.message, true);
    }
}


function updateDeviceFields() {
    const type = form.elements.device_type.value;

    byId("routing-field").hidden = true;
    byId("port-field").hidden = true;
    byId("ssid-field").hidden = true;

    form.elements.port_count.required = false;
    form.elements.ssid.required = false;

    if (type === "ROUTER") {
        byId("routing-field").hidden = false;

    } else if (type === "SWITCH") {
        byId("port-field").hidden = false;
        form.elements.port_count.required = true;

    } else if (type === "ACCESS_POINT") {
        byId("ssid-field").hidden = false;
        form.elements.ssid.required = true;
    }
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

    if (type === "ROUTER") {
        device.routing_protocol = optionalText(fields.routing_protocol.value);

    } else if (type === "SWITCH") {
        device.port_count = Number(fields.port_count.value);

    } else if (type === "ACCESS_POINT") {
        device.ssid = fields.ssid.value.trim();
    }

    try {
        if (editingDevice !== null) {

            // The update API cannot clear an existing routing protocol.
            if (type === "ROUTER" &&
                editingDevice.routing_protocol != null &&
                device.routing_protocol == null) {

                throw new Error(
                    "Enter a routing protocol; the current update API cannot clear it."
                );
            }

            await request(
                "/devices/" + editingDevice.device_id,
                "PUT",
                device
            );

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

        if (byId("device-form-container").hidden) {
            message("devices-message", error.message, true);
        }
    }
});


async function deleteDevice(id) {
    const confirmed = confirm(
        "Delete device " + id + "? Its monitoring history may also be deleted."
    );

    if (!confirmed) {
        return;
    }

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
    const monitoringPanel = byId("device-monitoring");
    const monitoringTitle = byId("monitoring-title");

    monitoringPanel.hidden = false;
    monitoringTitle.textContent = "Device " + deviceLabel(device);

    const location = device.building_name +
        " / Room " + (device.room ?? "—");

    const details = [
        ["Type", device.device_type],
        ["IP", device.management_ip],
        ["Model", device.model],
        ["Manufacturer", device.manufacturer],
        ["Site", location]
    ];

    if (device.device_type === "ROUTER") {
        details.push(["Routing protocol", device.routing_protocol]);

    } else if (device.device_type === "SWITCH") {
        details.push(["Port count", device.port_count]);

    } else if (device.device_type === "ACCESS_POINT") {
        details.push(["SSID", device.ssid]);
    }

    showSummary("device-details", details);

    byId("monitoring-details").replaceChildren();

    message("monitoring-message", "Loading latest observation...");

    monitoringPanel.scrollIntoView({ block: "nearest" });

    const title = monitoringTitle.textContent;

    try {
        const data = await request(
            "/monitoring/devices/" + device.device_id
        );

        if (title !== monitoringTitle.textContent) {
            return;
        }

        let latency = "—";

        if (data.latency_ms != null) {
            latency = data.latency_ms + " ms";
        }

        showSummary("monitoring-details", [
            ["Latest status", data.status],
            ["Latency", latency],
            ["Packet loss", rounded(data.packet_loss_pct, "%")],
            ["Observed at (UTC)", dateText(data.observed_at)]
        ]);

        message("monitoring-message");

    } catch (error) {
        if (title === monitoringTitle.textContent) {
            message("monitoring-message", error.message, true);
        }
    }
}


byId("device-search").addEventListener("input", renderDevices);


byId("add-device-btn").addEventListener("click", function() {
    openDeviceForm();
});


byId("cancel-device-btn").addEventListener("click", function() {
    byId("device-form-container").hidden = true;
});


byId("close-monitoring").addEventListener("click", function() {
    byId("device-monitoring").hidden = true;
});


byId("device-type").addEventListener("change", updateDeviceFields);
