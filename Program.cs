using Network_Monitor.Controllers;
using System.Net;
using System.Security.Cryptography.X509Certificates;

var builder = WebApplication.CreateBuilder(args);
const int devicePort = 5054;


var homeAddress = NetworkController.ResolveLocalTarget("local");
System.Net.IPNetwork? subnet = homeAddress == null ? null : HomeSubnet(homeAddress);
var thumbprintFile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
    "NetworkMonitor", "server.txt");

if (builder.Environment.IsDevelopment() && File.Exists(thumbprintFile) &&
    homeAddress != null && subnet != null &&
    builder.Configuration["urls"] is { } urls)
{
    using var store = new X509Store(StoreName.My, StoreLocation.CurrentUser);
    store.Open(OpenFlags.ReadOnly);
    var certificate = store.Certificates.Find(X509FindType.FindByThumbprint,
        File.ReadAllText(thumbprintFile).Trim(), false).OfType<X509Certificate2>()
        .FirstOrDefault(c => c.HasPrivateKey && c.NotAfter > DateTime.Now && c.MatchesHostname(homeAddress.ToString()));
    if (certificate != null)
    {
        builder.WebHost.ConfigureKestrel(options =>
        {
            foreach (var url in urls.Split(';', StringSplitOptions.RemoveEmptyEntries).Select(s => new Uri(s)))
            {
                void Configure(Microsoft.AspNetCore.Server.Kestrel.Core.ListenOptions listener)
                {
                    if (url.Scheme == "https") listener.UseHttps();
                }
                if (url.Host == "localhost") options.ListenLocalhost(url.Port, Configure);
                else if (IPAddress.TryParse(url.Host, out var ip) && IPAddress.IsLoopback(ip))
                    options.Listen(ip, url.Port, Configure);
            }
            options.Listen(homeAddress, devicePort, listener => listener.UseHttps(certificate));
        });
        builder.Configuration["DeviceUrl"] = $"https://{homeAddress}:{devicePort}";
    }
}

builder.Services.AddControllersWithViews();
var app = builder.Build();
var sessions = new DeviceSessions();

app.MapWhen(ctx => ctx.Connection.LocalPort == devicePort, device => device.Run(async ctx =>
{
    ctx.Response.Headers.CacheControl = "no-store";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    var remote = ctx.Connection.RemoteIpAddress?.MapToIPv4();
    if (!ctx.Request.IsHttps || remote == null || subnet == null || !subnet.Value.Contains(remote) ||
        ctx.Request.Host.Host != homeAddress?.ToString())
        ctx.Response.StatusCode = 403;
    else if (!HttpMethods.IsGet(ctx.Request.Method))
        ctx.Response.StatusCode = 405;
    else if (ctx.Request.Path == "/probe")
    {
        sessions.Record(remote, ctx.Request.Headers);
        ctx.Response.StatusCode = 204;
    }
    else if (ctx.Request.Path == "/")
        await Results.File(Path.Combine(app.Environment.WebRootPath, "phone.html"), "text/html; charset=utf-8").ExecuteAsync(ctx);
    else
        ctx.Response.StatusCode = 404;
}));

app.MapGet("/Network/Devices", (HttpContext ctx) =>
{
    ctx.Response.Headers.CacheControl = "no-store";
    return ctx.Connection.RemoteIpAddress is { } ip && IPAddress.IsLoopback(ip) &&
        ctx.Request.Host.Host is "localhost" or "127.0.0.1" or "[::1]"
        ? Results.Json(sessions.Snapshot()) : Results.NotFound();
});
// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler(handler => handler.Run(context => Results.Problem().ExecuteAsync(context)));
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseRouting();

app.UseAuthorization();

app.MapStaticAssets();

app.MapControllers();


app.Run();

static System.Net.IPNetwork? HomeSubnet(IPAddress address)
{
    if (address.GetAddressBytes() is not ([10, ..] or [192, 168, ..] or [172, >= 16 and <= 31, ..]))
        return null;

    var adapter = NetworkController.ActiveAdapter(address);
    if (adapter?.NetworkInterfaceType != System.Net.NetworkInformation.NetworkInterfaceType.Wireless80211)
        return null;

    var unicast = adapter.GetIPProperties().UnicastAddresses.First(a => a.Address.Equals(address));
    var mask = unicast.IPv4Mask.GetAddressBytes();
    var network = address.GetAddressBytes().Select((b, i) => (byte)(b & mask[i])).ToArray();
    return new System.Net.IPNetwork(new IPAddress(network), unicast.PrefixLength);
}
