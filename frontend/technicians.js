
import {
    byId,
    request,
    message,
    fillSelect,
    showSummary,
    addRow,
    dateText
} from "./common.js";

const form = byId("assignment-form");

let orders = [];


export async function loadTechnicians() {
    const workOrders = await request("/work-orders");
    const technicians = await request("/ui/technicians");

    orders = workOrders;

    fillSelect(
        form.elements.work_order_id,
        orders,
        "work_order_id",
        order => order.work_order_id + " — Incident " + order.incident_id
    );

    fillSelect(
        form.elements.technician_id,
        technicians,
        "technician_id",
        technician => technician.first_name + " " + technician.last_name
    );

    if (!form.elements.work_order_id.value && orders.length > 0) {
        form.elements.work_order_id.value = orders[0].work_order_id;
    }

    await loadAssignments();
}


async function loadAssignments() {
    const id = form.elements.work_order_id.value;

    const table = byId("assignments-table");
    const summary = byId("assignment-summary");

    table.replaceChildren();
    summary.replaceChildren();

    if (!id) {
        return;
    }

    try {
        const data = await request("/technicians/work-orders/" + id);

        if (id !== form.elements.work_order_id.value) {
            return;
        }

        const order = orders.find(
            item => item.work_order_id === Number(id)
        );

        showSummary("assignment-summary", [
            ["Work order", id],
            ["Incident", order?.incident_id],
            ["Priority", order?.priority],
            ["Status", data.status],
            ["Completed (UTC)", dateText(data.completed_at)]
        ]);

        for (const technician of data.technicians) {
            const fullName = technician.first_name + " " + technician.last_name;

            addRow(table, [
                technician.technician_id,
                fullName,
                technician.email
            ]);
        }

        if (data.technicians.length === 0) {
            addRow(table, [
                "—",
                "No technicians assigned",
                "—"
            ]);
        }

    } catch (error) {
        message("assignment-message", error.message, true);
    }
}


form.elements.work_order_id.addEventListener("change", loadAssignments);


form.addEventListener("submit", async function(event) {
    event.preventDefault();

    const workOrderId = Number(form.elements.work_order_id.value);
    const technicianId = Number(form.elements.technician_id.value);

    const assignment = {
        work_order_id: workOrderId,
        technician_id: technicianId
    };

    try {
        await request(
            "/technicians/assign",
            "POST",
            assignment
        );

        message("assignment-message", "Technician assigned.");

        await loadAssignments();

    } catch (error) {
        message("assignment-message", error.message, true);
    }
});
