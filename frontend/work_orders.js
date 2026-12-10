import { byId, request, message, addRow, addActions, fillSelect, dateText, nowUTC, statusClass } from "./common.js";

const form = byId("order-form");
let editingOrder = null;

export async function loadWorkOrders() {
    const [orders, incidents, assignments] = await Promise.all([request("/work-orders"), request("/incidents"), request("/ui/assignments")]);
    fillSelect(form.elements.incident_id, incidents, "incident_id", incident => incident.incident_id + " — " + incident.description);
    const table = byId("orders-table");
    table.replaceChildren();
    for (const order of orders) {
        const staff = assignments.filter(item => item.work_order_id === order.work_order_id).map(item => item.first_name + " " + item.last_name).join(", ");
        const row = addRow(table, [order.work_order_id, order.incident_id, order.description, order.priority, order.status, dateText(order.completed_at), staff || "Unassigned"]);
        row.cells[4].className = statusClass(order.status);
        addActions(row, [{ label: "Edit", run: () => openOrder(order) }]);
    }
}

function openOrder(order = null) {
    form.reset();
    editingOrder = order;
    const fields = form.elements;
    fields.work_order_id.disabled = order !== null;
    fields.incident_id.disabled = order !== null;
    fields.created_at.disabled = order !== null;
    byId("order-form-title").textContent = order ? "Edit Work Order" : "Create Work Order";
    if (order) {
        for (const key of ["work_order_id", "incident_id", "priority", "status", "description"]) fields[key].value = order[key] ?? "";
        fields.created_at.value = order.created_at?.slice(0, 19) || "";
        fields.completed_at.value = order.completed_at?.slice(0, 19) || "";
    } else fields.created_at.value = nowUTC();
    updateOrderFields();
    message("order-form-message");
    byId("order-form-container").hidden = false;
    byId("order-form-container").scrollIntoView({ block: "nearest" });
}

function updateOrderFields() {
    const completed = form.elements.status.value === "COMPLETED";
    byId("order-end-field").hidden = !completed;
    form.elements.completed_at.required = completed;
    if (completed && !form.elements.completed_at.value) form.elements.completed_at.value = nowUTC();
}

form.elements.status.addEventListener("change", updateOrderFields);
form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const fields = form.elements;
    const order = { priority: Number(fields.priority.value), status: fields.status.value, description: fields.description.value.trim(),
        completed_at: fields.status.value === "COMPLETED" ? fields.completed_at.value : null };
    try {
        if (order.completed_at && order.completed_at < fields.created_at.value) throw new Error("Completion time must not precede creation time.");
        if (editingOrder) await request("/work-orders/" + editingOrder.work_order_id, "PUT", order);
        else {
            order.work_order_id = Number(fields.work_order_id.value);
            order.incident_id = Number(fields.incident_id.value);
            order.created_at = fields.created_at.value;
            await request("/work-orders", "POST", order);
        }
        byId("order-form-container").hidden = true;
        message("orders-message", "Work order saved.");
        await loadWorkOrders();
    } catch (error) { message(byId("order-form-container").hidden ? "orders-message" : "order-form-message", error.message, true); }
});

byId("add-order-btn").addEventListener("click", () => openOrder());
byId("cancel-order-btn").addEventListener("click", () => { byId("order-form-container").hidden = true; });
