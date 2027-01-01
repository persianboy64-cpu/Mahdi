param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$UncPath,

    [Parameter(Mandatory = $true)]
    [ValidateScript({ Test-Path -LiteralPath $_ -PathType Leaf })]
    [string]$EncryptedBackupPath,

    [string]$PgRestorePath,
    [string]$PsqlPath,
    [string]$RestoreDatabase,
    [string]$SourceDatabase
)

$ErrorActionPreference = "Stop"
# وضعیت مرحله D: آزمون مستقل مقصد SMB/UNC؛ دسترسی نوشتن/خواندن، کپی فایل رمز‌شده، احراز HMAC، رمزگشایی و در صورت تعیین دیتابیس آزمایشی، بازیابی PostgreSQL را بررسی می‌کند. کلید و اعتبارنامه فقط از متغیرهای محیطی خوانده می‌شوند. تغییر این ابزار نیازمند تأیید مالک پروژه است.

function Read-ExactBytes {
    param([System.IO.Stream]$Stream, [int]$Count)

    $buffer = [byte[]]::new($Count)
    $offset = 0
    while ($offset -lt $Count) {
        $read = $Stream.Read($buffer, $offset, $Count - $offset)
        if ($read -le 0) { throw "Encrypted backup is truncated." }
        $offset += $read
    }
    return ,$buffer
}

function Resolve-PostgreSqlTool {
    param([string]$ExplicitPath, [string]$ToolName)

    if (-not [string]::IsNullOrWhiteSpace($ExplicitPath)) {
        if (-not (Test-Path -LiteralPath $ExplicitPath -PathType Leaf)) {
            throw "$ToolName was not found at the supplied path."
        }
        return (Resolve-Path -LiteralPath $ExplicitPath).Path
    }

    $command = Get-Command -Name @($ToolName + ".exe", $ToolName) -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if (-not $command) { throw "$ToolName was not found. Supply its path or add it to PATH." }
    return $command.Source
}

function Get-ContractorCount {
    param([string]$Psql, [string]$Database)

    $result = & $Psql -X -A -t -v ON_ERROR_STOP=1 --dbname=$Database -c 'SELECT COUNT(*) FROM public."Contractors";'
    if ($LASTEXITCODE -ne 0) { throw "Could not read Contractor count from database '$Database'." }
    return ([string]($result | Select-Object -Last 1)).Trim()
}

if (-not ($UncPath.StartsWith("\\") -or $UncPath.StartsWith("//"))) {
    throw "UncPath must be a UNC path (for example: \\server\share\arya-backups)."
}
if ([IO.Path]::GetExtension($EncryptedBackupPath) -ne ".enc") {
    throw "EncryptedBackupPath must point to an existing .enc backup file."
}
if ([string]::IsNullOrWhiteSpace($env:ARYA_BACKUP_TEST_ENCRYPTION_KEY)) {
    throw "Set ARYA_BACKUP_TEST_ENCRYPTION_KEY in the process environment to the Base64 32-byte backup key. Do not pass it on the command line."
}

$key = $null
$macKey = $null
$iv = $null
$temporaryRoot = Join-Path ([IO.Path]::GetTempPath()) ("arya-unc-test-" + [guid]::NewGuid().ToString("N"))
$remoteBackup = $null
$probePath = $null
$decryptedDump = Join-Path $temporaryRoot "verified-backup.dump"
$originalPgAppName = $env:PGAPPNAME

