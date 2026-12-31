// وضعیت مرحله E: هش بدنه درخواست پیش از model binding محاسبه می‌شود تا کلید idempotency به payload دقیق متصل باشد.
using System.Security.Cryptography;
using Microsoft.AspNetCore.Http;

namespace IRP.Api.Modules;

internal sealed class IdempotencyRequestHashMiddleware(RequestDelegate next)
{
    internal const string ItemKey = "Arya.Idempotency.RequestHash";
    private const long MaximumBodyBytes = 1_048_576;

    public async Task InvokeAsync(HttpContext context)
    {
        var method = context.Request.Method;
        var isWrite = HttpMethods.IsPost(method) || HttpMethods.IsPut(method)
            || HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
        var path = context.Request.Path.Value ?? "";
        var idempotentRoute = path.StartsWith("/api/contractors", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/devices", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/rates", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/operations", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/fuel", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/finance", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/soft-delete", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/pellas", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/base-categories", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/base-mappings", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/load-types", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/fuel-types", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/api/reports", StringComparison.OrdinalIgnoreCase);
        if (!isWrite || !idempotentRoute || !context.Request.Headers.ContainsKey("Idempotency-Key"))
        {
            await next(context);
            return;
        }

        var hasBody = context.Request.ContentLength is > 0
            || context.Request.Headers.ContainsKey("Transfer-Encoding");
        if (hasBody && !(context.Request.ContentType?.StartsWith("application/json", StringComparison.OrdinalIgnoreCase) ?? false))
        {
            await next(context);
            return;
        }

        if (context.Request.ContentLength is > MaximumBodyBytes)
        {
            context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
            return;
        }

        try
        {
            context.Request.EnableBuffering(bufferThreshold: 32 * 1024, bufferLimit: MaximumBodyBytes);
            await using var buffer = new MemoryStream();
            await context.Request.Body.CopyToAsync(buffer, context.RequestAborted);
            context.Request.Body.Position = 0;
            context.Items[ItemKey] = Convert.ToHexString(SHA256.HashData(buffer.ToArray()));
        }
        catch (IOException)
        {
            context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
            return;
        }

        await next(context);
    }
}
