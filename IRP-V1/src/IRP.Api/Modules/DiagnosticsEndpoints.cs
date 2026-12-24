/* وضعیت: ماژول مستقل API آریا؛ مسیرها و رفتار فعلی حفظ شده‌اند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Diagnostics;
using System.Reflection;
using System.Collections.Concurrent;
using System.Text.Json;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Authorization;
using IRP.Api;

namespace IRP.Api.Modules;

using static IRP.Api.Modules.ApiEndpointRules;

internal static class DiagnosticsEndpoints
{
    internal static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/diagnostics/recent", (int? take) =>
        {
            var count = Math.Clamp(take ?? 100, 1, 500);
            return Results.Ok(new
            {
                generatedAtUtc = DateTimeOffset.UtcNow,
                samples = IrpDiagnostics.Recent(count),
                totals = IrpDiagnostics.Snapshot()
            });
        }).RequireAuthorization();

        api.MapGet("/diagnostics/benchmark", async (IrpDb db, CancellationToken cancellationToken) =>
        {
            var results = new List<long>();
            var connection = db.Database.GetDbConnection();
            var wasOpen = connection.State == System.Data.ConnectionState.Open;
            try
            {
                if (!wasOpen) await connection.OpenAsync(cancellationToken);
                for (var i = 0; i < 5; i++)
                {
                    await using var command = connection.CreateCommand();
                    command.CommandText = "SELECT 1";
                    var sw = Stopwatch.StartNew();
                    await command.ExecuteScalarAsync(cancellationToken);
                    sw.Stop();
                    results.Add(sw.ElapsedMilliseconds);
                }
                var ordered = results.OrderBy(x => x).ToArray();
                return Results.Ok(new
                {
                    database = "ok",
                    samples = results,
                    minMs = ordered[0],
                    medianMs = ordered[ordered.Length / 2],
                    maxMs = ordered[^1],
                    measuredAtUtc = DateTimeOffset.UtcNow
                });
            }
            catch (Exception ex)
            {
                return Results.Problem(
                    title: "Database benchmark failed",
                    detail: "Database connectivity or command execution failed. Check server logs using the request timestamp.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            }
            finally
            {
                if (!wasOpen && connection.State == System.Data.ConnectionState.Open)
                    await connection.CloseAsync();
            }
        }).RequireAuthorization();
    }


    internal static void MapIngest(WebApplication app)
    {
        app.MapPost("/diagnostics/ingest", (DiagnosticIngestBatch batch, HttpContext context, ILogger<DiagnosticsEndpoints> logger) =>
        {
            var remote = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
            if (!DiagnosticIngestLimiter.TryAcquire(remote))
                return Results.StatusCode(StatusCodes.Status429TooManyRequests);
            if (batch.Events is null || batch.Events.Count is < 1 or > 50 ||
                string.IsNullOrWhiteSpace(batch.SessionId) || batch.SessionId.Length > 80 ||
                string.IsNullOrWhiteSpace(batch.Version) || batch.Version.Length > 40)
                return Results.BadRequest(new { message = "Invalid diagnostic batch." });

            var safeEvents = new List<object>(batch.Events.Count);
            foreach (var item in batch.Events)
            {
                if (string.IsNullOrWhiteSpace(item.EventName) || item.EventName.Length > 120 ||
                    item.Level is not ("info" or "warning" or "error" or "critical"))
                    continue;
                var safeDetails = DiagnosticPayloadSanitizer.Sanitize(item.Details);
                safeEvents.Add(new { atUtc = item.AtUtc, eventName = item.EventName, level = item.Level, details = safeDetails });
            }
            if (safeEvents.Count == 0) return Results.BadRequest(new { message = "No valid diagnostic events." });

            var payload = JsonSerializer.Serialize(new
            {
                source = "arya-desktop",
                sessionId = batch.SessionId,
                version = batch.Version,
                receivedAtUtc = DateTimeOffset.UtcNow,
                events = safeEvents
            });
            logger.LogWarning("ARYA_CLIENT_DIAGNOSTICS {DiagnosticPayload}", payload);
            return Results.Accepted(value: new { accepted = safeEvents.Count });
        }).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(262144));
    }
}
