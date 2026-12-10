import { byId, request, message, addRow, addActions, optionalText } from "./common.js";

const form = byId("site-form");
let editingSite = null;
let refreshDevices = null;

export async function loadSites(onChange = null) {
    if (onChange) refreshDevices = onChange;
    const sites = await request("/ui/sites");
    const table = byId("sites-table");
    table.replaceChildren();
    for (const site of sites) {
        const row = addRow(table, [site.site_id, site.building_name, site.floor, site.room]);
        addActions(row, [{ label: "Edit", run: () => openSite(site) }, { label: "Delete", run: () => deleteSite(site.site_id) }]);
    }
}

function openSite(site = null) {
    editingSite = site;
    form.reset();
    form.elements.site_id.disabled = site !== null;
    if (site) {
        for (const key of ["site_id", "building_name", "floor", "room"]) form.elements[key].value = site[key] ?? "";
    }
    message("site-message");
    form.hidden = false;
}

form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const fields = form.elements;
    const site = { building_name: fields.building_name.value.trim(), floor: optionalText(fields.floor.value), room: optionalText(fields.room.value) };
    try {
        if (editingSite) await request("/ui/sites/" + editingSite.site_id, "PUT", site);
        else {
            site.site_id = Number(fields.site_id.value);
            await request("/ui/sites", "POST", site);
        }
        form.hidden = true;
        message("site-message", "Site saved.");
        await loadSites();
        if (refreshDevices) await refreshDevices();
    } catch (error) { message("site-message", error.message, true); }
});

async function deleteSite(id) {
    if (!confirm("Delete site " + id + "?")) return;
    try {
        await request("/ui/sites/" + id, "DELETE");
        message("site-message", "Site deleted.");
        await loadSites();
        if (refreshDevices) await refreshDevices();
    } catch (error) { message("site-message", error.message, true); }
}

byId("add-site-btn").addEventListener("click", () => openSite());
byId("cancel-site-btn").addEventListener("click", () => { form.hidden = true; });
