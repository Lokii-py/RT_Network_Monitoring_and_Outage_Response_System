
import {
    byId,
    request,
    message,
    addRow,
    addActions,
    fillSelect,
    dateText,
    nowUTC,
    statusClass
} from "./common.js";

const form = byId("order-form");

let editingOrder = null;


export async function loadWorkOrders() {
    const orders = await request("/work-orders");
    const incidents = await request("/incidents");
    const assignments = await request("/ui/assignments");

    fillSelect(
        form.elements.incident_id,
        incidents,
        "incident_id",
        incident => incident.incident_id + " — " + incident.description
    );

    const table = byId("orders-table");
    table.replaceChildren();

    for (const order of orders) {
        const assignedStaff = [];

        for (const assignment of assignments) {
            if (assignment.work_order_id === order.work_order_id) {
                const fullName = assignment.first_name + " " + assignment.last_name;
                assignedStaff.push(fullName);
            }
        }

        const staff = assignedStaff.join(", ");

        const row = addRow(table, [
            order.work_order_id,
            order.incident_id,
            order.description,
            order.priority,
            order.status,
            dateText(order.completed_at),
            staff || "Unassigned"
        ]);

        row.cells[4].className = statusClass(order.status);

        addActions(row, [
            {
                label: "Edit",
                run: () => openOrder(order)
            }
        ]);
    }
}


function openOrder(order = null) {
    form.reset();
    editingOrder = order;

    const fields = form.elements;

    if (order !== null) {
        fields.work_order_id.disabled = true;
        fields.incident_id.disabled = true;
        fields.created_at.disabled = true;

        byId("order-form-title").textContent = "Edit Work Order";

        fields.work_order_id.value = order.work_order_id;
        fields.incident_id.value = order.incident_id;
        fields.priority.value = order.priority ?? "";
        fields.status.value = order.status ?? "";
        fields.description.value = order.description ?? "";

        fields.created_at.value = order.created_at?.slice(0, 19) || "";
        fields.completed_at.value = order.completed_at?.slice(0, 19) || "";

    } else {
        fields.work_order_id.disabled = false;
        fields.incident_id.disabled = false;
        fields.created_at.disabled = false;

        byId("order-form-title").textContent = "Create Work Order";

        fields.created_at.value = nowUTC();
    }

    updateOrderFields();

    message("order-form-message");

    const container = byId("order-form-container");
    container.hidden = false;
    container.scrollIntoView({ block: "nearest" });
}


function updateOrderFields() {
    const fields = form.elements;

    if (fields.status.value === "COMPLETED") {
        byId("order-end-field").hidden = false;
        fields.completed_at.required = true;

        if (!fields.completed_at.value) {
            fields.completed_at.value = nowUTC();
        }

    } else {
        byId("order-end-field").hidden = true;
        fields.completed_at.required = false;
    }
}


form.elements.status.addEventListener("change", updateOrderFields);


form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const fields = form.elements;

    const order = {
        priority: Number(fields.priority.value),
        status: fields.status.value,
        description: fields.description.value.trim(),
        completed_at: null
    };

    if (fields.status.value === "COMPLETED") {
        order.completed_at = fields.completed_at.value;
    }

    try {
        if (order.completed_at &&
            order.completed_at < fields.created_at.value) {
            throw new Error(
                "Completion time must not precede creation time."
            );
        }

        if (editingOrder !== null) {
            await request(
                "/work-orders/" + editingOrder.work_order_id,
                "PUT",
                order
            );

        } else {
            order.work_order_id = Number(fields.work_order_id.value);
            order.incident_id = Number(fields.incident_id.value);
            order.created_at = fields.created_at.value;

            await request("/work-orders", "POST", order);
        }

        byId("order-form-container").hidden = true;

        message("orders-message", "Work order saved.");

        await loadWorkOrders();

    } catch (error) {
        if (byId("order-form-container").hidden) {
            message("orders-message", error.message, true);
        } else {
            message("order-form-message", error.message, true);
        }
    }
});


byId("add-order-btn").addEventListener("click", function() {
    openOrder();
});


byId("cancel-order-btn").addEventListener("click", function() {
    byId("order-form-container").hidden = true;
});
