using Microsoft.AspNetCore.Mvc;

namespace Network_Monitor.Controllers
{
    public class NetworkController : Controller
    {
        public IActionResult Index()
        {
            return View();
        }
    }
}
