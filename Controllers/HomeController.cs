using Microsoft.AspNetCore.Mvc;

namespace Network_Monitor.Controllers;

public class HomeController : Controller
{
    [HttpGet("/")]
    public IActionResult Index() => View();
}
