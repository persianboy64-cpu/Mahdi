// وضعیت مرحله E: آزمون‌های رگرسیون رمز تصادفی، DPAPI و ارتقای اعتبارنامه نصب‌های قبلی؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
using System.Security.Cryptography;
using System.Text.Json;
using AryaContractorManagement;
using Xunit;

namespace IRP.Desktop.Tests;

public sealed class PostgreSqlCredentialStoreTests
{
    [Fact]
    public void NewInstall_GeneratesUniqueSecrets_AndPersistsOnlyDpapiCiphertext()
    {
        var directory = CreateTempDirectory();
        try
        {
            var path = Path.Combine(directory, "postgres.credentials");
            var first = PostgreSqlCredentialStore.LoadOrCreate(path);
            var second = PostgreSqlCredentialStore.LoadOrCreate(path);
            Assert.Equal(64, first.AdminPassword.Length);
            Assert.Equal(64, first.AppPassword.Length);
            Assert.Equal(64, first.ApplicationAdminPassword!.Length);
            Assert.Equal(64, first.MigrationPassword!.Length);
            Assert.NotEqual(first.AdminPassword, first.AppPassword);
            Assert.NotEqual(first.AdminPassword, first.ApplicationAdminPassword);
            Assert.NotEqual(first.AdminPassword, first.MigrationPassword);
            Assert.NotEqual(first.AppPassword, first.MigrationPassword);
            Assert.Equal(first, second);
            var storedText = Convert.ToBase64String(File.ReadAllBytes(path));
            Assert.DoesNotContain(first.AdminPassword, storedText, StringComparison.Ordinal);
            Assert.DoesNotContain(first.AppPassword, storedText, StringComparison.Ordinal);
            Assert.DoesNotContain(first.ApplicationAdminPassword, storedText, StringComparison.Ordinal);
            Assert.DoesNotContain(first.MigrationPassword, storedText, StringComparison.Ordinal);
            Assert.True((File.GetAttributes(path) & FileAttributes.Hidden) != 0);
        }
        finally { Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void ExistingInstall_AddsRandomApplicationAdminPassword_AndPreservesPostgreSqlPasswords()
    {
        var directory = CreateTempDirectory();
        try
        {
            var path = Path.Combine(directory, "postgres.credentials");
            var legacy = new { AdminPassword = "legacy-admin-secret", AppPassword = "legacy-app-secret" };
            File.WriteAllBytes(path, ProtectedData.Protect(JsonSerializer.SerializeToUtf8Bytes(legacy), null, DataProtectionScope.CurrentUser));
            var upgraded = PostgreSqlCredentialStore.LoadOrCreate(path);
            var reloaded = PostgreSqlCredentialStore.LoadOrCreate(path);
            Assert.Equal(legacy.AdminPassword, upgraded.AdminPassword);
            Assert.Equal(legacy.AppPassword, upgraded.AppPassword);
            Assert.Matches("^[A-F0-9]{64}$", upgraded.ApplicationAdminPassword!);
            Assert.Matches("^[A-F0-9]{64}$", upgraded.MigrationPassword!);
            Assert.Equal(upgraded, reloaded);
        }
        finally { Directory.Delete(directory, recursive: true); }
    }

    [Fact]
    public void CorruptOrForeignDpapiFile_FailsClosedWithoutReplacingIt()
    {
        var directory = CreateTempDirectory();
        try
        {
            var path = Path.Combine(directory, "postgres.credentials");
            var invalid = RandomNumberGenerator.GetBytes(32);
            File.WriteAllBytes(path, invalid);
            Assert.ThrowsAny<CryptographicException>(() => PostgreSqlCredentialStore.LoadOrCreate(path));
            Assert.Equal(invalid, File.ReadAllBytes(path));
        }
        finally { Directory.Delete(directory, recursive: true); }
    }

    private static string CreateTempDirectory()
    {
        var path = Path.Combine(Path.GetTempPath(), "arya-credential-tests-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(path);
        return path;
    }
}
