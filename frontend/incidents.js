
import {
    byId,
    request,
    message,
    addRow,
    addActions,
    fillSelect,
    deviceLabel,
    dateText,
    nowUTC,
    statusClass,
    showSummary
} from "./common.js";

const form = byId("incident-form");

let incidents = [];
let devices = [];
let affected = [];

let editingIncident = null;


export async function loadIncidents() {
    incidents = await request("/incidents");
    devices = await request("/devices");
    affected = await request("/ui/affects");

    fillSelect(
        form.elements.device_ids,
        devices,
        "device_id",
        deviceLabel
    );

    fillSelect(
        byId("impact-device"),
        devices,
        "device_id",
        deviceLabel
    );

    fillSelect(
        byId("impact-incident"),
        incidents,
        "incident_id",
        incident => incident.incident_id + " — " + incident.description
    );

    const table = byId("incidents-table");
    table.replaceChildren();

    for (const incident of incidents) {
        const affectedDevices = [];

        for (const link of affected) {
            if (link.incident_id === incident.incident_id) {
                affectedDevices.push(nameForDevice(link.device_id));
            }
        }

        const names = affectedDevices.join(", ");

        const duration = dateText(incident.start_time) +
            " / " + dateText(incident.end_time);

        const row = addRow(table, [
            incident.incident_id,
            incident.description,
            incident.severity,
            incident.status,
            duration,
            names || "None"
        ]);

        row.cells[3].className = statusClass(incident.status);

        addActions(row, [
            {
                label: "Edit",
                run: () => openIncident(incident)
            },
            {
                label: "Impact",
                run: () => analyzeIncident(incident.incident_id)
            }
        ]);
    }
}


function nameForDevice(id) {
    const device = devices.find(item => item.device_id === id);

    if (device) {
        return deviceLabel(device);
    }

    return String(id);
}


function openIncident(incident = null) {
    editingIncident = incident;
    form.reset();

    const fields = form.elements;

    const resolvedOption = Array.from(fields.status.options).find(
        option => option.value === "RESOLVED"
    );

    if (incident !== null) {
        fields.incident_id.disabled = true;
        fields.start_time.disabled = true;
        fields.device_ids.disabled = true;
        fields.device_ids.required = false;

        byId("affected-device-field").hidden = true;

        resolvedOption.disabled = false;

        byId("incident-form-title").textContent = "Edit Incident";

        fields.incident_id.value = incident.incident_id;
        fields.severity.value = incident.severity ?? "";
        fields.status.value = incident.status ?? "";
        fields.description.value = incident.description ?? "";

        fields.start_time.value = incident.start_time?.slice(0, 19) || "";
        fields.end_time.value = incident.end_time?.slice(0, 19) || "";

    } else {
        fields.incident_id.disabled = false;
        fields.start_time.disabled = false;
        fields.device_ids.disabled = false;
        fields.device_ids.required = true;

        byId("affected-device-field").hidden = false;

        resolvedOption.disabled = true;

        byId("incident-form-title").textContent = "Create Incident";

        fields.start_time.value = nowUTC();
    }

    updateIncidentFields();

    message("incident-form-message");

    const container = byId("incident-form-container");

    container.hidden = false;
    container.scrollIntoView({ block: "nearest" });
}


function updateIncidentFields() {
    const fields = form.elements;

    if (editingIncident !== null && fields.status.value === "RESOLVED") {
        byId("incident-end-field").hidden = false;
        fields.end_time.required = true;

        if (!fields.end_time.value) {
            fields.end_time.value = nowUTC();
        }

    } else {
        byId("incident-end-field").hidden = true;
        fields.end_time.required = false;
    }
}


form.elements.status.addEventListener("change", updateIncidentFields);


