const row = document.querySelector('[data-ping-url]:not([data-ping-url=""])');
const latency = row.querySelector(".latency");
const statusLabel = row.querySelector(".status");

async function refreshPing() {
    try {
        const response = await fetch(row.dataset.pingUrl, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) throw new Error("Ping request failed");
        const result = await response.json();
        latency.textContent = result.online ? result.latency + " ms" : "—";
        statusLabel.textContent = result.online ? "Online" : "No reply";
        statusLabel.className = result.online ? "status online" : "status offline";
    } catch {
        latency.textContent = "—";
        statusLabel.textContent = "Unavailable";
        statusLabel.className = "status";
    } finally {
        setTimeout(refreshPing, 5000);
    }
}

refreshPing();
