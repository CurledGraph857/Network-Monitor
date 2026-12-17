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

function diagnose(local, router, internet) {
    const reachable = internet.some(r => r?.online);
    const externalDown = internet.every(r => r?.online === false);
    if (!local && !router && !internet.some(Boolean)) {
        return ["unknown", "Monitoring unavailable", "No checks returned results. Check that Network Monitor is running and this page can reach it."];
    }
    if (!local?.online && !router?.online && externalDown) {
        return ["error", "Possible local device issue", "The monitoring computer could not confirm its own address or reach the network. Check its Wi-Fi or Ethernet connection and IP settings."];
    }
    if (local?.online && !router?.online && externalDown) {
        return ["error", "Possible router or local link issue", "The computer responded, but the gateway could not be confirmed and all three internet pings failed. Check the Wi-Fi signal, Ethernet cable and router power."];
    }
    if (router?.online && externalDown) {
        return ["error", "Possible internet connection issue", "The router responded, but all three internet pings failed. Check the router’s internet status and try a website. Ping traffic may be filtered."];
    }
    if (reachable && !router?.online) {
        return ["warning", "Router check inconclusive", "An internet target replied. The gateway may block pings or be unavailable for detection. Check the gateway address before troubleshooting the router."];
    }
    if (!local?.online && (reachable || router?.online)) {
        return ["warning", "Local device check inconclusive", "Other targets replied. Check the monitoring computer’s IP address and whether it allows ping replies."];
    }
    if (!local || !router || internet.includes(null)) {
        return ["unknown", "Incomplete checks", "Some measurements are unavailable. Wait for the next check before drawing conclusions."];
    }
    if (!internet.every(r => r.online)) {
        return ["warning", "Some internet targets did not reply", "The local device, router and at least one internet target replied. Check the endpoint table for missed replies."];
    }
    return ["ok", "All five targets responded", "The local device, router and three internet targets replied to the latest ping check."];
}

function showDiagnosis([state, title, detail]) {
    const panel = document.querySelector("#diagnosis");
    if (panel.querySelector("h2").textContent === title) return;
    panel.dataset.state = state;
    panel.querySelector("h2").textContent = title;
    panel.querySelector("p").textContent = detail;
}

async function refreshPing() {
    const results = await Promise.all(rows.map(ping));
    const now = Date.now();
    const replies = results.filter(r => r?.online);
    const internet = results.filter((_, i) => !["local", "router"].includes(rows[i].dataset.target));
    const externalReplies = internet.filter(r => r?.online);
    const targets = Object.fromEntries(rows.map((row, i) => [row.dataset.target, results[i]]));
    showDiagnosis(diagnose(targets.local, targets.router, internet));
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

const wifi = document.querySelector("#wifi");
const signals = [];
const wifiMessages = {
    other: "The active connection uses Ethernet or another non-Wi-Fi adapter.",
    disconnected: "No active IPv4 route. Connect the monitoring computer to Wi-Fi.",
    unsupported: "Signal readings require a Windows computer with Wi-Fi.",
    denied: "Windows denied Wi-Fi access. Check location permissions on the monitoring computer.",
    unavailable: "No signal reading from the monitoring computer. Check its Wi-Fi connection."
};

function placement(dbm) {
    if (dbm >= -67) return ["Strong", "var(--green)", "The signal is strong. Keep the receiver here."];
    if (dbm >= -75) return ["Fair", "#ffc478", "If the connection drops, try moving the receiver closer to the router or away from obstacles."];
    return ["Weak", "#ff887c", "Move the receiver closer to the router or access point. Check again after 15 seconds."];
}

function displayWifi({ state, dbm }) {
    const meter = wifi.querySelector("meter");
    const reading = wifi.querySelector("#reading");
    const advice = wifi.querySelector("p");
    meter.hidden = state !== "connected" || !Number.isFinite(dbm);
    let message;
    if (meter.hidden) {
        signals.length = 0;
        reading.textContent = "—";
        message = wifiMessages[state] ?? wifiMessages.unavailable;
    } else {
        signals.push(dbm);
        if (signals.length > 3) signals.shift();
        const median = [...signals].sort((a, b) => a - b)[Math.floor(signals.length / 2)];
        const [quality, colour, tip] = placement(median);
        wifi.style.setProperty("--signal", colour);
        meter.value = dbm;
        meter.setAttribute("aria-valuetext", dbm + " dBm");
        reading.textContent = quality + " · " + dbm + " dBm";
        message = "Monitoring computer · " + (signals.length < 3
            ? "Collecting three readings for placement advice…" : tip);
    }
    if (advice.textContent !== message) advice.textContent = message;
}

async function refreshWifi() {
    try {
        const response = await fetch(wifi.dataset.url, { signal: AbortSignal.timeout(4500) });
        displayWifi(response.ok ? await response.json() : { state: "unavailable" });
    } catch {
        displayWifi({ state: "unavailable" });
    } finally {
        setTimeout(refreshWifi, 5000);
    }
}

refreshWifi();

const devices = document.querySelector("#devices");
async function refreshDevices() {
    const body = devices.querySelector("tbody");
    try {
        const response = await fetch(devices.dataset.url, {signal: AbortSignal.timeout(4500)});
        if (!response.ok) throw new Error();
        const list = await response.json();
        body.replaceChildren();
        for (const device of list) {
            const row = body.insertRow();
            row.insertCell().textContent = device.address + " · " + device.session;
            row.insertCell().textContent = device.average == null ? "—" : device.average + " ms";
            row.insertCell().textContent = device.failed + " / " + device.total;
            const status = row.insertCell();
            status.textContent = device.age >= 15 ? "Inactive · " + device.age + "s" :
                device.age >= 6 ? "Waiting" : !device.total ? "Checking" :
                device.failed ? "Missed checks" : "Online";
            if (status.textContent === "Online") status.className = "online";
        }
        if (!list.length) deviceMessage(body, "Waiting for a device to connect…");
    } catch {
        body.replaceChildren();
        deviceMessage(body, "Device list unavailable. Retrying…");
    } finally {
        setTimeout(refreshDevices, 3000);
    }
}
function deviceMessage(body, message) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 4;
    cell.textContent = message;
}
if (devices) refreshDevices();
