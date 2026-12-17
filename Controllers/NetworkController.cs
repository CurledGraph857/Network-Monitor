using Microsoft.AspNetCore.Mvc;
using System.Net.NetworkInformation;
using System.Net;
using System.Net.Sockets;

namespace Network_Monitor.Controllers;

public class NetworkController : Controller
{
    [HttpGet("/Network/GetPing")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> GetPing(string address = "8.8.8.8")
    {
        if (address is "local" or "router")
        {
            var target = ResolveLocalTarget(address);
            if (target is null)
                return Problem("No active IPv4 route or gateway.", statusCode: 503);
            address = target.ToString();
        }
        else if (address is not ("8.8.8.8" or "1.1.1.1" or "9.9.9.9"))
            return BadRequest("Unknown monitor address.");

        using var ping = new Ping();
        try
        {
            var reply = await ping.SendPingAsync(address, 1000);
            bool online = reply.Status == IPStatus.Success;
            long? latency = online ? reply.RoundtripTime : null;
            return Json(new { address, online, latency });
        }
        catch (PingException)
        {
            return Problem("The server could not perform the ping.", statusCode: 503);
        }
    }
    [HttpGet("/Network/Wifi")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public IActionResult Wifi()
    {
        if (!OperatingSystem.IsWindows()) return Json(new { state = "unsupported" });
        try
        {
            var local = ResolveLocalTarget("local");
            if (local is null) return Json(new { state = "disconnected" });
            var adapter = ActiveAdapter(local);
            if (adapter is null) return Json(new { state = "unavailable" });
            if (adapter.NetworkInterfaceType != NetworkInterfaceType.Wireless80211)
                return Json(new { state = "other" });

            var signal = WifiSignal.Read(Guid.Parse(adapter.Id));
            return Json(new { state = signal.State, dbm = signal.Dbm });
        }
        catch (NetworkInformationException)
        {
            return Json(new { state = "unavailable" });
        }
    }

    internal static NetworkInterface? ActiveAdapter(IPAddress local) =>
        NetworkInterface.GetAllNetworkInterfaces()
            .FirstOrDefault(n => n.OperationalStatus == OperationalStatus.Up &&
                n.GetIPProperties().UnicastAddresses.Any(a => a.Address.Equals(local)));

    internal static IPAddress? ResolveLocalTarget(string target)
    {
        try
        {
            // UDP Connect selects the OS route without sending a datagram.
            using var route = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
            route.Connect(IPAddress.Parse("8.8.8.8"), 53);
            var local = (route.LocalEndPoint as IPEndPoint)?.Address;
            if (local is null || target == "local")
                return local;

            var adapter = ActiveAdapter(local)?.GetIPProperties();

            return adapter?.GatewayAddresses.Select(g => g.Address)
                .FirstOrDefault(ip => ip.AddressFamily == AddressFamily.InterNetwork && !ip.Equals(IPAddress.Any));
        }
        catch (Exception ex) when (ex is SocketException or NetworkInformationException)
        {
            return null;
        }
    }
}
