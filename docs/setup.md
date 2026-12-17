# Installation and configuration

## PC dashboard

Use Windows with the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0). A normal user account is sufficient. No database, npm install or cloud account is required.

From the project root in PowerShell run

```powershell
dotnet build NetworkMonitor.sln
dotnet run --launch-profile http
```

Open [localhost on port 5043](http://localhost:5043). In Visual Studio, open `NetworkMonitor.sln`, select the **http** profile and press **F5**. Stop the existing process before rebuilding if Windows reports a locked executable.

The dashboard detects the active IPv4 route. The WLAN reading requires an active Windows Wi-Fi adapter. A VPN, Ethernet connection, driver limitation or Windows privacy setting can prevent a reading. Ping filtering can cause missing replies even when browsing works.

## Optional device test

Read the [security policy](../SECURITY.md) first. Skip this section for PC-only use. The provided scripts assume a trusted Wi-Fi network with a 255.255.255.0 subnet mask. Client isolation on guest networks may prevent access.

1. Build the Debug project as above. Run `ipconfig` locally and note the IPv4 address on the active Wi-Fi adapter. A DHCP reservation can help keep it stable.
2. Use PowerShell 7.4 or later as the same Windows user who will run the app. Run `./Setup-HomeCertificate.ps1` and enter that address at the prompt. Keep the printed fingerprint for verification. This certificate is separate from the localhost development certificate.
3. In an administrator PowerShell window in the same directory, review and run `./Enable-HomeAccess.ps1`. Enter the same address. This creates the inbound rule for the Debug executable only.
4. Return to the normal user account. Run `dotnet dev-certs https --trust` for localhost if needed. Start `dotnet run --launch-profile https` and open [the desktop dashboard](https://localhost:7263).
5. Transfer only `NetworkMonitor-Home.cer` from `%LOCALAPPDATA%\NetworkMonitor` using a trusted channel. Verify its SHA-256 fingerprint against step 2. On an iPhone, install the certificate profile and follow [Apple’s trust instructions](https://support.apple.com/en-us/102390). Stop if the certificate or address is unexpected.
6. Open the HTTPS URL displayed on the desktop from the other device. Keep the tab visible. After at least five checks, move to a second location and select **Test new spot**. Compare failed requests, average round-trip time and jitter.

If the link is missing, check the Development launch profile, current Wi-Fi address and certificate expiry. The server certificate lasts 180 days. For a changed address or expired certificate, remove access below and repeat setup.

## Remove device access

Stop the app. In administrator PowerShell remove the dedicated firewall rule.

```powershell
Remove-NetFirewallRule -Name NetworkMonitor-Home-5054
```

Remove the trusted profile from each test device. In your normal account, note the thumbprint in `%LOCALAPPDATA%\NetworkMonitor\server.txt` and remove that file to disable LAN startup. If retiring the certificate, use the thumbprint to identify only the matching certificate under **Current User → Personal → Certificates** in `certmgr.msc`. Remove the old public root file once it is no longer needed.
