// وضعیت مرحله E: ذخیره‌سازی و ارتقای اعتبارنامه نصب با DPAPI؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text.Json;

[assembly: InternalsVisibleTo("IRP.Desktop.Tests")]

namespace AryaContractorManagement;

internal sealed record LocalPostgreSqlCredentials(string AdminPassword, string AppPassword, string? ApplicationAdminPassword = null, string? MigrationPassword = null);

internal static class PostgreSqlCredentialStore
{
    internal static LocalPostgreSqlCredentials LoadOrCreate(string credentialsPath)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(credentialsPath);
        if (File.Exists(credentialsPath))
        {
            var protectedBytes = File.ReadAllBytes(credentialsPath);
            var clearBytes = ProtectedData.Unprotect(protectedBytes, null, DataProtectionScope.CurrentUser);
            var credentials = JsonSerializer.Deserialize<LocalPostgreSqlCredentials>(clearBytes)
                ?? throw new InvalidDataException("فایل امن اعتبارنامه PostgreSQL قابل خواندن نیست.");
            if (!string.IsNullOrWhiteSpace(credentials.ApplicationAdminPassword)
                && !string.IsNullOrWhiteSpace(credentials.MigrationPassword)) return credentials;
            credentials = credentials with
            {
                ApplicationAdminPassword = string.IsNullOrWhiteSpace(credentials.ApplicationAdminPassword)
                    ? Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
                    : credentials.ApplicationAdminPassword,
                MigrationPassword = string.IsNullOrWhiteSpace(credentials.MigrationPassword)
                    ? Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
                    : credentials.MigrationPassword
            };
            Persist(credentialsPath, credentials);
            return credentials;
        }
        var created = new LocalPostgreSqlCredentials(
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),
            Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
        Persist(credentialsPath, created);
        return created;
    }

    private static void Persist(string credentialsPath, LocalPostgreSqlCredentials credentials)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(credentialsPath))!);
        var bytes = JsonSerializer.SerializeToUtf8Bytes(credentials);
        var protectedBytes = ProtectedData.Protect(bytes, null, DataProtectionScope.CurrentUser);
        var temporaryPath = credentialsPath + "." + Guid.NewGuid().ToString("N") + ".partial";
        try
        {
            File.WriteAllBytes(temporaryPath, protectedBytes);
            if (File.Exists(credentialsPath)) File.Move(temporaryPath, credentialsPath, overwrite: true);
            else File.Move(temporaryPath, credentialsPath);
            File.SetAttributes(credentialsPath, File.GetAttributes(credentialsPath) | FileAttributes.Hidden);
        }
        finally
        {
            try { if (File.Exists(temporaryPath)) File.Delete(temporaryPath); } catch { }
        }
    }
}
