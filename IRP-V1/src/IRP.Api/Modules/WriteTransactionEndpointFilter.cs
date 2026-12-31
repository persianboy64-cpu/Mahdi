// وضعیت مرحله E: تراکنش اتمیک و replay پاسخ برای Idempotency-Key؛ هر retry از ChangeTracker پاک شروع می‌شود.
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace IRP.Api.Modules;

internal sealed class WriteTransactionEndpointFilter : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var request = context.HttpContext.Request;
        var method = request.Method;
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
                IdempotencyRecord? ledgerRecord = null;
                var key = request.Headers["Idempotency-Key"].ToString().Trim();
                if (key.Length > 0)
                {
                    if (key.Length is < 8 or > 128 || key.Any(char.IsWhiteSpace))
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        return Results.BadRequest("کلید Idempotency-Key معتبر نیست.");
                    }

                    var principal = context.HttpContext.User;
                    var userName = principal.Identity?.Name
                        ?? principal.FindFirst(ClaimTypes.NameIdentifier)?.Value
                        ?? "anonymous";
                    if (userName.Length > 256) userName = userName[..256];
                    var path = request.Path.Value ?? "/";
                    if (path.Length > 512)
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        return Results.BadRequest("مسیر درخواست بیش از حد طولانی است.");
                    }
                    var requestHash = context.HttpContext.Items[IdempotencyRequestHashMiddleware.ItemKey] as string
                        ?? Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Array.Empty<byte>()));

                    var existing = await db.IdempotencyRecords.AsNoTracking()
                        .SingleOrDefaultAsync(x => x.UserName == userName && x.Key == key, cancellationToken);
                    if (existing is not null)
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        if (existing.Method != method || existing.Path != path || existing.RequestHash != requestHash)
                            return Results.Conflict("این کلید Idempotency-Key قبلاً برای درخواست دیگری استفاده شده است.");
                        if (existing.StatusCode <= 0)
                            return Results.Conflict("درخواست قبلی با این کلید هنوز نتیجه نهایی ندارد؛ دوباره تلاش کنید.");
                        return Replay(existing);
                    }

                    ledgerRecord = new IdempotencyRecord
                    {
                        UserName = userName,
                        Key = key,
                        Method = method,
                        Path = path,
                        RequestHash = requestHash,
                        CreatedAtUtc = DateTime.UtcNow
                    };
                    db.IdempotencyRecords.Add(ledgerRecord);
                    try
                    {
                        await db.SaveChangesAsync(cancellationToken);
                    }
                    catch (DbUpdateException exception) when (IsUniqueViolation(exception))
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        return Results.Conflict("این کلید Idempotency-Key هم‌زمان در درخواست دیگری ثبت شده است؛ همان درخواست را دوباره ارسال کنید.");
                    }
                }

                var result = await next(context);
                var statusCode = result is IStatusCodeHttpResult statusResult
                    ? statusResult.StatusCode ?? StatusCodes.Status200OK
                    : StatusCodes.Status200OK;

                if (statusCode >= 400)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return result;
                }

                if (ledgerRecord is not null)
                {
                    ledgerRecord.StatusCode = statusCode;
                    ledgerRecord.ContentType = (result as IContentTypeHttpResult)?.ContentType;
                    ledgerRecord.ResponseJson = SerializeResult(result);
                    await db.SaveChangesAsync(cancellationToken);
                }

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

    private static bool IsUniqueViolation(DbUpdateException exception)
        => exception.InnerException is PostgresException postgres && postgres.SqlState == "23505";

    private static string? SerializeResult(object? result)
    {
        if (result is not IValueHttpResult valueResult || valueResult.Value is null) return null;
        return JsonSerializer.Serialize(valueResult.Value, valueResult.Value.GetType(), new JsonSerializerOptions(JsonSerializerDefaults.Web));
    }

    private static IResult Replay(IdempotencyRecord record)
    {
        if (record.ResponseJson is null) return Results.StatusCode(record.StatusCode);
        return Results.Content(record.ResponseJson, record.ContentType ?? "application/json", Encoding.UTF8, record.StatusCode);
    }
}
