// وضعیت مرحله D: آزمون‌های واحد رمزگشایی نسخه پشتیبان ARYABKP1؛ شامل round-trip، کلید اشتباه، دستکاری داده، سربرگ نامعتبر و جلوگیری از overwrite. تغییر این آزمون‌ها نیازمند تأیید مالک پروژه است.
using System.Security.Cryptography;
using System.Text;
using IRP.Api;
using Xunit;

namespace IRP.Api.Tests;

public sealed class EncryptedPostgreSqlBackupFileTests
{
    [Fact]
    public async Task DecryptAsync_RestoresAuthenticatedBackup()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var payload = RandomNumberGenerator.GetBytes(1024 * 1024 + 37);
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, EncryptFixture(payload, key));

            await EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key);

            Assert.Equal(payload, await File.ReadAllBytesAsync(restored));
            Assert.False(File.Exists(restored + ".partial"));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RejectsWrongKeyWithoutWritingPlaintext()
    {
        var root = CreateTempDirectory();
        try
        {
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, EncryptFixture("arya-backup"u8.ToArray(), RandomNumberGenerator.GetBytes(32)));

            await Assert.ThrowsAsync<CryptographicException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, RandomNumberGenerator.GetBytes(32)));

            Assert.False(File.Exists(restored));
            Assert.False(File.Exists(restored + ".partial"));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RejectsTamperedCiphertextWithoutWritingPlaintext()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var bytes = EncryptFixture("arya-backup"u8.ToArray(), key);
            bytes[30] ^= 0x40;
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, bytes);

            await Assert.ThrowsAsync<CryptographicException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));

            Assert.False(File.Exists(restored));
            Assert.False(File.Exists(restored + ".partial"));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RejectsInvalidHeaderAndTruncatedFiles()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, new byte[71]);

            await Assert.ThrowsAsync<InvalidDataException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));
            Assert.False(File.Exists(restored));

            await File.WriteAllBytesAsync(encrypted, EncryptFixture("arya-backup"u8.ToArray(), key));
            var bytes = await File.ReadAllBytesAsync(encrypted);
            Encoding.ASCII.GetBytes("BADMAGIC").CopyTo(bytes, 0);
            await File.WriteAllBytesAsync(encrypted, bytes);

            await Assert.ThrowsAsync<InvalidDataException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));
            Assert.False(File.Exists(restored));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    [Fact]
    public async Task DecryptAsync_RefusesToOverwriteExistingDestination()
    {
        var root = CreateTempDirectory();
        try
        {
            var key = RandomNumberGenerator.GetBytes(32);
            var encrypted = Path.Combine(root, "backup.dump.enc");
            var restored = Path.Combine(root, "restored.dump");
            await File.WriteAllBytesAsync(encrypted, EncryptFixture("backup"u8.ToArray(), key));
            await File.WriteAllTextAsync(restored, "keep");

            await Assert.ThrowsAsync<IOException>(() =>
                EncryptedPostgreSqlBackupFile.DecryptAsync(encrypted, restored, key));

            Assert.Equal("keep", await File.ReadAllTextAsync(restored));
        }
        finally { Directory.Delete(root, recursive: true); }
    }

    private static byte[] EncryptFixture(byte[] plaintext, byte[] key)
    {
        var iv = RandomNumberGenerator.GetBytes(16);
        using var aes = Aes.Create();
        aes.KeySize = 256;
        aes.BlockSize = 128;
        aes.Mode = CipherMode.CBC;
        aes.Padding = PaddingMode.PKCS7;
        aes.Key = key;
        aes.IV = iv;

        using var encryptedPayload = new MemoryStream();
        using (var crypto = new CryptoStream(encryptedPayload, aes.CreateEncryptor(), CryptoStreamMode.Write, leaveOpen: true))
        {
            crypto.Write(plaintext);
            crypto.FlushFinalBlock();
        }

        var header = Encoding.ASCII.GetBytes("ARYABKP1");
        var authenticated = header.Concat(iv).Concat(encryptedPayload.ToArray()).ToArray();
        var macKey = HMACSHA256.HashData(key, Encoding.ASCII.GetBytes("AryaBackupFileMac-v1"));
        try
        {
            var tag = HMACSHA256.HashData(macKey, authenticated);
            return authenticated.Concat(tag).ToArray();
        }
        finally
        {
            CryptographicOperations.ZeroMemory(macKey);
            CryptographicOperations.ZeroMemory(iv);
        }
    }

    private static string CreateTempDirectory()
    {
        var path = Path.Combine(Path.GetTempPath(), "AryaBackupTests-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(path);
        return path;
    }
}
