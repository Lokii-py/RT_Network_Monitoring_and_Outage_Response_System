import { byId, request, message, addRow, addActions, fillSelect, deviceLabel } from "./common.js";

const form = byId("service-form");
const assignment = byId("service-device-form");
let editingService = null;

export async function loadServices() {
    const [services, devices, links] = await Promise.all([
        request("/services"), request("/devices"), request("/ui/supports")
    ]);
    fillSelect(assignment.elements.service_id, services, "service_id", service => service.service_name);
    fillSelect(assignment.elements.device_id, devices, "device_id", deviceLabel);
    const names = new Map(devices.map(device => [device.device_id, deviceLabel(device)]));
    const table = byId("services-table");
    table.replaceChildren();
    for (const service of services) {
        const supporting = links.filter(link => link.service_id === service.service_id)
            .map(link => names.get(link.device_id)).join(", ");
        const row = addRow(table, [service.service_id, service.service_name, service.criticality_level, supporting || "None"]);
        addActions(row, [{ label: "Edit", run: () => openServiceForm(service) },
            { label: "Delete", run: () => deleteService(service.service_id) }]);
    }
}

function openServiceForm(service = null) {
    form.reset();
    editingService = service;
    form.elements.service_id.disabled = service !== null;
    byId("service-form-title").textContent = service ? "Edit Service" : "Add Service";
    if (service) {
        for (const key of ["service_id", "service_name", "criticality_level"]) form.elements[key].value = service[key];
    }
    message("service-form-message");
    byId("service-form-container").hidden = false;
    byId("service-form-container").scrollIntoView({ block: "nearest" });
}

form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const service = {
        service_name: form.elements.service_name.value.trim(),
        criticality_level: Number(form.elements.criticality_level.value)
    };
    try {
        if (editingService) await request("/services/" + editingService.service_id, "PUT", service);
        else {
            service.service_id = Number(form.elements.service_id.value);
            await request("/services", "POST", service);
        }
        byId("service-form-container").hidden = true;
        message("services-message", "Service saved.");
        await loadServices();
    } catch (error) {
        message(byId("service-form-container").hidden ? "services-message" : "service-form-message", error.message, true);
    }
});

async function deleteService(id) {
    if (!confirm("Delete this service and its device associations?")) return;
    try {
        await request("/services/" + id, "DELETE");
        byId("service-form-container").hidden = true;
        message("services-message", "Service deleted.");
        await loadServices();
    } catch (error) { message("services-message", error.message, true); }
}

assignment.addEventListener("submit", async function(event) {
    event.preventDefault();
    try {
        await request("/services/" + assignment.elements.service_id.value + "/devices", "POST", {
            device_id: Number(assignment.elements.device_id.value)
        });
        message("service-device-message", "Device assigned to service.");
        await loadServices();
    } catch (error) { message("service-device-message", error.message, true); }
});

byId("add-service-btn").addEventListener("click", () => openServiceForm());
byId("cancel-service-btn").addEventListener("click", () => { byId("service-form-container").hidden = true; });
