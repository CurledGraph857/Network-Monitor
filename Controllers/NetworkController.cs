using Microsoft.AspNetCore.Mvc;
using System.Net.NetworkInformation;

namespace Network_Monitor.Controllers;

public class NetworkController : Controller
{
    [HttpGet("/Network/GetPing")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> GetPing()
    {
        const string address = "8.8.8.8";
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
}
