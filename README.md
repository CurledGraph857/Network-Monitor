# Network Monitor

**Is the problem your Wi-Fi, your router or the connection beyond it?** Network Monitor compares local and internet ping replies, reads the Windows Wi-Fi signal and lets you walk around with a second device to test different receiver positions.

**C# · .NET 10 · ASP.NET Core MVC · Razor · JavaScript · Windows WLAN API**

[Quick start](#quick-start) · [Device setup](docs/setup.md) · [Architecture](#architecture) · [Tests](#tests) · [Security](SECURITY.md) · [Roadmap](#roadmap)

![PC dashboard with five responding targets, two browser sessions, Wi-Fi placement advice and a latency chart](docs/images/desktop.png)

*Both screenshots use simulated readings. Local addresses are from the TEST-NET-1 documentation range.*

## Quick start

Install the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) on Windows. From the repository root, run

```powershell
dotnet run --launch-profile http
```

Open [http://localhost:5043](http://localhost:5043). The PC dashboard works without installing a certificate or changing firewall settings. The dashboard sends ICMP probes to Google, Cloudflare and Quad9 while open.

## Interpreting a result

| What you see | What to check next |
| --- | --- |
| PC responds, but gateway and internet probes fail | Check the receiver position, Wi-Fi association, cable and router power. |
| Gateway responds, but all three internet probes fail | Check the router’s internet status and try loading a website. Some networks filter ICMP. |
| Only the gateway misses a reply | If an external target still responds, the gateway may be forwarding traffic while ignoring pings. |
| Wi-Fi readings stay below −75 dBm | Move closer to the access point and recheck after three readings. |

The dashboard separates an unanswered ping from a check it could not run. These observations narrow down likely causes. A successful self-ping alone cannot confirm that the wireless link works.

## Compare two receiver positions

<img src="docs/images/device.png" width="330" alt="Device test showing round-trip timing, jitter and the Test new spot button">

1. Follow the [optional HTTPS setup](docs/setup.md#optional-device-test) on a trusted home network.
2. Keep the PC stationary. Open the displayed URL on a phone and wait for 20 checks.
3. Note the average, jitter and failures. Move the phone, tap **Test new spot** and repeat under similar conditions.

The phone measures HTTPS round trips to the PC. Both network links and server processing affect these timings. Only the Windows host reports radio strength in dBm. The desktop session list distinguishes browser tabs by IP and a short session ID.

## Architecture

```mermaid
flowchart TB
    subgraph host["Windows PC"]
        UI["Razor dashboard + JavaScript"] -->|Loopback| MVC["ASP.NET Core MVC"]
        MVC -->|Signal reading| WLAN["Windows WLAN API"]
        MVC -->|One ping per request| Ping["System.Net.NetworkInformation"]
        MVC -->|Read session summaries| Sessions["In-memory session list"]
        LAN["HTTPS listener · TCP 5054"] -->|Record probe summary| Sessions
    end
    Phone["Phone or second browser"] -->|Optional HTTPS test| LAN
    Ping -->|ICMP| Local["Local adapter and gateway"]
    Ping -->|ICMP| Public["Google DNS · Cloudflare · Quad9"]
```

The device listener serves the test page and an empty probe response. The PC dashboard and its APIs stay on loopback under the supplied profiles. [Follow a measurement through the code](Ping-guide.md) or review the [trust boundaries](SECURITY.md).

## Tests

Install Node.js 24 alongside the .NET SDK. No npm packages are required.

```powershell
dotnet build NetworkMonitor.sln -c Release --warnaserror
node --test
```

The [Windows CI workflow](.github/workflows/ci.yml) runs the same commands on pushes and pull requests. Tests cover diagnostic decisions, Wi-Fi thresholds and a real loopback instance of the ASP.NET app. They require no live ping replies or trusted device certificate.

## Roadmap

- [ ] Compare two saved locations with equal sample counts and show the change in jitter and failed requests.
- [ ] Add session expiry and capacity tests using a controllable clock.
- [ ] Warn before the device certificate expires or the active Wi-Fi address changes.
- [ ] Add a privacy-safe demo mode for exploring the dashboard without sending probes.

## Licence

[MIT](LICENSE) © 2026 CurledGraph857. Bundled libraries under [wwwroot/lib](wwwroot/lib) retain their own licence notices.
