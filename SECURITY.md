# Security policy

Network Monitor is a development tool for a trusted home network. The latest code on the default branch is the supported version. Keep the dashboard on loopback and never port-forward the device listener.

## Reporting a vulnerability

Use **Security → Report a vulnerability** on GitHub if private reporting is enabled. Otherwise, open an issue asking for a private contact channel without posting technical details. Include the affected commit, expected behaviour and a minimal reproduction using fictional addresses in the private report.

Keep real IP addresses, SSIDs, hardware addresses, tab IDs, certificate files, credentials and packet captures out of public issues. Check screenshots and logs before sharing.

## What crosses the network

| Boundary | Data and access |
| --- | --- |
| PC dashboard | The supplied launch profiles bind the dashboard to localhost. It shows local addresses, Wi-Fi readings and browser sessions. Only run it on a trusted PC. |
| Internet checks | Each open dashboard polls three public IPs using ICMP. The destinations can see your public source address. The probes do not carry the device list or Wi-Fi readings. |
| Device test | Optional HTTPS on TCP 5054 serves the test page and an empty probe response. Anyone on the permitted subnet can use it without signing in. The device listener does not serve the PC dashboard or its APIs. |
| Session list | The PC records the peer IP, random tab ID, last seen time and reported average, failure and sample counts in memory. Entries older than five minutes are pruned on the next read or report. Restarting clears the list. |

The list holds up to 256 entries. The browser supplies the numbers and session ID, so a client can misreport its results. Multiple tabs can belong to one person. Console and operating system logs may have different retention periods.

## Before enabling device access

- Use a trusted private IPv4 Wi-Fi network. The helper expects a /24 subnet. The firewall rule is tied to the Debug executable, adapter, local address, port and subnet. It applies across network profiles. Another network can reuse that address range.
- Review both setup scripts. Run only the firewall helper as administrator. The certificate helper creates a server key in your Windows user store and discards the signing key after issuing the certificate. It writes the public root and a certificate reference under the current user's local application data.
- Only transfer the public root to devices you control. Verify the SHA-256 fingerprint independently before trusting it. A trusted root affects the whole device. Do not ignore TLS warnings.
- Do not expose the app through a reverse proxy, tunnel or wildcard binding. No user authentication or per-client rate limiting is provided.

[Remove device access](docs/setup.md#remove-device-access) before travelling, sharing the PC or changing networks.
