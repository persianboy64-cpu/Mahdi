// وضعیت مرحله D: آزمون قفل نوشتن میزبان شبکه؛ درخواست‌های درحال اجرا باید تخلیه و درخواست‌های جدید تا آزادسازی رد شوند.
using IRP.Api;
using Xunit;

namespace IRP.Api.Tests;

public sealed class ApiWriteMaintenanceGateTests
{
    [Fact]
    public async Task MaintenanceLock_DrainsActiveWritesAndRejectsNewWrites()
    {
        ApiWriteMaintenanceGate.Unlock();
        Assert.True(ApiWriteMaintenanceGate.TryEnterRequest());
        var activeRequestHeld = true;

        try
        {
            var lockTask = ApiWriteMaintenanceGate.LockAndDrainAsync(CancellationToken.None);
            await Task.Delay(100);

            Assert.False(lockTask.IsCompleted);
            Assert.False(ApiWriteMaintenanceGate.TryEnterRequest());

            ApiWriteMaintenanceGate.ExitRequest();
            activeRequestHeld = false;
            await lockTask.WaitAsync(TimeSpan.FromSeconds(5));

            Assert.True(ApiWriteMaintenanceGate.IsLocked);
            Assert.False(ApiWriteMaintenanceGate.TryEnterRequest());
        }
        finally
        {
            if (activeRequestHeld) ApiWriteMaintenanceGate.ExitRequest();
            ApiWriteMaintenanceGate.Unlock();
        }

        Assert.True(ApiWriteMaintenanceGate.TryEnterRequest());
        ApiWriteMaintenanceGate.ExitRequest();
    }
}
