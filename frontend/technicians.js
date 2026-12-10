import {
    byId,
    request,
    message,
    fillSelect,
    showSummary,
    addRow,
    dateText,
    optionalText
} from "./common.js";

const form = byId("assignment-form");
const technicianForm = byId("technician-form");
const assignButton = byId("assign-technician-btn");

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


function updateAssignmentButton(status) {
    const rule = byId("assignment-rule");

    if (status === "OPEN" || status === "IN PROGRESS") {
        assignButton.disabled = false;
        rule.textContent = "";

    } else {
        assignButton.disabled = true;

        if (status === "COMPLETED") {
            rule.textContent =
                "Technicians cannot be assigned to completed work orders.";
        } else {
            rule.textContent = "";
        }
    }
}


async function loadAssignments() {
    const id = form.elements.work_order_id.value;

    const table = byId("assignments-table");
    const summary = byId("assignment-summary");

    table.replaceChildren();
    summary.replaceChildren();

    updateAssignmentButton(null);

    if (!id) {
        return;
    }

    try {
        const data = await request(
            "/technicians/work-orders/" + id
        );

        if (id !== form.elements.work_order_id.value) {
            return;
        }

        const order = orders.find(
            item => item.work_order_id === Number(id)
        );

        updateAssignmentButton(data.status);

        showSummary("assignment-summary", [
            ["Work order", id],
            ["Incident", order?.incident_id],
            ["Priority", order?.priority],
            ["Status", data.status],
            ["Completed (UTC)", dateText(data.completed_at)]
        ]);

        for (const technician of data.technicians) {
            const fullName = technician.first_name +
                " " + technician.last_name;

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
        if (id === form.elements.work_order_id.value) {
            message("assignment-message", error.message, true);
        }
    }
}


form.elements.work_order_id.addEventListener("change", function() {
    message("assignment-message");

    loadAssignments();
});


form.addEventListener("submit", async function(event) {
    event.preventDefault();

    if (assignButton.disabled) {
        return;
    }

    const assignment = {
        work_order_id: Number(form.elements.work_order_id.value),
        technician_id: Number(form.elements.technician_id.value)
    };

    assignButton.disabled = true;

    try {
        await request(
            "/technicians/assign",
            "POST",
            assignment
        );

        message("assignment-message", "Technician assigned.");

    } catch (error) {
        message("assignment-message", error.message, true);
    }

    await loadAssignments();
});


byId("add-technician-btn").addEventListener("click", function() {
    technicianForm.reset();

    message("technician-message");

    technicianForm.hidden = false;
});


byId("cancel-technician-btn").addEventListener("click", function() {
    technicianForm.hidden = true;
});


technicianForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const fields = technicianForm.elements;

    const technician = {
        technician_id: Number(fields.technician_id.value),
        first_name: fields.first_name.value.trim(),
        middle_name: optionalText(fields.middle_name.value),
        last_name: fields.last_name.value.trim(),
        email: fields.email.value.trim()
    };

    try {
        await request(
            "/technicians",
            "POST",
            technician
        );

        technicianForm.reset();
        technicianForm.hidden = true;

        message(
            "technician-message",
            "Technician registered successfully."
        );

        await loadTechnicians();

    } catch (error) {
        message("technician-message", error.message, true);
    }
});
