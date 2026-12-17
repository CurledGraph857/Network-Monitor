import { test } from "node:test";
import assert from "node:assert/strict";
import { diagnose, placement } from "../wwwroot/js/diagnostics.js";

// Positions represent the PC, gateway, Google, Cloudflare and Quad9.
// A missed reply (0) is different from an unavailable check (?).
for (const [pattern, expectedState, expectedText] of [
    ["11111", "ok", "All five"],
    ["00000", "error", "local device"],
    ["10000", "error", "router or local link"],
    ["11000", "error", "internet connection"],
    ["10111", "warning", "Router check inconclusive"],
    ["01111", "warning", "Local device check inconclusive"],
    ["11100", "warning", "Some internet targets"],
    ["?????", "unknown", "Monitoring unavailable"],
    ["11?00", "unknown", "Incomplete checks"],
    ["11?11", "unknown", "Incomplete checks"]
]) {
    test(pattern + " — " + expectedText, () => {
        const [pc, gateway, ...external] = [...pattern].map(value =>
            value === "?" ? null : { online: value === "1" });
        const [state, title, advice] = diagnose(pc, gateway, external);
        assert.equal(state, expectedState);
        assert.ok(title.includes(expectedText), title);
        assert.ok(advice.length > 0);
    });
}

for (const [dbm, quality] of [[-67, "Strong"], [-68, "Fair"], [-75, "Fair"], [-76, "Weak"]]) {
    test(dbm + " dBm is " + quality, () => {
        assert.equal(placement(dbm)[0], quality);
    });
}
