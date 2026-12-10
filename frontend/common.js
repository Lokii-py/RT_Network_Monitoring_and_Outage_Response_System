export function byId(id) {
    return document.getElementById(id);
}

export async function request(url, method = "GET", data = null) {
    const options = { method: method };
    if (data !== null) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify(data);
    }
    const response = await fetch(url, options);
    const result = await response.json().catch(() => null);
    if (!response.ok) {
        let detail = result?.detail;
        if (Array.isArray(detail)) {
            detail = detail.map(item => item.loc.join(".") + ": " + item.msg).join("; ");
        }
        throw new Error(typeof detail === "string" ? detail : "Request failed (" + response.status + ")");
    }
    return result;
}

export function message(id, text = "", error = false) {
    const element = byId(id);
    element.textContent = text;
    element.classList.toggle("error", error);
}

export function addRow(table, values) {
    const row = document.createElement("tr");
    for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "-";
        row.appendChild(cell);
    }
    table.appendChild(row);
    return row;
}

export function addActions(row, actions) {
    const cell = document.createElement("td");
    for (const action of actions) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "row-btn";
        if (action.label === "Delete") button.classList.add("delete-btn");
        button.textContent = action.label;
        button.addEventListener("click", action.run);
        cell.appendChild(button);
    }
    row.appendChild(cell);
}

export function fillSelect(select, items, valueKey, label) {
    const previous = select.value;
    select.replaceChildren();
    if (!select.multiple) select.add(new Option("Select…", ""));
    for (const item of items) {
        select.add(new Option(label(item), item[valueKey]));
    }
    if (Array.from(select.options).some(option => option.value === previous)) {
        select.value = previous;
    }
}

export function deviceLabel(device) {
    return device.device_id + " - " + (device.hostname || "Unnamed device");
}

export function dateText(value) {
    return value ? value.replace("T", " ").slice(0, 16) : "-";
}

export function nowUTC() {
    return new Date().toISOString().slice(0, 19);
}

export function optionalText(value) {
    return value.trim() || null;
}

export function rounded(value, suffix = "") {
    return value == null ? "-" : Number(value).toFixed(2) + suffix;
}

export function showSummary(id, entries) {
    const container = byId(id);
    container.replaceChildren();
    for (const [label, value] of entries) {
        const item = document.createElement("div");
        item.className = "summary-item";
        const title = document.createElement("span");
        title.textContent = label;
        const text = document.createElement("strong");
        text.textContent = value ?? "-";
        item.append(title, text);
        container.appendChild(item);
    }
}

export function statusClass(status) {
    if (["UP", "RESOLVED", "COMPLETED"].includes(status)) return "up";
    if (["DOWN", "OPEN"].includes(status)) return "down";
    if (["DEGRADED", "INVESTIGATING", "IN PROGRESS"].includes(status)) return "warning";
    return "";
}
