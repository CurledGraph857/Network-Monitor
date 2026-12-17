import { before, after, test } from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import assert from "node:assert/strict";

let app;
let base;
before(async () => {
    // Testing keeps the development-only LAN listener and certificate store disabled.
    app = spawn("dotnet", ["bin/Release/net10.0/Network Monitor.dll",
        "--urls", "http://127.0.0.1:0", "--environment", "Testing"], {
        stdio: ["ignore", "pipe", "inherit"],
        env: { ...process.env, ASPNETCORE_HTTPS_PORT: "", DeviceUrl: "" }
    });
    const output = createInterface({ input: app.stdout });
    for await (const line of output) {
        const match = line.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/);
        if (match) {
            base = match[1];
            break;
        }
    }
    assert.ok(base, "Build NetworkMonitor.sln in Release mode before testing");
}, { timeout: 20000 });

after(async () => {
    if (app?.pid && app.exitCode === null) {
        const stopped = once(app, "exit");
        app.kill();
        await stopped;
    }
});

test("dashboard serves five targets without a LAN link", async () => {
    const response = await fetch(base);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.equal(html.match(/data-ping-url=/g)?.length, 5);
    assert.doesNotMatch(html, /id="devices"/);
    assert.match(html, /type="module" src="\/js\/site.js/);
});

test("the monitor rejects destinations outside its fixed list", async () => {
    const response = await fetch(base + "/Network/GetPing?address=example.invalid");
    assert.equal(response.status, 400);
    assert.match(await response.text(), /Unknown monitor address/);
});

test("the desktop session list is empty and cannot be cached", async () => {
    const response = await fetch(base + "/Network/Devices");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await response.json(), []);
});

test("the desktop listener does not accept device probes", async () => {
    assert.equal((await fetch(base + "/probe")).status, 404);
});
