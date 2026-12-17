export function diagnose(local, router, internet) {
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

export function placement(dbm) {
    if (dbm >= -67) return ["Strong", "var(--green)", "The signal is strong. Keep the receiver here."];
    if (dbm >= -75) return ["Fair", "#ffc478", "If the connection drops, try moving the receiver closer to the router or away from obstacles."];
    return ["Weak", "#ff887c", "Move the receiver closer to the router or access point. Check again after 15 seconds."];
}
