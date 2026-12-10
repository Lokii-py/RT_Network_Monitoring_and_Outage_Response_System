
import {
    byId,
    request,
    addRow,
    dateText,
    rounded,
    showSummary,
    message
} from "./common.js";


export async function loadDashboard() {
    const data = await request("/dashboard");

    byId("total-devices").textContent = data.total_devices;
    byId("devices-up").textContent = data.devices_up;
    byId("devices-down").textContent = data.devices_down;
    byId("devices-degraded").textContent = data.devices_degraded;
    byId("active-incidents").textContent = data.active_incidents;
    byId("open-work-orders").textContent = data.open_work_orders;

    const currentTime = new Date().toLocaleTimeString();

    byId("dashboard-updated").textContent =
        "Last refreshed: " + currentTime;

    await loadRecentIncidents();
    await loadTrends();
}


async function loadRecentIncidents() {
    const incidents = await request("/incidents");

    const table = byId("recent-incidents");
    table.replaceChildren();

    const recentIncidents = incidents.slice(0, 5);

    for (const incident of recentIncidents) {
        addRow(table, [
            incident.incident_id,
            incident.description,
            incident.status,
            dateText(incident.start_time)
        ]);
    }
}


async function loadTrends() {
    const hours = byId("trend-hours").value;
    const metric = byId("trend-metric").value;

    try {
        const trends = await request(
            "/monitoring/trends?hours=" + hours
        );

        const stats = await request(
            "/monitoring/statistics?hours=" + hours
        );

        // Ignore old responses if the selection has changed.
        if (hours !== byId("trend-hours").value ||
            metric !== byId("trend-metric").value) {
            return;
        }

        drawTrend(trends, metric, Number(hours));

        let maximumLatency = "-";

        if (stats.maximum_latency_ms != null) {
            maximumLatency = stats.maximum_latency_ms + " ms";
        }

        showSummary("statistics", [
            ["Average latency", rounded(stats.average_latency_ms, " ms")],
            ["Maximum latency", maximumLatency],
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
    const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        tag
    );

    for (const [key, value] of Object.entries(attributes)) {
        element.setAttribute(key, value);
    }

    if (text !== null) {
        element.textContent = text;
    }

    chart.appendChild(element);

    return element;
}


function prepareTrendPoints(trends, metric, start, end) {
    const points = [];

    for (const row of trends) {
        if (row[metric] == null) {
            continue;
        }

        let timestamp = row.time;

        // Monitoring timestamps are stored in UTC.
        if (!timestamp.endsWith("Z") &&
            !/[+-]\d\d:\d\d$/.test(timestamp)) {
            timestamp = timestamp + "Z";
        }

        const time = Date.parse(timestamp);
        const value = Number(row[metric]);

        if (!Number.isFinite(time) ||
            !Number.isFinite(value)) {
            continue;
        }

        if (time < start || time > end) {
            continue;
        }

        points.push({
            time: time,
            value: value
        });
    }

    return points;
}


function drawTrend(trends, metric, hours) {
    const chart = byId("trend-chart");
    chart.replaceChildren();

    const hourMs = 3600000;

    const end = Math.floor(Date.now() / hourMs) * hourMs;
    const start = end - hours * hourMs;

    const points = prepareTrendPoints(
        trends,
        metric,
        start,
        end
    );

    if (points.length === 0) {
        message(
            "trend-message",
            "No observations in the selected time range."
        );
    } else {
        message("trend-message");
    }

    let maximum = 100;
    let unit = "%";

    if (metric === "average_latency_ms") {
        maximum = 10;
        unit = "ms";

        for (const point of points) {
            if (point.value > maximum) {
                maximum = point.value;
            }
        }
    }

    const left = 55;
    const right = 680;
    const top = 15;
    const bottom = 215;

    const width = right - left;
    const height = bottom - top;

    // Draw grid lines and axis labels.
    for (let i = 0; i <= 4; i++) {
        const y = bottom - i * height / 4;

        svgElement(chart, "line", {
            x1: left,
            y1: y,
            x2: right,
            y2: y,
            stroke: "#e5e7eb"
        });

        const valueLabel = Math.round(maximum * i / 4) + unit;

        svgElement(chart, "text", {
            x: left - 8,
            y: y + 4,
            "text-anchor": "end",
            fill: "#656e7a",
            "font-size": 11
        }, valueLabel);

        const time = start + i * (end - start) / 4;

        const timeLabel = new Date(time)
            .toISOString()
            .slice(5, 16)
            .replace("T", " ");

        let alignment = "middle";

        if (i === 0) {
            alignment = "start";
        } else if (i === 4) {
            alignment = "end";
        }

        svgElement(chart, "text", {
            x: left + i * width / 4,
            y: 237,
            "text-anchor": alignment,
            fill: "#656e7a",
            "font-size": 11
        }, timeLabel);
    }

    svgElement(chart, "text", {
        x: 365,
        y: 255,
        "text-anchor": "middle",
        fill: "#656e7a",
        "font-size": 11
    }, "Observation time (UTC)");

    let previous = null;

    // Draw the monitoring observations.
    for (const point of points) {
        const x = left +
            (point.time - start) / (end - start) * width;

        const y = bottom -
            point.value / maximum * height;

        // Connect consecutive hours only.
        if (previous !== null) {
            if (point.time - previous.time === hourMs) {
                svgElement(chart, "line", {
                    x1: previous.x,
                    y1: previous.y,
                    x2: x,
                    y2: y,
                    stroke: "#55748d",
                    "stroke-width": 2
                });
            }
        }

        const circle = svgElement(chart, "circle", {
            cx: x,
            cy: y,
            r: 3,
            fill: "#55748d"
        });

        const tooltip = new Date(point.time).toISOString() +
            ": " + point.value.toFixed(2) + " " + unit;

        svgElement(circle, "title", {}, tooltip);

        previous = {
            x: x,
            y: y,
            time: point.time
        };
    }
}


byId("trend-metric").addEventListener("change", loadTrends);

byId("trend-hours").addEventListener("change", loadTrends);
