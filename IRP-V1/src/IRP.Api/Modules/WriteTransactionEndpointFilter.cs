// وضعیت مرحله E: تراکنش اتمیک برای درخواست‌های نوشتنی؛ retry هر تلاش را با ChangeTracker پاک آغاز می‌کند. تغییر بعدی نیازمند تأیید مالک پروژه است.
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace IRP.Api.Modules;

internal sealed class WriteTransactionEndpointFilter : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var method = context.HttpContext.Request.Method;
        if (method is not ("POST" or "PUT" or "PATCH" or "DELETE"))
            return await next(context);

        var db = context.HttpContext.RequestServices.GetRequiredService<IrpDb>();
        var cancellationToken = context.HttpContext.RequestAborted;
        var strategy = db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            try
            {
                var result = await next(context);
                if (result is IStatusCodeHttpResult status && status.StatusCode is >= 400)
                    await transaction.RollbackAsync(cancellationToken);
                else
                    await transaction.CommitAsync(cancellationToken);
                return result;
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                throw;
            }
        });
    }
}
