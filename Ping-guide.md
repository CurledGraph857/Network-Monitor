# How a measurement reaches the dashboard

Start the application using the [setup guide](docs/setup.md). Open the browser developer tools, select **Network** and filter for `GetPing`. One completed monitoring round contains five requests.

## 1. Razor supplies the destinations

[The view](Views/Home/Index.cshtml) loops through the targets and generates a URL for each row with `Url.Action`. The browser receives a table with a `data-target` and a `data-ping-url` on each row. The two local targets use the names `local` and `router`, so the source contains no installation-specific addresses.

## 2. ASP.NET performs the ping

[Program.cs](Program.cs) registers MVC and maps controller routes. [NetworkController.GetPing](Controllers/NetworkController.cs) accepts the two names or one of three fixed external addresses. Other destinations return HTTP 400.

For a local target, a UDP socket selects the active route without sending a datagram. The controller reads the selected IPv4 address or the corresponding adapter’s first IPv4 gateway. A VPN can change this selection.

```csharp
var reply = await ping.SendPingAsync(address, 1000);
bool online = reply.Status == IPStatus.Success;
long? latency = online ? reply.RoundtripTime : null;
return Json(new { address, online, latency });
```

The timeout is in milliseconds. Awaiting the result lets the server handle other requests. The nullable latency preserves the difference between a genuine zero and a missing measurement. The controller disposes the ping object when the request finishes.

| Example outcome | HTTP | Dashboard behaviour |
| --- | --- | --- |
| Echo reply in 14 ms | 200 | Online, 14 ms |
| Echo request times out | 200 | No reply, counted as a missed ping |
| Missing IPv4 route or ping operation error | 503 | Unavailable, excluded from the packet-loss denominator |

## 3. JavaScript updates the display

[refreshPing](wwwroot/js/site.js) requests all five targets concurrently. Each fetch has a five-second browser deadline. The next round starts five seconds after the previous round finishes.

- **Average latency** uses the latest successful external replies. For example, 12 ms, 18 ms and a timeout produce a 15 ms average.
- **Packet loss** divides missed external replies by completed external checks over up to 12 rounds. The same three results give 33.3% loss if they are the only samples.
- **Endpoints online** includes the two local checks. The chart plots Google and Cloudflare and leaves gaps for missing values.
- **Diagnosis** uses the latest combination of local, gateway and external results. [Decision rules](wwwroot/js/diagnostics.js) and [test cases](tests/diagnostics.test.mjs) show how the dashboard handles uncertain results.

## 4. The Wi-Fi reading follows a separate path

The Wi-Fi endpoint calls [WifiSignal.Read](Controllers/WifiSignal.cs) for the active Windows wireless adapter. The card shows the latest dBm reading. The advice uses the median of three samples. A median of −67 dBm or higher is strong, −68 through −75 is fair and anything lower is weak. These are placement heuristics.

## 5. A second browser measures its own path

[The device page](wwwroot/phone.html) times a same-origin HTTPS request to `/probe`. It keeps up to 20 results. Jitter is the mean absolute difference between successive successful timings. The next request reports the previous window’s summary in headers, so the PC display can lag by a check.

[DeviceSessions](DeviceSessions.cs) groups reports by source IP and tab ID. The desktop polls the list every three seconds. A quiet tab can indicate a locked phone, a closed page or a lost connection. See the [security policy](SECURITY.md) for retention and access limits.
