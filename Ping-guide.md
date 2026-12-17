# How a ping reaches the dashboard

Open the dashboard with F5. In the browser developer tools, open Network and filter for GetPing. Each request corresponds to one ICMP echo attempt from the ASP.NET machine. A successful example is `{"address":"8.8.8.8","online":true,"latency":14}`. A timeout can return `{"address":"8.8.8.8","online":false,"latency":null}`. No reply does not prove a host is down. A firewall may filter ICMP. This checks reachability, not DNS resolution.

## Existing wiring in Program.cs

- `AddControllersWithViews()` registers MVC so it can render Razor HTML and serialize JSON.
- `MapControllers()` enables the routes declared on the actions. HomeController.Index serves / and NetworkController.GetPing serves /Network/GetPing.
- `MapStaticAssets()` makes the JavaScript file available to the browser.

## Controllers/NetworkController.cs

The controller performs one check on demand. No background worker runs when the dashboard is closed. Each open tab polls separately.

1. `using Microsoft.AspNetCore.Mvc;` — Imports MVC types for routing and responses.

2. `using System.Net.NetworkInformation;` — Imports Ping, IPStatus and PingException for ICMP checks.

4. `namespace Network_Monitor.Controllers;` — Groups this class with the other controllers.

6. `public class NetworkController : Controller` — MVC recognises the controller name. Inheriting Controller supplies Json and Problem.

7. `{` — Starts the controller.

8. `[HttpGet("/Network/GetPing")]` — Maps a GET request to a fixed path so MapControllers can find it.

9. `[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]` — Prevents caches from reusing an old measurement.

10. `public async Task<IActionResult> GetPing()` — Defines an asynchronous action. IActionResult allows either data or an error response.

11. `{` — Starts the action.

12. `const string address = "8.8.8.8";` — Fixes the destination so callers cannot choose arbitrary hosts.

13. `using var ping = new Ping();` — Creates one ping object per request and disposes it when the action exits.

14. `try` — Allows local ping errors to be handled separately from unanswered packets.

15. `{` — Starts the protected code.

16. `var reply = await ping.SendPingAsync(address, 1000);` — Sends one echo request with a 1,000 ms reply timeout. Await lets the request wait without occupying a thread.

17. `bool online = reply.Status == IPStatus.Success;` — Only a successful echo counts as online.

18. `long? latency = online ? reply.RoundtripTime : null;` — The question mark allows null. Use measured milliseconds on success and null otherwise so missing data never looks like zero latency.

19. `return Json(new { address, online, latency });` — Serializes these three named values as JSON for JavaScript.

20. `}` — Ends the protected code.

21. `catch (PingException)` — Handles failures of the ping operation itself.

22. `{` — Starts the error handler.

23. `return Problem("The server could not perform the ping.", statusCode: 503);` — Returns HTTP 503 so the browser can distinguish a failed check from a missing echo reply without exposing system details.

24. `}` — Ends the handler.

25. `}` — Ends GetPing.

26. `}` — Ends the controller.

## Views/Home/Index.cshtml

- `("Google DNS", "8.8.8.8", "—", "Checking…")` replaces the fake result with a pending state.
- `Sample network latency` and the paragraph above the table identify which readings are examples. The chart and cards do not consume this endpoint.
- `<tr data-ping-url="@(ip == "8.8.8.8" ? Url.Action("GetPing", "Network") : null)">` uses the current loop address to select the Google row. Razor generates the action URL from the route. Razor renders null data attributes as empty strings. The script excludes these rows.
- `<td class="latency">@latency</td>` gives JavaScript a stable target. The name and IP cells stay unchanged.
- The status span chooses `online` for Online, `offline` for No reply and an empty extra class for Checking so pending data starts neutral.
- `<script src="~/js/site.js" asp-append-version="true"></script>` loads the script after the HTML. The tag helper resolves the app-relative path and adds a file hash so edits invalidate cached scripts.

## wwwroot/js/site.js

1. `const row = document.querySelector('[data-ping-url]:not([data-ping-url=""])');` — Finds the single row with a nonempty URL. The script loads after the table so the row already exists.

2. `const latency = row.querySelector(".latency");` — Finds the latency cell within that row so other rows stay unchanged.

3. `const statusLabel = row.querySelector(".status");` — Keeps a reference to the status text and colour indicator.

5. `async function refreshPing() {` — Declares a reusable asynchronous check.

6. `try {` — Catches network, timeout and JSON errors so the page can recover.

7. `const response = await fetch(row.dataset.pingUrl, { signal: AbortSignal.timeout(5000) });` — Reads data-ping-url as dataset.pingUrl and makes a GET request. The five-second browser deadline includes server and HTTP delays.

8. `if (!response.ok) throw new Error("Ping request failed");` — Fetch resolves even for HTTP errors. Throwing sends those responses to the error handler.

9. `const result = await response.json();` — Converts the JSON body to a JavaScript object. The row already has the address, so only online and latency need to change.

10. `latency.textContent = result.online ? result.latency + " ms" : "—";` — Writes the measured time, including a valid zero, or a dash for no response.

11. `statusLabel.textContent = result.online ? "Online" : "No reply";` — Shows whether the server received an echo.

12. `statusLabel.className = result.online ? "status online" : "status offline";` — Applies the existing green or red CSS classes.

13. `} catch {` — Switches to the failure path if the browser could not obtain a usable response.

14. `latency.textContent = "—";` — Removes any stale latency.

15. `statusLabel.textContent = "Unavailable";` — Shows that the check failed without claiming the device is offline.

16. `statusLabel.className = "status";` — Clears the old colour but keeps the shared status styling.

17. `} finally {` — Runs after both success and failure.

18. `setTimeout(refreshPing, 5000);` — Schedules another check five seconds after completion so slow requests cannot overlap in this tab.

19. `}` — Ends the scheduling block.

20. `}` — Ends the function.

22. `refreshPing();` — Runs the first check immediately when the script loads.
