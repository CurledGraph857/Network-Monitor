const rows = [...document.querySelectorAll("[data-ping-url]")];
const samples = [];
const plot = document.querySelector(".plot");
const monitor = document.querySelector("#monitor");

async function ping(row) {
    try {
        const response = await fetch(row.dataset.pingUrl, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) return null;
        return await response.json();
    } catch {
        return null;
    }
}

function metric(name, value, colour = "") {
    const cell = document.querySelector('[data-metric="' + name + '"]');
    cell.textContent = value;
    cell.className = colour;
}

function labels(selector, values) {
    plot.querySelector(selector).replaceChildren(...values.map(value => {
        const span = document.createElement("span");
        span.textContent = value;
        return span;
    }));
}

function drawChart(now) {
    const step = Math.max(5, Math.ceil(Math.max(...samples.flatMap(s => s.values)) / 20) * 5);
    labels(".scale", [4, 3, 2, 1, 0].map(i => i * step + " ms"));
    labels(".times", [60, 45, 30, 15, 0].map(i => i ? "−" + i + "s" : "Now"));
    plot.querySelectorAll("path").forEach((path, index) => {
        let commands = "";
        let connected = false;
        for (const sample of samples) {
            const ms = sample.values[index];
            if (ms == null || now - sample.time > 60000) {
                connected = false;
                continue;
            }
            const x = 700 * (1 - (now - sample.time) / 60000);
            const y = 300 * (1 - ms / (step * 4));
            // A short round-capped segment makes isolated replies visible.
            commands += (connected ? "L" : "M") + x + " " + y + "h0.1";
            connected = true;
        }
        path.setAttribute("d", commands);
    });
    plot.setAttribute("aria-label", "Last minute of Google and Cloudflare latency. Latest readings: " +
        samples.at(-1).values.map(ms => ms == null ? "no reading" : ms + " ms").join(", "));
}

async function refreshPing() {
    const results = await Promise.all(rows.map(ping));
    const now = Date.now();
    const replies = results.filter(r => r?.online);
    const internet = results.filter((_, i) => !["local", "router"].includes(rows[i].dataset.target));
    const externalReplies = internet.filter(r => r?.online);
    const available = results.some(Boolean);
    rows.forEach((row, i) => {
        const result = results[i];
        if (["router", "local"].includes(row.dataset.target)) {
            row.querySelector(".address").textContent = result?.address ?? "—";
        }
        row.querySelector(".latency").textContent = result?.online ? result.latency + " ms" : "—";
        const status = row.querySelector(".status");
        status.textContent = !result ? "Unavailable" : result.online ? "Online" : "No reply";
        status.className = !result ? "status" : result.online ? "status online" : "status offline";
    });

    samples.push({
        time: now,
        values: results.slice(0, 2).map(r => r?.latency ?? null),
        sent: internet.filter(Boolean).length,
        received: externalReplies.length
    });
    if (samples.length > 12) samples.shift();
    const sent = samples.reduce((sum, s) => sum + s.sent, 0);
    const received = samples.reduce((sum, s) => sum + s.received, 0);
    const mean = externalReplies.reduce((sum, r) => sum + r.latency, 0) / externalReplies.length;
    const allOnline = replies.length === rows.length;
    metric("Average latency", externalReplies.length ? mean.toFixed(1) + " ms" : "—");
    metric("Packet loss", sent ? (100 * (sent - received) / sent).toFixed(1) + "%" : "—",
        sent && sent === received ? "online" : "");
    metric("Endpoints online", available ? replies.length + " / " + rows.length : "—");
    metric("Endpoint status", !available ? "Unavailable" : allOnline ? "Online" : replies.length ? "Partial" : "No reply",
        allOnline ? "online" : "");
    monitor.textContent = available ? "Live monitoring" : "Retrying…";
    monitor.className = available ? "status online" : "status";
    drawChart(now);
    setTimeout(refreshPing, 5000);
}

refreshPing();
