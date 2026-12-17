using System.Runtime.InteropServices;

namespace Network_Monitor.Controllers;

internal static class WifiSignal
{
    private const uint RssiOpcode = 0x10000102; // wlan_intf_opcode_rssi

    internal static (string State, int? Dbm) Read(Guid adapter)
    {
        try
        {
            var error = WlanOpenHandle(2, 0, out _, out var handle);
            if (error != 0) return Failure(error);
            try
            {
                error = WlanQueryInterface(handle, ref adapter, RssiOpcode, 0, out var size, out var data, 0);
                if (error != 0) return Failure(error);
                try
                {
                    if (size < sizeof(int) || data == 0) return ("unavailable", null);
                    int dbm = Marshal.ReadInt32(data);
                    return dbm is >= -110 and < 0 ? ("connected", dbm) : ("unavailable", null);
                }
                finally { WlanFreeMemory(data); }
            }
            finally { WlanCloseHandle(handle, 0); }
        }
        catch (DllNotFoundException) { return ("unsupported", null); }
    }

    private static (string, int?) Failure(uint error) =>
        (error == 5 ? "denied" : "unavailable", null);

    [DllImport("wlanapi.dll")]
    private static extern uint WlanOpenHandle(uint version, nint reserved, out uint negotiated, out nint handle);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanQueryInterface(nint handle, ref Guid adapter, uint opcode,
        nint reserved, out uint size, out nint data, nint valueType);
    [DllImport("wlanapi.dll")]
    private static extern void WlanFreeMemory(nint data);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanCloseHandle(nint handle, nint reserved);
}
