/* وضعیت: سرویس مستقل ثبت و نگهداری آمار درخواست‌های API؛ ظرفیت و رفتار قبلی حفظ شده است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.Collections.Concurrent;

namespace IRP.Api.Modules;

internal sealed record IrpRequestSample(DateTimeOffset AtUtc, string RequestId, string Method, string Path, int StatusCode, long ElapsedMs);

internal static class IrpDiagnostics
{
    private const int Capacity = 1000;
    private static readonly ConcurrentQueue<IrpRequestSample> Samples = new();
    private static long TotalRequests;
    private static long FailedRequests;
    private static long SlowRequests;

    public static void Record(IrpRequestSample sample)
    {
        Samples.Enqueue(sample);
        Interlocked.Increment(ref TotalRequests);
        if (sample.StatusCode >= 400) Interlocked.Increment(ref FailedRequests);
        if (sample.ElapsedMs >= 1000) Interlocked.Increment(ref SlowRequests);
        while (Samples.Count > Capacity) Samples.TryDequeue(out _);
    }

    public static IReadOnlyList<IrpRequestSample> Recent(int take) =>
        Samples.ToArray().Reverse().Take(take).ToArray();

    public static object Snapshot() => new
    {
        totalRequests = Interlocked.Read(ref TotalRequests),
        failedRequests = Interlocked.Read(ref FailedRequests),
        slowRequestsOver1s = Interlocked.Read(ref SlowRequests),
        retainedSamples = Samples.Count,
        capacity = Capacity
    };
}
