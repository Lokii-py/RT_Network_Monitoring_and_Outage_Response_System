import { byId, request, addRow, dateText, rounded, showSummary, message } from "./common.js";

export async function loadDashboard() {
    const data = await request("/dashboard");
    byId("total-devices").textContent = data.total_devices;
    byId("devices-up").textContent = data.devices_up;
    byId("devices-down").textContent = data.devices_down;
    byId("devices-degraded").textContent = data.devices_degraded;
    byId("active-incidents").textContent = data.active_incidents;
    byId("open-work-orders").textContent = data.open_work_orders;
    byId("dashboard-updated").textContent = "Last refreshed: " + new Date().toLocaleTimeString();

    const incidents = await request("/incidents");
    const table = byId("recent-incidents");
    table.replaceChildren();
    for (const incident of incidents.slice(0, 5)) {
        addRow(table, [incident.incident_id, incident.description, incident.status, dateText(incident.start_time)]);
    }
    await loadTrends();
}

async function loadTrends() {
    const hours = byId("trend-hours").value;
    const metric = byId("trend-metric").value;
    try {
        const [trends, stats] = await Promise.all([
            request("/monitoring/trends?hours=" + hours),
            request("/monitoring/statistics?hours=" + hours)
        ]);
        // Ignore a response if the user has already changed the selection.
        if (hours !== byId("trend-hours").value || metric !== byId("trend-metric").value) return;
        drawTrend(trends, metric, Number(hours));
        showSummary("statistics", [
            ["Average latency", rounded(stats.average_latency_ms, " ms")],
            ["Maximum latency", stats.maximum_latency_ms == null ? "—" : stats.maximum_latency_ms + " ms"],
            ["Average packet loss", rounded(stats.average_packet_loss_pct, "%")],
            ["Incidents", stats.incident_count]
        ]);
    } catch (error) {
        byId("trend-chart").replaceChildren();
        byId("statistics").replaceChildren();
        message("trend-message", error.message, true);
    }
}

function svgElement(chart, tag, attributes, text = null) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) {
        element.setAttribute(key, value);
    }
    if (text !== null) element.textContent = text;
    chart.appendChild(element);
    return element;
}

function drawTrend(trends, metric, hours) {
    const chart = byId("trend-chart");
    chart.replaceChildren();
    const hourMs = 3600000;
    const end = Math.floor(Date.now() / hourMs) * hourMs;
    const start = end - hours * hourMs;
    const points = trends.filter(row => row[metric] != null).map(row => ({
        // The emulator stores UTC timestamps in PostgreSQL TIMESTAMP columns.
        time: Date.parse(row.time.endsWith("Z") || /[+-]\d\d:\d\d$/.test(row.time) ? row.time : row.time + "Z"),
        value: Number(row[metric])
    })).filter(point => Number.isFinite(point.time) && Number.isFinite(point.value) && point.time >= start && point.time <= end);
    message("trend-message", points.length ? "" : "No observations in the selected time range.");
    const max = metric === "average_latency_ms" ? Math.max(10, ...points.map(p => p.value)) : 100;
    const left = 55, right = 680, top = 15, bottom = 215;
    const unit = metric === "average_latency_ms" ? "ms" : "%";
    for (let i = 0; i <= 4; i++) {
        const y = bottom - i * (bottom - top) / 4;
        svgElement(chart, "line", { x1: left, y1: y, x2: right, y2: y, stroke: "#e5e7eb" });
        svgElement(chart, "text", { x: left - 8, y: y + 4, "text-anchor": "end", fill: "#656e7a", "font-size": 11 }, Math.round(max * i / 4) + unit);
        const time = start + i * (end - start) / 4;
        const label = new Date(time).toISOString().slice(5, 16).replace("T", " ");
        svgElement(chart, "text", { x: left + i * (right - left) / 4, y: 237, "text-anchor": i === 0 ? "start" : i === 4 ? "end" : "middle", fill: "#656e7a", "font-size": 11 }, label);
    }
    svgElement(chart, "text", { x: 365, y: 255, "text-anchor": "middle", fill: "#656e7a", "font-size": 11 }, "Observation time (UTC)");
    let previous = null;
    for (const point of points) {
        const x = left + (point.time - start) / (end - start) * (right - left);
        const y = bottom - point.value / max * (bottom - top);
        if (previous && point.time - previous.time === hourMs) {
            svgElement(chart, "line", { x1: previous.x, y1: previous.y, x2: x, y2: y, stroke: "#55748d", "stroke-width": 2 });
        }
        const circle = svgElement(chart, "circle", { cx: x, cy: y, r: 3, fill: "#55748d" });
        svgElement(circle, "title", {}, new Date(point.time).toISOString() + ": " + point.value.toFixed(2) + " " + unit);
        previous = { x, y, time: point.time };
    }
}

byId("trend-metric").addEventListener("change", loadTrends);
byId("trend-hours").addEventListener("change", loadTrends);
