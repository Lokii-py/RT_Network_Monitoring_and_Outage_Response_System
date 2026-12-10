import { byId, message } from "./common.js";
import { loadDashboard } from "./dashboard.js";
import { loadDevicesPage } from "./devices.js";
import { loadServices } from "./services.js";
import { loadIncidents } from "./incidents.js";
import { loadWorkOrders } from "./work_orders.js";
import { loadTechnicians } from "./technicians.js";

const pages = {
    dashboard: loadDashboard,
    devices: loadDevicesPage,
    services: loadServices,
    incidents: loadIncidents,
    "work-orders": loadWorkOrders,
    technicians: loadTechnicians
};
let currentPage = "dashboard";

async function showPage() {
    const requestedPage = location.hash.slice(1) || "dashboard";
    currentPage = Object.hasOwn(pages, requestedPage) ? requestedPage : "dashboard";
    for (const section of document.querySelectorAll(".page")) {
        section.hidden = section.id !== currentPage + "-page";
    }
    for (const link of document.querySelectorAll(".sidebar a")) {
        link.classList.toggle("active", link.dataset.page === currentPage);
    }
    message("page-message");
    const page = currentPage;
    try {
        await pages[page]();
    } catch (error) {
        if (currentPage === page) message("page-message", error.message, true);
    }
}

window.addEventListener("hashchange", showPage);
showPage();

// Refresh only the dashboard, so editing a form is never interrupted.
setInterval(async function() {
    if (currentPage !== "dashboard" || byId("dashboard-page").hidden) return;
    try { await loadDashboard(); }
    catch (error) { if (currentPage === "dashboard") message("page-message", error.message, true); }
}, 60000);
