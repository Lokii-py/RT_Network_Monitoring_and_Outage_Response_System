
import {
    byId,
    request,
    message,
    addRow,
    addActions,
    fillSelect,
    deviceLabel
} from "./common.js";

const form = byId("service-form");
const assignment = byId("service-device-form");

let editingService = null;


export async function loadServices() {
    const services = await request("/services");
    const devices = await request("/devices");
    const links = await request("/ui/supports");

    fillSelect(
        assignment.elements.service_id,
        services,
        "service_id",
        service => service.service_name
    );

    fillSelect(
        assignment.elements.device_id,
        devices,
        "device_id",
        deviceLabel
    );

    const names = new Map();

    for (const device of devices) {
        names.set(device.device_id, deviceLabel(device));
    }

    const table = byId("services-table");
    table.replaceChildren();

    for (const service of services) {
        const supportingDevices = [];

        for (const link of links) {
            if (link.service_id === service.service_id) {
                const name = names.get(link.device_id);
                supportingDevices.push(name);
            }
        }

        const supporting = supportingDevices.join(", ");

        const row = addRow(table, [
            service.service_id,
            service.service_name,
            service.criticality_level,
            supporting || "None"
        ]);

        addActions(row, [
            {
                label: "Edit",
                run: () => openServiceForm(service)
            },
            {
                label: "Delete",
                run: () => deleteService(service.service_id)
            }
        ]);
    }
}


function openServiceForm(service = null) {
    form.reset();
    editingService = service;

    if (service !== null) {
        form.elements.service_id.disabled = true;

        byId("service-form-title").textContent = "Edit Service";

        form.elements.service_id.value = service.service_id;
        form.elements.service_name.value = service.service_name;
        form.elements.criticality_level.value = service.criticality_level;
    } else {
        form.elements.service_id.disabled = false;

        byId("service-form-title").textContent = "Add Service";
    }

    message("service-form-message");

    const container = byId("service-form-container");
    container.hidden = false;
    container.scrollIntoView({ block: "nearest" });
}


form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const service = {
        service_name: form.elements.service_name.value.trim(),
        criticality_level: Number(form.elements.criticality_level.value)
    };

    try {
        if (editingService !== null) {
            await request(
                "/services/" + editingService.service_id,
                "PUT",
                service
            );
        } else {
            service.service_id = Number(form.elements.service_id.value);

            await request("/services", "POST", service);
        }

        byId("service-form-container").hidden = true;

        message("services-message", "Service saved.");

        await loadServices();

    } catch (error) {
        if (byId("service-form-container").hidden) {
            message("services-message", error.message, true);
        } else {
            message("service-form-message", error.message, true);
        }
    }
});


async function deleteService(id) {
    const confirmed = confirm(
        "Delete this service and its device associations?"
    );

    if (!confirmed) {
        return;
    }

    try {
        await request("/services/" + id, "DELETE");

        byId("service-form-container").hidden = true;

        message("services-message", "Service deleted.");

        await loadServices();

    } catch (error) {
        message("services-message", error.message, true);
    }
}


assignment.addEventListener("submit", async function(event) {
    event.preventDefault();

    const serviceId = assignment.elements.service_id.value;
    const deviceId = Number(assignment.elements.device_id.value);

    const data = {
        device_id: deviceId
    };

    try {
        await request(
            "/services/" + serviceId + "/devices",
            "POST",
            data
        );

        message("service-device-message", "Device assigned to service.");

        await loadServices();

    } catch (error) {
        message("service-device-message", error.message, true);
    }
});


byId("add-service-btn").addEventListener("click", function() {
    openServiceForm();
});


byId("cancel-service-btn").addEventListener("click", function() {
    byId("service-form-container").hidden = true;
});
