import { byId, request, message, fillSelect, deviceLabel, addRow } from "./common.js";

const form = byId("dependency-form");

export async function loadDependencies() {
    const [devices, dependencies] = await Promise.all([request("/devices"), request("/dependencies")]);
    fillSelect(form.elements.dependent_device_id, devices, "device_id", deviceLabel);
    fillSelect(form.elements.upstream_device_id, devices, "device_id", deviceLabel);
    const table = byId("dependency-table");
    table.replaceChildren();
    const names = new Map(devices.map(device => [device.device_id, deviceLabel(device)]));
    for (const dependency of dependencies) {
        addRow(table, [names.get(dependency.dependent_device_id), names.get(dependency.upstream_device_id)]);
    }
}

form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const dependent = Number(form.elements.dependent_device_id.value);
    const upstream = Number(form.elements.upstream_device_id.value);
    try {
        if (dependent === upstream) throw new Error("Select two different devices.");
        await request("/dependencies", "POST", { dependent_device_id: dependent, upstream_device_id: upstream });
        message("dependency-message", "Dependency created.");
        await loadDependencies();
    } catch (error) {
        message("dependency-message", error.message, true);
    }
});
