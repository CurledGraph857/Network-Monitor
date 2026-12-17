using System.Net;

internal sealed class DeviceSessions
{
    private record Reading(string Address, Guid Id, int? Average, int Failed, int Total, DateTimeOffset Seen);
    private readonly Dictionary<(IPAddress, Guid), Reading> entries = new();

    public void Record(IPAddress ip, IHeaderDictionary headers)
    {
        if (!Guid.TryParse(headers["X-Session"], out var id) ||
            !int.TryParse(headers["X-Average"], out var average) || average is < -1 or > 60000 ||
            !int.TryParse(headers["X-Failed"], out var failed) ||
            !int.TryParse(headers["X-Total"], out var total) || total is < 0 or > 20 || failed < 0 || failed > total) return;
        lock (entries)
        {
            Prune();
            if (entries.Count >= 256 && !entries.ContainsKey((ip, id))) return;
            entries[(ip, id)] = new(ip.ToString(), id, average < 0 ? null : average, failed, total, DateTimeOffset.UtcNow);
        }
    }

    private void Prune()
    {
        var cutoff = DateTimeOffset.UtcNow.AddMinutes(-5);
        foreach (var key in entries.Where(x => x.Value.Seen < cutoff).Select(x => x.Key).ToArray())
            entries.Remove(key);
    }

    public object Snapshot()
    {
        lock (entries)
        {
            Prune();
            return entries.Values.Select(r => new {
                r.Address, session = r.Id.ToString("N")[..6], r.Average, r.Failed, r.Total,
                age = (int)(DateTimeOffset.UtcNow - r.Seen).TotalSeconds
            }).ToArray();
        }
    }
}
