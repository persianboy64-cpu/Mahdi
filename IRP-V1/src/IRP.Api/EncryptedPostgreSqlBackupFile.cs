// وضعیت مرحله D: رمزگشایی امن نسخه ثانویه ARYABKP1؛ قبل از نوشتن plaintext، HMAC-SHA256 کل فایل رمز‌شده بررسی می‌شود. فقط فرمت موجود پشتیبانی می‌شود. تغییر این ماژول نیازمند تأیید مالک پروژه است.
using System.Security.Cryptography;
using System.Text;

namespace IRP.Api;

internal static class EncryptedPostgreSqlBackupFile
{
    private static readonly byte[] Header = Encoding.ASCII.GetBytes("ARYABKP1");
    private const int HeaderLength = 8;
    private const int IvLength = 16;
    private const int TagLength = 32;
    private const int MinimumCiphertextLength = 16;
    private const int BufferSize = 128 * 1024;

    internal static async Task DecryptAsync(
        string encryptedPath,
        string destinationPath,
        byte[] encryptionKey,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(encryptedPath);
        ArgumentException.ThrowIfNullOrWhiteSpace(destinationPath);
        ArgumentNullException.ThrowIfNull(encryptionKey);
        if (encryptionKey.Length != 32)
            throw new ArgumentException("The AES-256 encryption key must contain exactly 32 bytes.", nameof(encryptionKey));

        var source = Path.GetFullPath(encryptedPath);
        var destination = Path.GetFullPath(destinationPath);
        if (string.Equals(source, destination, StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("The encrypted source and plaintext destination must be different paths.", nameof(destinationPath));
        if (File.Exists(destination))
            throw new IOException("The restore destination already exists; refusing to overwrite it.");

        var destinationDirectory = Path.GetDirectoryName(destination);
        if (string.IsNullOrWhiteSpace(destinationDirectory))
            throw new InvalidOperationException("The restore destination directory could not be resolved.");
        Directory.CreateDirectory(destinationDirectory);

        var partialPath = destination + ".partial";
        byte[]? macKey = null;
        byte[]? iv = null;
        var ownsPartialFile = false;
        try
        {
            await using var encrypted = new FileStream(
                source, FileMode.Open, FileAccess.Read, FileShare.Read, BufferSize, useAsync: true);
            var authenticatedLength = encrypted.Length - TagLength;
            var minimumLength = HeaderLength + IvLength + MinimumCiphertextLength + TagLength;
            if (encrypted.Length < minimumLength)
                throw new InvalidDataException("The encrypted backup is truncated or has an invalid length.");

            var header = new byte[HeaderLength];
            await encrypted.ReadExactlyAsync(header, cancellationToken);
            if (!CryptographicOperations.FixedTimeEquals(header, Header))
                throw new InvalidDataException("The encrypted backup format header is invalid or unsupported.");

            iv = new byte[IvLength];
            await encrypted.ReadExactlyAsync(iv, cancellationToken);

            macKey = HMACSHA256.HashData(encryptionKey, Encoding.ASCII.GetBytes("AryaBackupFileMac-v1"));
            using var hmac = IncrementalHash.CreateHMAC(HashAlgorithmName.SHA256, macKey);
            encrypted.Position = 0;
            var buffer = new byte[BufferSize];
            var remaining = authenticatedLength;
            while (remaining > 0)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var requested = (int)Math.Min(buffer.Length, remaining);
                var read = await encrypted.ReadAsync(buffer.AsMemory(0, requested), cancellationToken);
                if (read == 0)
                    throw new InvalidDataException("The encrypted backup ended before its authentication data.");
                hmac.AppendData(buffer, 0, read);
                remaining -= read;
            }

            var expectedTag = hmac.GetHashAndReset();
            var actualTag = new byte[TagLength];
            await encrypted.ReadExactlyAsync(actualTag, cancellationToken);
            if (!CryptographicOperations.FixedTimeEquals(expectedTag, actualTag))
                throw new CryptographicException("Encrypted backup authentication failed; no plaintext was restored.");

            encrypted.Position = HeaderLength + IvLength;
            await using var boundedCiphertext = new BoundedReadStream(encrypted, authenticatedLength - HeaderLength - IvLength);
            using var aes = Aes.Create();
            aes.KeySize = 256;
            aes.BlockSize = 128;
            aes.Mode = CipherMode.CBC;
            aes.Padding = PaddingMode.PKCS7;
            aes.Key = encryptionKey;
            aes.IV = iv;

            await using (var plaintext = new CryptoStream(
                boundedCiphertext, aes.CreateDecryptor(), CryptoStreamMode.Read, leaveOpen: false))
            {
                await using var output = new FileStream(
                    partialPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, BufferSize, useAsync: true);
                ownsPartialFile = true;
                await plaintext.CopyToAsync(output, BufferSize, cancellationToken);
                await output.FlushAsync(cancellationToken);
            }

            cancellationToken.ThrowIfCancellationRequested();
            File.Move(partialPath, destination, overwrite: false);
        }
        finally
        {
            if (macKey is not null)
                CryptographicOperations.ZeroMemory(macKey);
            if (iv is not null)
                CryptographicOperations.ZeroMemory(iv);
            try
            {
                if (ownsPartialFile && File.Exists(partialPath))
                    File.Delete(partialPath);
            }
            catch
            {
                // Preserve the original failure; cleanup is best effort.
            }
        }
    }

    private sealed class BoundedReadStream(Stream inner, long length) : Stream
    {
        private long _remaining = length;

        public override bool CanRead => inner.CanRead;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => length;
        public override long Position { get => length - _remaining; set => throw new NotSupportedException(); }
        public override int Read(byte[] buffer, int offset, int count)
        {
            if (_remaining <= 0) return 0;
            var read = inner.Read(buffer, offset, (int)Math.Min(count, _remaining));
            _remaining -= read;
            return read;
        }
        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
        {
            if (_remaining <= 0) return 0;
            var read = await inner.ReadAsync(buffer[..(int)Math.Min(buffer.Length, _remaining)], cancellationToken);
            _remaining -= read;
            return read;
        }
        public override void Flush() => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        protected override void Dispose(bool disposing)
        {
            // The owning FileStream is disposed by the caller.
            base.Dispose(disposing);
        }
        public override ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }
}