try {
    $encodedKey = $env:ARYA_BACKUP_TEST_ENCRYPTION_KEY
    $env:ARYA_BACKUP_TEST_ENCRYPTION_KEY = $null
    $key = [Convert]::FromBase64String($encodedKey)
    $encodedKey = $null
    if ($key.Length -ne 32) { throw "ARYA_BACKUP_TEST_ENCRYPTION_KEY must decode to exactly 32 bytes." }

    $uncRoot = [IO.Path]::GetFullPath($UncPath)
    [IO.Directory]::CreateDirectory($uncRoot) | Out-Null
    if (-not (Test-Path -LiteralPath $uncRoot -PathType Container)) {
        throw "The UNC destination is not accessible as a directory."
    }

    # Probe confirms actual create/read/delete rights under the current Windows identity.
    $probePath = Join-Path $uncRoot (".arya-unc-probe-" + [guid]::NewGuid().ToString("N") + ".tmp")
    $probeValue = [guid]::NewGuid().ToString("N")
    [IO.File]::WriteAllText($probePath, $probeValue, [Text.Encoding]::ASCII)
    $probeReadBack = [IO.File]::ReadAllText($probePath, [Text.Encoding]::ASCII)
    if ($probeReadBack -cne $probeValue) { throw "UNC write/read verification returned different content." }
    Remove-Item -LiteralPath $probePath -Force
    $probePath = $null
    Write-Host "PASS: UNC directory is reachable and supports create, read, and delete."

    $sourceBackup = (Resolve-Path -LiteralPath $EncryptedBackupPath).Path
    $remoteBackup = Join-Path $uncRoot ("arya-unc-validation-" + [guid]::NewGuid().ToString("N") + ".dump.enc")
    Copy-Item -LiteralPath $sourceBackup -Destination $remoteBackup
    $sourceHash = (Get-FileHash -LiteralPath $sourceBackup -Algorithm SHA256).Hash
    $remoteHash = (Get-FileHash -LiteralPath $remoteBackup -Algorithm SHA256).Hash
    if ($sourceHash -cne $remoteHash) { throw "The encrypted backup copy on UNC does not match the source SHA-256." }
    Write-Host "PASS: encrypted backup copied to UNC and SHA-256 verified."

    New-Item -ItemType Directory -Path $temporaryRoot -Force | Out-Null
    $encryptedStream = [IO.File]::OpenRead($remoteBackup)
    try {
        $minimumLength = 8 + 16 + 16 + 32
        if ($encryptedStream.Length -lt $minimumLength) { throw "Encrypted backup is truncated or too small." }
        $authenticatedLength = $encryptedStream.Length - 32

        $header = Read-ExactBytes -Stream $encryptedStream -Count 8
        if ([Text.Encoding]::ASCII.GetString($header) -cne "ARYABKP1") {
            throw "Encrypted backup header is invalid or unsupported."
        }
        $iv = Read-ExactBytes -Stream $encryptedStream -Count 16

        # Authenticate the complete header, IV, and ciphertext before writing any plaintext.
        $macDeriver = [Security.Cryptography.HMACSHA256]::new($key)
        try {
            $macKey = $macDeriver.ComputeHash([Text.Encoding]::ASCII.GetBytes("AryaBackupFileMac-v1"))
        }
        finally { $macDeriver.Dispose() }

        $hmac = [Security.Cryptography.HMACSHA256]::new($macKey)
        try {
            $encryptedStream.Position = 0
            $buffer = [byte[]]::new(131072)
            $remaining = $authenticatedLength
            while ($remaining -gt 0) {
                $requested = [int][Math]::Min($buffer.Length, $remaining)
                $read = $encryptedStream.Read($buffer, 0, $requested)
                if ($read -le 0) { throw "Encrypted backup ended before its authentication tag." }
                [void]$hmac.TransformBlock($buffer, 0, $read, $buffer, 0)
                $remaining -= $read
            }
            [void]$hmac.TransformFinalBlock([byte[]]::new(0), 0, 0)
            $expectedTag = $hmac.Hash
        }
        finally { $hmac.Dispose() }

        $encryptedStream.Position = $authenticatedLength
        $actualTag = Read-ExactBytes -Stream $encryptedStream -Count 32
        if (-not [Security.Cryptography.CryptographicOperations]::FixedTimeEquals($expectedTag, $actualTag)) {
            throw "Encrypted backup HMAC authentication failed; plaintext was not written."
        }

        $cipherLength = $authenticatedLength - 24
        if ($cipherLength -le 0 -or ($cipherLength % 16) -ne 0) {
            throw "Encrypted backup ciphertext length is invalid."
        }

        $encryptedStream.Position = 24
        $aes = [Security.Cryptography.Aes]::Create()
        try {
            $aes.KeySize = 256
            $aes.BlockSize = 128
            $aes.Mode = [Security.Cryptography.CipherMode]::CBC
            $aes.Padding = [Security.Cryptography.PaddingMode]::PKCS7
            $aes.Key = $key
            $aes.IV = $iv
            $decryptor = $aes.CreateDecryptor()
            try {
                $cipherBytes = [byte[]]::new([int]$cipherLength)
                $offset = 0
                while ($offset -lt $cipherBytes.Length) {
                    $read = $encryptedStream.Read($cipherBytes, $offset, $cipherBytes.Length - $offset)
                    if ($read -le 0) { throw "Encrypted backup ciphertext is truncated." }
                    $offset += $read
                }
                $plainBytes = $decryptor.TransformFinalBlock($cipherBytes, 0, $cipherBytes.Length)
                try {
                    [IO.File]::WriteAllBytes($decryptedDump, $plainBytes)
                }
                finally {
                    [Security.Cryptography.CryptographicOperations]::ZeroMemory($plainBytes)
                    [Security.Cryptography.CryptographicOperations]::ZeroMemory($cipherBytes)
                }
            }
            finally { $decryptor.Dispose() }
        }
        finally { $aes.Dispose() }

        if (-not (Test-Path -LiteralPath $decryptedDump -PathType Leaf) -or (Get-Item -LiteralPath $decryptedDump).Length -le 0) {
            throw "Authenticated backup did not produce a non-empty PostgreSQL dump."
        }
    }
    finally { $encryptedStream.Dispose() }

    Write-Host "PASS: ARYABKP1 HMAC verified and AES-256-CBC backup decrypted."

    if (-not [string]::IsNullOrWhiteSpace($RestoreDatabase)) {
        if ([string]::IsNullOrWhiteSpace($env:PGHOST) -or [string]::IsNullOrWhiteSpace($env:PGUSER)) {
            throw "Set PGHOST and PGUSER (and PGPASSWORD or your configured authentication method) before requesting PostgreSQL restore."
        }

        $pgRestore = Resolve-PostgreSqlTool -ExplicitPath $PgRestorePath -ToolName "pg_restore"
        $psql = Resolve-PostgreSqlTool -ExplicitPath $PsqlPath -ToolName "psql"

        $existingTables = & $psql -X -A -t -v ON_ERROR_STOP=1 --dbname=$RestoreDatabase -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') AND table_type='BASE TABLE';"
        if ($LASTEXITCODE -ne 0) { throw "Could not inspect the requested restore database." }
        if ([int](([string]($existingTables | Select-Object -Last 1)).Trim()) -ne 0) {
            throw "RestoreDatabase must be an empty disposable database; no restore was attempted."
        }

        $env:PGAPPNAME = "AryaRemoteUncBackupValidation"
        & $pgRestore --no-password --no-owner --no-privileges --exit-on-error --single-transaction --dbname=$RestoreDatabase $decryptedDump
        if ($LASTEXITCODE -ne 0) { throw "pg_restore failed against the supplied empty restore database." }

        $restoredTables = & $psql -X -A -t -v ON_ERROR_STOP=1 --dbname=$RestoreDatabase -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') AND table_type='BASE TABLE';"
        if ($LASTEXITCODE -ne 0 -or [int](([string]($restoredTables | Select-Object -Last 1)).Trim()) -le 0) {
            throw "PostgreSQL restore completed without verifiable user tables."
        }

        if (-not [string]::IsNullOrWhiteSpace($SourceDatabase)) {
            $sourceCount = Get-ContractorCount -Psql $psql -Database $SourceDatabase
            $restoredCount = Get-ContractorCount -Psql $psql -Database $RestoreDatabase
            if ($sourceCount -cne $restoredCount) {
                throw "Contractor row count differs: source=$sourceCount, restored=$restoredCount."
            }
            Write-Host "PASS: PostgreSQL restore verified; Contractor rows=$restoredCount."
        }
        else {
            Write-Host "PASS: PostgreSQL restore verified; user tables=$(([string]($restoredTables | Select-Object -Last 1)).Trim())."
        }
    }
    else {
        Write-Host "INFO: PostgreSQL restore skipped. Supply -RestoreDatabase with a pre-created empty disposable database to run pg_restore validation."
    }

    Write-Host "PASS: remote SMB/UNC backup validation completed."
}
finally {
    if ($probePath -and (Test-Path -LiteralPath $probePath)) {
        Remove-Item -LiteralPath $probePath -Force -ErrorAction SilentlyContinue
    }
    if ($remoteBackup -and (Test-Path -LiteralPath $remoteBackup)) {
        Remove-Item -LiteralPath $remoteBackup -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $temporaryRoot) {
        Remove-Item -LiteralPath $temporaryRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
    if ($env:PGAPPNAME -eq "AryaRemoteUncBackupValidation") { $env:PGAPPNAME = $originalPgAppName }
    foreach ($secretBytes in @($key, $macKey, $iv)) {
        if ($null -ne $secretBytes -and $secretBytes -is [byte[]]) {
            [Security.Cryptography.CryptographicOperations]::ZeroMemory($secretBytes)
        }
    }
}
