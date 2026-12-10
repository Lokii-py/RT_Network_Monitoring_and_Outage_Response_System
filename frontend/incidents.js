import { byId, request, message, addRow, addActions, fillSelect, deviceLabel, dateText, nowUTC, statusClass, showSummary } from "./common.js";

const form = byId("incident-form");
let incidents = [];
let devices = [];
let affected = [];
let editingIncident = null;

export async function loadIncidents() {
    [incidents, devices, affected] = await Promise.all([request("/incidents"), request("/devices"), request("/ui/affects")]);
    fillSelect(form.elements.device_ids, devices, "device_id", deviceLabel);
    fillSelect(byId("impact-device"), devices, "device_id", deviceLabel);
    fillSelect(byId("impact-incident"), incidents, "incident_id", incident => incident.incident_id + " — " + incident.description);
    const table = byId("incidents-table");
    table.replaceChildren();
    for (const incident of incidents) {
        const names = affected.filter(link => link.incident_id === incident.incident_id)
            .map(link => nameForDevice(link.device_id)).join(", ");
        const row = addRow(table, [incident.incident_id, incident.description, incident.severity, incident.status,
            dateText(incident.start_time) + " / " + dateText(incident.end_time), names || "None"]);
        row.cells[3].className = statusClass(incident.status);
        addActions(row, [{ label: "Edit", run: () => openIncident(incident) }, { label: "Impact", run: () => analyzeIncident(incident.incident_id) }]);
    }
}

function nameForDevice(id) {
    const device = devices.find(item => item.device_id === id);
    return device ? deviceLabel(device) : String(id);
}

function openIncident(incident = null) {
    editingIncident = incident;
    form.reset();
    const fields = form.elements;
    fields.incident_id.disabled = incident !== null;
    fields.start_time.disabled = incident !== null;
    fields.device_ids.disabled = incident !== null;
    fields.device_ids.required = incident === null;
    byId("affected-device-field").hidden = incident !== null;
    // The create API does not accept end_time. Resolve an incident through Edit.
    const resolvedOption = Array.from(fields.status.options).find(option => option.value === "RESOLVED");
    resolvedOption.disabled = incident === null;
    byId("incident-form-title").textContent = incident ? "Edit Incident" : "Create Incident";
    if (incident) {
        for (const key of ["incident_id", "severity", "status", "description"]) fields[key].value = incident[key] ?? "";
        fields.start_time.value = incident.start_time?.slice(0, 19) || "";
        fields.end_time.value = incident.end_time?.slice(0, 19) || "";
    } else fields.start_time.value = nowUTC();
    updateIncidentFields();
    message("incident-form-message");
    byId("incident-form-container").hidden = false;
    byId("incident-form-container").scrollIntoView({ block: "nearest" });
}

function updateIncidentFields() {
    const resolved = editingIncident !== null && form.elements.status.value === "RESOLVED";
    byId("incident-end-field").hidden = !resolved;
    form.elements.end_time.required = resolved;
    if (resolved && !form.elements.end_time.value) form.elements.end_time.value = nowUTC();
}

form.elements.status.addEventListener("change", updateIncidentFields);
form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const fields = form.elements;
    const incident = { severity: Number(fields.severity.value), status: fields.status.value, description: fields.description.value.trim() };
    try {
        if (editingIncident) {
            incident.end_time = incident.status === "RESOLVED" ? fields.end_time.value : null;
            if (incident.end_time && incident.end_time < fields.start_time.value) throw new Error("End time must not precede start time.");
            await request("/incidents/" + editingIncident.incident_id, "PUT", incident);
        } else {
            incident.incident_id = Number(fields.incident_id.value);
            incident.start_time = fields.start_time.value;
            incident.device_ids = Array.from(fields.device_ids.selectedOptions, option => Number(option.value));
            await request("/incidents", "POST", incident);
        }
        byId("incident-form-container").hidden = true;
        message("incidents-message", "Incident saved.");
        await loadIncidents();
    } catch (error) { message(byId("incident-form-container").hidden ? "incidents-message" : "incident-form-message", error.message, true); }
});

function updateImpactFields() {
    const incidentMode = byId("impact-mode").value === "incident";
    byId("impact-device-field").hidden = incidentMode;
    byId("impact-device").disabled = incidentMode;
    byId("impact-device").required = !incidentMode;
    byId("impact-incident-field").hidden = !incidentMode;
    byId("impact-incident").disabled = !incidentMode;
    byId("impact-incident").required = incidentMode;
}

async function analyzeImpact() {
    const byIncident = byId("impact-mode").value === "incident";
    const roots = byIncident ? affected.filter(link => link.incident_id === Number(byId("impact-incident").value)).map(link => link.device_id)
        : [Number(byId("impact-device").value)];
    byId("impact-result").replaceChildren();
    message("impact-message", "Analyzing…");
    try {
        if (!roots.length || roots.includes(0)) throw new Error("Select a device or an incident with affected devices.");
        const [dependencies, results] = await Promise.all([
            request("/dependencies"), Promise.all(roots.map(id => request("/incidents/impact/" + id)))
        ]);
        const direct = new Set(dependencies.filter(link => roots.includes(link.upstream_device_id) && !roots.includes(link.dependent_device_id)).map(link => link.dependent_device_id));
        const downstream = new Set(results.flatMap(result => result.affected_devices).filter(id => !roots.includes(id)));
        const indirect = Array.from(downstream).filter(id => !direct.has(id));
        const services = Array.from(new Set(results.flatMap(result => result.affected_services))).sort();
        showSummary("impact-result", [[byIncident ? "Incident affected devices" : "Failed device", roots.map(nameForDevice).join(", ")],
            ["Directly dependent devices", Array.from(direct).map(nameForDevice).join(", ") || "None"],
            ["Indirectly dependent devices", indirect.map(nameForDevice).join(", ") || "None"],
            ["Potentially affected services", services.join(", ") || "None"]]);
        message("impact-message");
    } catch (error) { message("impact-message", error.message, true); }
}

function analyzeIncident(id) {
    byId("impact-mode").value = "incident";
    updateImpactFields();
    byId("impact-incident").value = id;
    byId("impact-panel").scrollIntoView({ block: "nearest" });
    analyzeImpact();
}

byId("impact-mode").addEventListener("change", updateImpactFields);
byId("impact-form").addEventListener("submit", event => { event.preventDefault(); analyzeImpact(); });
byId("add-incident-btn").addEventListener("click", () => openIncident());
byId("cancel-incident-btn").addEventListener("click", () => { byId("incident-form-container").hidden = true; });