form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const fields = form.elements;

    const incident = {
        severity: Number(fields.severity.value),
        status: fields.status.value,
        description: fields.description.value.trim()
    };

    try {
        if (editingIncident !== null) {
            incident.end_time = null;

            if (incident.status === "RESOLVED") {
                incident.end_time = fields.end_time.value;
            }

            if (incident.end_time &&
                incident.end_time < fields.start_time.value) {
                throw new Error(
                    "End time must not precede start time."
                );
            }

            await request(
                "/incidents/" + editingIncident.incident_id,
                "PUT",
                incident
            );

        } else {
            incident.incident_id = Number(fields.incident_id.value);
            incident.start_time = fields.start_time.value;
            incident.device_ids = [];

            for (const option of fields.device_ids.selectedOptions) {
                incident.device_ids.push(Number(option.value));
            }

            await request("/incidents", "POST", incident);
        }

        byId("incident-form-container").hidden = true;

        message("incidents-message", "Incident saved.");

        await loadIncidents();

    } catch (error) {
        if (byId("incident-form-container").hidden) {
            message("incidents-message", error.message, true);
        } else {
            message("incident-form-message", error.message, true);
        }
    }
});


function updateImpactFields() {
    const mode = byId("impact-mode").value;

    const deviceSelect = byId("impact-device");
    const incidentSelect = byId("impact-incident");

    if (mode === "incident") {
        byId("impact-device-field").hidden = true;
        deviceSelect.disabled = true;
        deviceSelect.required = false;

        byId("impact-incident-field").hidden = false;
        incidentSelect.disabled = false;
        incidentSelect.required = true;

    } else {
        byId("impact-device-field").hidden = false;
        deviceSelect.disabled = false;
        deviceSelect.required = true;

        byId("impact-incident-field").hidden = true;
        incidentSelect.disabled = true;
        incidentSelect.required = false;
    }
}


async function analyzeImpact() {
    const mode = byId("impact-mode").value;
    const roots = [];

    if (mode === "incident") {
        const incidentId = Number(byId("impact-incident").value);

        for (const link of affected) {
            if (link.incident_id === incidentId) {
                roots.push(link.device_id);
            }
        }

    } else {
        const deviceId = Number(byId("impact-device").value);
        roots.push(deviceId);
    }

    byId("impact-result").replaceChildren();

    message("impact-message", "Analyzing...");

    try {
        if (roots.length === 0 || roots.includes(0)) {
            throw new Error(
                "Select a device or an incident with affected devices."
            );
        }

        const dependencies = await request("/dependencies");

        const direct = new Set();
        const downstream = new Set();
        const services = new Set();

        // Find directly dependent devices
        for (const link of dependencies) {
            if (roots.includes(link.upstream_device_id) &&
                !roots.includes(link.dependent_device_id)) {
                direct.add(link.dependent_device_id);
            }
        }

        // Retrieve downstream devices and affected services
        for (const deviceId of roots) {
            const result = await request(
                "/incidents/impact/" + deviceId
            );

            for (const id of result.affected_devices) {
                if (!roots.includes(id)) {
                    downstream.add(id);
                }
            }

            for (const service of result.affected_services) {
                services.add(service);
            }
        }

        // Separate indirect dependencies from direct dependencies
        const indirect = [];

        for (const id of downstream) {
            if (!direct.has(id)) {
                indirect.push(id);
            }
        }

        const rootNames = roots.map(nameForDevice).join(", ");

        const directNames = Array.from(direct)
            .map(nameForDevice)
            .join(", ");

        const indirectNames = indirect
            .map(nameForDevice)
            .join(", ");

        const serviceNames = Array.from(services)
            .sort()
            .join(", ");

        let rootLabel = "Failed device";

        if (mode === "incident") {
            rootLabel = "Incident affected devices";
        }

        showSummary("impact-result", [
            [rootLabel, rootNames],
            ["Directly dependent devices", directNames || "None"],
            ["Indirectly dependent devices", indirectNames || "None"],
            ["Potentially affected services", serviceNames || "None"]
        ]);

        message("impact-message");

    } catch (error) {
        message("impact-message", error.message, true);
    }
}


function analyzeIncident(id) {
    byId("impact-mode").value = "incident";

    updateImpactFields();

    byId("impact-incident").value = id;

    byId("impact-panel").scrollIntoView({ block: "nearest" });

    analyzeImpact();
}


byId("impact-mode").addEventListener("change", updateImpactFields);


byId("impact-form").addEventListener("submit", function(event) {
    event.preventDefault();

    analyzeImpact();
});


byId("add-incident-btn").addEventListener("click", function() {
    openIncident();
});


byId("cancel-incident-btn").addEventListener("click", function() {
    byId("incident-form-container").hidden = true;
});
