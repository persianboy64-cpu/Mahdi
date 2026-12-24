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

}
