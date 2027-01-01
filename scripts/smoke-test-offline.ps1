$ErrorActionPreference = "Stop"
# وضعیت مرحله D: آزمون یکپارچه Windows برای WAL archiving و PITR، به‌علاوه کپی واقعی روی SMB/UNC، احراز HMAC، رمزگشایی و restore نسخه ثانویه. تغییر بعدی نیازمند تأیید مالک پروژه است.
$root = (Get-Location).Path
$server = Join-Path $root "artifacts/local-server/IRP.Api.exe"
if (!(Test-Path $server)) { throw "Published local API executable was not found: $server" }

$temp = Join-Path $env:SystemDrive ("a-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force $temp | Out-Null
$stdout = Join-Path $temp "api.out.log"
$stderr = Join-Path $temp "api.err.log"
$port = 5197
$pgPort = 5198
$pgBin = Join-Path $root "artifacts/local-server/PostgreSQL/pgsql/bin"
$pgData = Join-Path $temp "postgres-data"
$pgLog = Join-Path $temp "postgres.log"
$pgCtl = Join-Path $pgBin "pg_ctl.exe"
$initdb = Join-Path $pgBin "initdb.exe"
$createdb = Join-Path $pgBin "createdb.exe"
if (!(Test-Path $pgCtl) -or !(Test-Path $initdb) -or !(Test-Path $createdb)) { throw "Portable PostgreSQL binaries were not packaged." }
$env:PATH = "$pgBin;$env:PATH"
& $initdb -D $pgData -U postgres --encoding=UTF8 --auth=trust
if ($LASTEXITCODE -ne 0) { throw "PostgreSQL initdb failed." }
$walArchive = Join-Path $temp "wal-archive"
New-Item -ItemType Directory -Force $walArchive | Out-Null
$walArchiveConfigPath = $walArchive.Replace('\', '\\')
$archiveCommand = "archive_command = 'copy /Y `"%p`" `"$($walArchiveConfigPath)\\%f`" >NUL'"
Add-Content -Path (Join-Path $pgData "postgresql.conf") -Value @("wal_level = replica", "archive_mode = on", "archive_timeout = 1", $archiveCommand)
Add-Content -Path (Join-Path $pgData "pg_hba.conf") -Value "host replication postgres 127.0.0.1/32 trust"
& $pgCtl -D $pgData -l $pgLog -o "-h 127.0.0.1 -p $pgPort" -w start
if ($LASTEXITCODE -ne 0) { throw "PostgreSQL server failed to start." }
& $createdb -h 127.0.0.1 -p $pgPort -U postgres arya_smoke
if ($LASTEXITCODE -ne 0) { throw "PostgreSQL smoke database creation failed." }
$url = "http://127.0.0.1:$port"
$env:ASPNETCORE_URLS = $url
$env:ASPNETCORE_ENVIRONMENT = "Production"
$env:IRP_STORAGE = "postgresql"
$env:ConnectionStrings__Irp = "Host=127.0.0.1;Port=$pgPort;Database=arya_smoke;Username=postgres;Pooling=true"
$backupDirectory = Join-Path $temp "backups"
$env:Arya__Backup__Directory = $backupDirectory
$env:Arya__Backup__AdminConnection = "Host=127.0.0.1;Port=$pgPort;Database=postgres;Username=postgres;Pooling=false"
$env:Arya__Backup__PhysicalBaseBackupEnabled = "true"
$env:Arya__Backup__DataDirectory = $pgData
$env:Arya__Backup__WalArchiveDirectory = $walArchive
$env:Arya__Backup__MinimumFreeSpaceMb = "64"
$env:Jwt__Issuer = "Arya.Smoke"
$env:Jwt__Audience = "Arya.Smoke.Client"
$env:Jwt__SigningKey = "smoke-test-signing-key-which-is-longer-than-thirty-two-characters"
$env:IRP_ADMIN_USERNAME = "admin"
$env:IRP_ADMIN_PASSWORD = "SmokeAdmin@12345"
$process = $null
$backupEncryptionKey = $null
$encryptedRestoreDatabaseCreated = $false
$remoteCredentialTarget = $null

function Invoke-Api($Method, $Path, $Token, $Body = $null) {
    $headers = @{}
    if ($Token) { $headers.Authorization = "Bearer $Token" }
    $params = @{ Method = $Method; Uri = ($url + $Path); Headers = $headers; UseBasicParsing = $true }
    if ($null -ne $Body) {
        $params.ContentType = "application/json"
        $params.Body = ($Body | ConvertTo-Json -Depth 20 -Compress)
    }
    return Invoke-WebRequest @params
}

try {
    # وضعیت مرحله D: در صورت پیکربندی Secrets، مقصد واقعی فایل‌سرور UNC آزموده می‌شود؛ در غیر این صورت فقط fallback محلی Runner اجرا و محدودیت صریحاً گزارش می‌شود.
    $remoteSecondaryUnc = $env:ARYA_TEST_REMOTE_SECONDARY_UNC
    if (-not [string]::IsNullOrWhiteSpace($remoteSecondaryUnc)) {
        $secondaryUnc = $remoteSecondaryUnc.TrimEnd('\')
        if ($secondaryUnc -notmatch '^\\\\[^\\]+\\[^\\]+(?:\\.*)?
    $backupEncryptionKey = [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
    $env:Arya__Backup__SecondaryDirectory = $secondaryUnc
    $env:Arya__Backup__EncryptionKey = [Convert]::ToBase64String($backupEncryptionKey)

    $process = Start-Process -FilePath $server -WorkingDirectory (Split-Path $server) -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        if ($process.HasExited) { throw "Local API exited during startup. $((Get-Content $stderr -Raw -ErrorAction SilentlyContinue))" }
        try {
            $health = Invoke-WebRequest -Uri "$url/health/ready" -UseBasicParsing -TimeoutSec 2
            if ($health.StatusCode -eq 200) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (!$ready) { throw "Local API did not become ready. $((Get-Content $stderr -Raw -ErrorAction SilentlyContinue))" }

    $login = Invoke-Api POST "/api/auth/login" $null @{ username = "admin"; password = "SmokeAdmin@12345" }
    $adminToken = ($login.Content | ConvertFrom-Json).accessToken
    if (!$adminToken) { throw "Admin login failed." }

    $users = Invoke-Api GET "/api/users" $adminToken
    if ($users.StatusCode -ne 200) { throw "Admin user list access failed." }

    $created = Invoke-Api POST "/api/users" $adminToken @{ username = "viewer"; password = "ViewerSmoke@12345"; role = "Viewer" }
    if ($created.StatusCode -ne 201) { throw "Admin could not create a Viewer account." }

    $managerCreated = Invoke-Api POST "/api/users" $adminToken @{ username = "manager"; password = "ManagerSmoke@12345"; role = "Manager" }
    if ($managerCreated.StatusCode -ne 201) { throw "Admin could not create a Manager account." }
    $managerLogin = Invoke-Api POST "/api/auth/login" $null @{ username = "manager"; password = "ManagerSmoke@12345" }
    $managerToken = ($managerLogin.Content | ConvertFrom-Json).accessToken
    if (!$managerToken) { throw "Manager login failed." }
    $managerContractor = Invoke-Api POST "/api/contractors" $managerToken @{ name = "Manager Smoke Contractor"; contractStartDate = "2026-12-09" }
    if ($managerContractor.StatusCode -ne 201) { throw "Manager should be able to manage contractor master data." }

    $managerContractorData = $managerContractor.Content | ConvertFrom-Json
    $contractorId = $managerContractorData.id
    $device = Invoke-Api POST "/api/devices" $managerToken @{
        code = "SMOKE-TRUCK"; name = "Smoke Truck"; type = "کامیون"; workRole = "بارگیرنده"; contractorId = $contractorId; identityMode = "name"
    }
    if ($device.StatusCode -ne 201) { throw "Manager could not register a contractor device." }
    $rate = Invoke-Api POST "/api/rates" $managerToken @{
        effectiveDate = "2026-12-09"; deviceCode = ""; rateType = "وزنی"; amount = 1000
    }
    if ($rate.StatusCode -ne 201) { throw "Manager could not register an effective weight rate." }

    $operatorCreated = Invoke-Api POST "/api/users" $adminToken @{ username = "operator"; password = "OperatorSmoke@12345"; role = "Operator" }
    if ($operatorCreated.StatusCode -ne 201) { throw "Admin could not create an Operator account." }
    $operatorLogin = Invoke-Api POST "/api/auth/login" $null @{ username = "operator"; password = "OperatorSmoke@12345" }
    $operatorToken = ($operatorLogin.Content | ConvertFrom-Json).accessToken
    if (!$operatorToken) { throw "Operator login failed." }

    $operatorOperationAllowed = $false
    try {
        Invoke-Api POST "/api/operations/weight" $operatorToken @{
            operationDate = "2026-12-09"; deviceCode = "UNKNOWN"; baseName = "Smoke"; weight = 1; services = 1
        } | Out-Null
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
        if ($status -eq 400) { $operatorOperationAllowed = $true } elseif ($status -ne 403) { throw }
    }
    if (!$operatorOperationAllowed) { throw "Operator role should be allowed to submit operational entries." }

    $canonicalLoadTypes = Invoke-Api GET "/api/load-types" $managerToken
    $knownLoadTypes = @($canonicalLoadTypes.Content | ConvertFrom-Json)
    if (!($knownLoadTypes | Where-Object { $_.name -eq "کلینکر" })) {
        $createdLoadType = Invoke-Api POST "/api/load-types" $managerToken @{ name = "کلینکر" }
        if ($createdLoadType.StatusCode -ne 201) { throw "Manager could not create the canonical load type." }
    }

    $validOperation = Invoke-Api POST "/api/operations/weight" $operatorToken @{
        operationDate = "2026-12-09"; operationTime = "08:30"; deviceCode = "SMOKE-TRUCK";
        baseName = "Smoke Base"; cargoType = "کلینکر";
        origin = "معدن"; pella = "پله آزمایشی"; destination = "کارخانه"; weight = 2; services = 1
    }
    if ($validOperation.StatusCode -ne 201 -or ($validOperation.Content | ConvertFrom-Json).destination -ne "کارخانه") { throw "Operator could not create a valid weight operation with the new fields." }

    $hourV2 = Invoke-Api POST "/api/operations/hours" $operatorToken @{
        operationDate = "2026-12-09"; deviceCode = "SMOKE-TRUCK"; regularHours = 8; overtimeHours = 0;
        startTime = "07:00"; endTime = "16:00"; breakHours = 1; workType = "موظفی"; isApproved = $true; notes = "تست ساعات"
    }
    if ($hourV2.StatusCode -ne 201 -or !($hourV2.Content | ConvertFrom-Json).isApproved) { throw "New hours fields were not persisted." }

    $fuelPurchase = Invoke-Api POST "/api/fuel/purchases" $managerToken @{
        operationDate = "2026-12-09"; fuelType = "سوخت دولتی از شرکت نفت"; quantity = 100; unitPrice = 1000; supplier = "SMOKE"
    }
    if ($fuelPurchase.StatusCode -ne 201) { throw "Manager could not add fuel to the central tank." }
    $fuelOperation = Invoke-Api POST "/api/operations/fuel" $operatorToken @{
        operationDate = "2026-12-09"; deviceCode = "SMOKE-TRUCK"; fuelType = "سوخت دولتی از شرکت نفت"; purchase = 0; consumption = 10
    }
    if ($fuelOperation.StatusCode -ne 201) { throw "Operator could not create a fuel operation." }
    $fuelRows = Invoke-Api GET "/api/operations/fuel?from=2026-12-09&to=2026-12-09&deviceCode=SMOKE-TRUCK" $operatorToken
    $fuelPayload = $fuelRows.Content | ConvertFrom-Json
    $fuelData = @($fuelPayload.rows)
    if ($fuelRows.StatusCode -ne 200 -or [int]$fuelPayload.total -ne 1 -or $fuelData.Count -ne 1 -or [decimal]$fuelData[0].balance -ne 90) {
        throw "Fuel balance query did not return the expected filtered balance."
    }
    $fuelTypes = Invoke-Api GET "/api/fuel/types" $managerToken
    if (@($fuelTypes.Content | ConvertFrom-Json).Count -lt 3) { throw "Default fuel types were not seeded." }

    # Verify ComboBox-managed reference lists persist add, inline edit, deactivate and restore operations in PostgreSQL.
    $comboSuffix = [guid]::NewGuid().ToString("N").Substring(0, 8)
    $pellaName = "Combo Smoke Pella $comboSuffix"
    $pellaEditedName = "$pellaName Edited"
    $pellaCreate = Invoke-Api POST "/api/pellas" $managerToken @{ name = $pellaName }
    if ($pellaCreate.StatusCode -ne 201) { throw "ComboBox could not add a Pella through the API." }
    $pellaId = [int](($pellaCreate.Content | ConvertFrom-Json).id)
    $pellaEdit = Invoke-Api PUT "/api/pellas/$pellaId" $managerToken @{ name = $pellaEditedName }
    if ($pellaEdit.StatusCode -ne 200 -or ($pellaEdit.Content | ConvertFrom-Json).name -ne $pellaEditedName) { throw "ComboBox inline Pella edit was not persisted." }
    $pellaDeactivate = Invoke-Api PUT "/api/pellas/$pellaId/status" $managerToken @{ isActive = $false }
    if ($pellaDeactivate.StatusCode -ne 200 -or ($pellaDeactivate.Content | ConvertFrom-Json).isActive) { throw "ComboBox Pella delete/deactivation failed." }
    $pellaRestore = Invoke-Api PUT "/api/pellas/$pellaId/status" $managerToken @{ isActive = $true }
    if ($pellaRestore.StatusCode -ne 200 -or !($pellaRestore.Content | ConvertFrom-Json).isActive) { throw "ComboBox Pella restore failed." }
    $pellaList = Invoke-Api GET "/api/pellas" $managerToken
    if (!(@($pellaList.Content | ConvertFrom-Json) | Where-Object { $_.id -eq $pellaId -and $_.name -eq $pellaEditedName -and $_.isActive })) { throw "ComboBox Pella CRUD changes were not visible in PostgreSQL." }

    $categoryName = "Combo Smoke Category $comboSuffix"
    $categoryEditedName = "$categoryName Edited"
    $categoryCreate = Invoke-Api POST "/api/base-categories" $managerToken @{ name = $categoryName }
    if ($categoryCreate.StatusCode -ne 201) { throw "ComboBox could not add a base category through the API." }
    $categoryId = [int](($categoryCreate.Content | ConvertFrom-Json).id)
    $categoryEdit = Invoke-Api PUT "/api/base-categories/$categoryId" $managerToken @{ name = $categoryEditedName }
    if ($categoryEdit.StatusCode -ne 200 -or ($categoryEdit.Content | ConvertFrom-Json).name -ne $categoryEditedName) { throw "ComboBox inline base-category edit was not persisted." }
    $categoryDeactivate = Invoke-Api PUT "/api/base-categories/$categoryId/status" $managerToken @{ isActive = $false }
    if ($categoryDeactivate.StatusCode -ne 200 -or ($categoryDeactivate.Content | ConvertFrom-Json).isActive) { throw "ComboBox base-category delete/deactivation failed." }
    $categoryRestore = Invoke-Api PUT "/api/base-categories/$categoryId/status" $managerToken @{ isActive = $true }
    if ($categoryRestore.StatusCode -ne 200 -or !($categoryRestore.Content | ConvertFrom-Json).isActive) { throw "ComboBox base-category restore failed." }
    $categoryList = Invoke-Api GET "/api/base-categories" $managerToken
    if (!(@($categoryList.Content | ConvertFrom-Json) | Where-Object { $_.id -eq $categoryId -and $_.name -eq $categoryEditedName -and $_.isActive })) { throw "ComboBox base-category CRUD changes were not visible in PostgreSQL." }

    $fuelTypeName = "Combo Smoke Fuel $comboSuffix"
    $fuelTypeEditedName = "$fuelTypeName Edited"
    $fuelTypeCreate = Invoke-Api POST "/api/fuel/types" $managerToken @{ name = $fuelTypeName }
    if ($fuelTypeCreate.StatusCode -ne 201) { throw "ComboBox could not add a fuel type through the API." }
    $fuelTypeId = [int](($fuelTypeCreate.Content | ConvertFrom-Json).id)
    $fuelTypeEdit = Invoke-Api PUT "/api/fuel/types/$fuelTypeId" $managerToken @{ name = $fuelTypeEditedName }
    if ($fuelTypeEdit.StatusCode -ne 200 -or ($fuelTypeEdit.Content | ConvertFrom-Json).name -ne $fuelTypeEditedName) { throw "ComboBox inline fuel-type edit was not persisted." }
    $fuelTypeDeactivate = Invoke-Api PUT "/api/fuel/types/$fuelTypeId/status" $managerToken @{ isActive = $false }
    if ($fuelTypeDeactivate.StatusCode -ne 200 -or ($fuelTypeDeactivate.Content | ConvertFrom-Json).isActive) { throw "ComboBox fuel-type delete/deactivation failed." }
    $fuelTypeRestore = Invoke-Api PUT "/api/fuel/types/$fuelTypeId/status" $managerToken @{ isActive = $true }
    if ($fuelTypeRestore.StatusCode -ne 200 -or !($fuelTypeRestore.Content | ConvertFrom-Json).isActive) { throw "ComboBox fuel-type restore failed." }
    $managedFuelTypes = Invoke-Api GET "/api/fuel/types/manage" $managerToken
    if (!(@($managedFuelTypes.Content | ConvertFrom-Json) | Where-Object { $_.id -eq $fuelTypeId -and $_.name -eq $fuelTypeEditedName -and $_.isActive })) { throw "ComboBox fuel-type CRUD changes were not visible in PostgreSQL." }
    Write-Host "PASS: ComboBox Pella, base-category and fuel-type add/edit/deactivate/restore persisted through the API to PostgreSQL."
    $financeSummary = Invoke-Api GET "/api/finance/summary" $managerToken
    if ([decimal](($financeSummary.Content | ConvertFrom-Json).expense) -ne 100000) { throw "Fuel purchase was not recorded in finance expenses." }
    $incomeEntry = Invoke-Api POST "/api/finance/transactions" $managerToken @{
        transactionDate = "2026-12-09"; direction = "income"; category = "Smoke income"; amount = 250000; party = "SMOKE"
    }
    if ($incomeEntry.StatusCode -ne 201) { throw "Finance income entry failed." }

    $operatorMasterDataDenied = $false
    try { Invoke-Api POST "/api/contractors" $operatorToken @{ name = "Operator Must Not Create" } | Out-Null }
    catch { if ([int]$_.Exception.Response.StatusCode -eq 403) { $operatorMasterDataDenied = $true } else { throw } }
    if (!$operatorMasterDataDenied) { throw "Operator must not be allowed to create master-data contractors." }

    $viewerLogin = Invoke-Api POST "/api/auth/login" $null @{ username = "viewer"; password = "ViewerSmoke@12345" }
    $viewerToken = ($viewerLogin.Content | ConvertFrom-Json).accessToken
    if (!$viewerToken) { throw "Viewer login failed." }

    $read = Invoke-Api GET "/api/contractors" $viewerToken
    if ($read.StatusCode -ne 200) { throw "Viewer should be able to read contractor data." }

    $writeDenied = $false
    try { Invoke-Api POST "/api/contractors" $viewerToken @{ name = "Viewer Must Not Create" } | Out-Null }
    catch {
        $status = [int]$_.Exception.Response.StatusCode
        if ($status -eq 403) { $writeDenied = $true } else { throw }
    }
    if (!$writeDenied) { throw "Viewer write access was not denied." }

    $changePassword = Invoke-Api POST "/api/auth/change-password" $viewerToken @{ currentPassword = "ViewerSmoke@12345"; newPassword = "ViewerSmoke@67890" }
    if ($changePassword.StatusCode -ne 204) { throw "Self-service password change failed for Viewer role." }

    $report = Invoke-Api GET "/api/reports/contractor-monthly" $adminToken
    if ($report.StatusCode -ne 200) { throw "Monthly contractor report endpoint failed." }
    $reportRows = @($report.Content | ConvertFrom-Json)
    $contractorReport = $reportRows | Where-Object { $_.contractorName -eq "Manager Smoke Contractor" } | Select-Object -First 1
    if (!$contractorReport) { throw "Monthly report did not include the contractor's operation." }
    if ([decimal]$contractorReport.weight -ne 2 -or [int]$contractorReport.services -ne 1) { throw "Monthly report weight/service totals are incorrect." }
    if ([decimal]$contractorReport.grossAmount -ne 2000 -or [decimal]$contractorReport.retentionAmount -ne 200 -or [decimal]$contractorReport.netAmount -ne 1800) { throw "Monthly report gross, retention or net calculation is incorrect." }

    $xlsxReport = Invoke-WebRequest -Uri "$url/api/reports/contractor-monthly-xlsx" -Headers @{ Authorization = "Bearer $adminToken" } -UseBasicParsing
    if ($xlsxReport.StatusCode -ne 200 -or $xlsxReport.Headers["Content-Type"] -notlike "*spreadsheetml*") { throw "Monthly contractor Excel export failed." }

    $backupPath = Join-Path $temp "backup.json"
    $backup = Invoke-WebRequest -Uri "$url/api/admin/backup" -Headers @{ Authorization = "Bearer $adminToken" } -UseBasicParsing
    if ($backup.StatusCode -ne 200) { throw "Admin JSON backup export failed." }
    [System.IO.File]::WriteAllText($backupPath, $backup.Content)
    $backupJson = Get-Content $backupPath -Raw | ConvertFrom-Json
    if ($backupJson.format -ne "arya-json-backup-v1") { throw "Backup format marker is invalid." }
    if ($backupJson.users | Where-Object { $_.PSObject.Properties.Name -contains "PasswordHash" }) { throw "Backup must not export password hashes." }
    if (!$backupJson.fuelTypes -or !$backupJson.fuelPurchases -or !$backupJson.financialTransactions) { throw "Backup omitted fuel inventory or finance data." }

    # Verify a PostgreSQL physical base backup and recover to a point before a later committed row.
    $pgBaseBackup = Join-Path $pgBin "pg_basebackup.exe"
    $pgVerifyBackup = Join-Path $pgBin "pg_verifybackup.exe"
    $psql = Join-Path $pgBin "psql.exe"
    if (!(Test-Path $pgBaseBackup) -or !(Test-Path $pgVerifyBackup) -or !(Test-Path $psql)) { throw "PostgreSQL PITR utilities were not packaged." }
    & $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -v ON_ERROR_STOP=1 -c 'CREATE TABLE IF NOT EXISTS public."PitrProbe" (id integer PRIMARY KEY, value text NOT NULL);'
    if ($LASTEXITCODE -ne 0) { throw "Could not create the PITR probe table." }
    try {
        $verifyResponse = Invoke-WebRequest -Method Post -Uri "$url/api/backup/verify" -UseBasicParsing -TimeoutSec 600
    } catch {
        $apiStderr = (Get-Content $stderr -Tail 100 -ErrorAction SilentlyContinue) -join "`n"
        $apiStdout = (Get-Content $stdout -Tail 100 -ErrorAction SilentlyContinue) -join "`n"
        throw "Verified backup/PITR preparation endpoint failed: $($_.Exception.Message)`nAPI stderr:`n$apiStderr`nAPI stdout:`n$apiStdout"
    }
    if ($verifyResponse.StatusCode -ne 200) { throw "Verified backup/PITR preparation endpoint failed." }
    $verifyBody = $verifyResponse.Content | ConvertFrom-Json
    if (!$verifyBody.verified) { throw "Verified backup endpoint did not report success." }

    # وضعیت: فایل ثانویه روی SMB/UNC بررسی، HMAC آن احراز و سپس dump رمزگشایی‌شده واقعاً restore می‌شود.
    $encryptedDeadline = (Get-Date).AddSeconds(30)
    $encryptedBackup = $null
    do {
        $encryptedBackup = Get-ChildItem -LiteralPath $secondaryUnc -Filter "arya-*.dump.enc" -File -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
        if ($encryptedBackup) { break }
        Start-Sleep -Seconds 1
    } while ((Get-Date) -lt $encryptedDeadline)
    if (-not $encryptedBackup) { throw "Verified backup did not create an encrypted file on the SMB/UNC destination." }

    $encryptedBytes = [System.IO.File]::ReadAllBytes($encryptedBackup.FullName)
    if ($encryptedBytes.Length -lt 72 -or [Text.Encoding]::ASCII.GetString($encryptedBytes, 0, 8) -ne "ARYABKP1") {
        throw "Encrypted secondary backup has an invalid or truncated header."
    }
    $authenticatedLength = $encryptedBytes.Length - 32
    $authenticatedBytes = [byte[]]::new($authenticatedLength)
    [Array]::Copy($encryptedBytes, 0, $authenticatedBytes, 0, $authenticatedLength)
    $actualTag = [byte[]]::new(32)
    [Array]::Copy($encryptedBytes, $authenticatedLength, $actualTag, 0, 32)
    $macDeriver = [System.Security.Cryptography.HMACSHA256]::new($backupEncryptionKey)
    try { $macKey = $macDeriver.ComputeHash([Text.Encoding]::ASCII.GetBytes("AryaBackupFileMac-v1")) }
    finally { $macDeriver.Dispose() }
    $mac = [System.Security.Cryptography.HMACSHA256]::new($macKey)
    try { $expectedTag = $mac.ComputeHash($authenticatedBytes) }
    finally {
        $mac.Dispose()
        [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($macKey)
    }
    if (-not [System.Security.Cryptography.CryptographicOperations]::FixedTimeEquals($expectedTag, $actualTag)) {
        throw "Encrypted secondary backup HMAC authentication failed."
    }

    $cipherLength = $authenticatedLength - 24
    if ($cipherLength -le 0 -or ($cipherLength % 16) -ne 0) { throw "Encrypted backup ciphertext length is invalid." }
    $iv = [byte[]]::new(16)
    [Array]::Copy($encryptedBytes, 8, $iv, 0, 16)
    $ciphertext = [byte[]]::new($cipherLength)
    [Array]::Copy($encryptedBytes, 24, $ciphertext, 0, $cipherLength)
    $aes = [System.Security.Cryptography.Aes]::Create()
    try {
        $aes.KeySize = 256
        $aes.BlockSize = 128
        $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
        $aes.Key = $backupEncryptionKey
        $aes.IV = $iv
        $decryptor = $aes.CreateDecryptor()
        try { $decryptedBytes = $decryptor.TransformFinalBlock($ciphertext, 0, $ciphertext.Length) }
        finally { $decryptor.Dispose() }
    } finally {
        $aes.Dispose()
        [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($iv)
    }
    $decryptedDump = Join-Path $temp "secondary-restored.dump"
    [System.IO.File]::WriteAllBytes($decryptedDump, $decryptedBytes)
    [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($decryptedBytes)

    $pgRestore = Join-Path $pgBin "pg_restore.exe"
    $psql = Join-Path $pgBin "psql.exe"
    if (!(Test-Path $pgRestore) -or !(Test-Path $psql)) { throw "PostgreSQL restore verification tools are missing." }
    & $createdb -h 127.0.0.1 -p $pgPort -U postgres arya_smoke_encrypted_restore
    if ($LASTEXITCODE -ne 0) { throw "Could not create the encrypted-backup restore database." }
    $encryptedRestoreDatabaseCreated = $true
    & $pgRestore --host=127.0.0.1 --port=$pgPort --username=postgres --dbname=arya_smoke_encrypted_restore --no-owner --exit-on-error $decryptedDump
    if ($LASTEXITCODE -ne 0) { throw "The decrypted SMB backup could not be restored by pg_restore." }
    $sourceContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0) { throw "Could not read source contractor count." }
    $restoredContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke_encrypted_restore -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0 -or $restoredContractors -ne $sourceContractors) {
        throw "Encrypted SMB restore failed: source contractors=$sourceContractors, restored contractors=$restoredContractors."
    }
    Write-Host "PASS: encrypted PostgreSQL backup was copied to SMB/UNC, HMAC-authenticated, decrypted and restored; contractor rows=$restoredContractors."

    $null = Invoke-WebRequest -Method Post -Uri "$url/api/backup/verify/release" -UseBasicParsing -TimeoutSec 10
    $baseBackup = Get-ChildItem (Join-Path $backupDirectory "PITR") -Directory -Filter "arya-base-*" | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
    if (!$baseBackup -or !(Test-Path (Join-Path $baseBackup.FullName "backup_manifest"))) { throw "A physical PostgreSQL base backup with manifest was not created." }
    & $pgVerifyBackup $baseBackup.FullName
    if ($LASTEXITCODE -ne 0) { throw "pg_verifybackup rejected the physical base backup." }
    $targetTime = [DateTime]::UtcNow.AddSeconds(3)
    Start-Sleep -Seconds 9
    & $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -v ON_ERROR_STOP=1 -c 'INSERT INTO public."PitrProbe" (id, value) VALUES (1, ''after-target'');'
    if ($LASTEXITCODE -ne 0) { throw "Could not create the post-target transaction for PITR verification." }
    $postInsertWalName = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT pg_walfile_name(pg_switch_wal() - 1)').Trim()
    if ($LASTEXITCODE -ne 0 -or $postInsertWalName -notmatch '^[0-9A-F]{24}$') { throw "Could not identify the exact post-target WAL segment for PITR verification: $postInsertWalName" }
    $postInsertWalPath = Join-Path $walArchive $postInsertWalName
    $archivedWalReady = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if (Test-Path -LiteralPath $postInsertWalPath -PathType Leaf) { $archivedWalReady = $true; break }
        Start-Sleep -Seconds 1
    }
    if (!$archivedWalReady) {
        $archiverDiagnostics = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d postgres -Atc "SELECT 'archived_count=' || archived_count || ', failed_count=' || failed_count || ', last_failed_wal=' || COALESCE(last_failed_wal, '') || ', last_failed_time=' || COALESCE(last_failed_time::text, '') || ', last_archived_wal=' || COALESCE(last_archived_wal, '') || ', last_archived_time=' || COALESCE(last_archived_time::text, '') FROM pg_stat_archiver; SHOW archive_command;") -join [Environment]::NewLine
        $archiverExitCode = $LASTEXITCODE
        $archiveFiles = (Get-ChildItem $walArchive -File -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name) -join ", "
        $pgLogTail = (Get-Content $pgLog -Tail 80 -ErrorAction SilentlyContinue) -join [Environment]::NewLine
        throw "PostgreSQL did not archive required WAL segment $postInsertWalName within 30 seconds (pg_stat_archiver exit=$archiverExitCode). Archiver diagnostics:$([Environment]::NewLine)$archiverDiagnostics$([Environment]::NewLine)Archive files:$([Environment]::NewLine)$archiveFiles$([Environment]::NewLine)PostgreSQL log:$([Environment]::NewLine)$pgLogTail"
    }
    $pitrRequest = @{ baseBackupDirectoryName = $baseBackup.Name; targetTimeUtc = $targetTime.ToString("o", [Globalization.CultureInfo]::InvariantCulture) }
    try {
        $pitrResponse = Invoke-WebRequest -Method Post -Uri "$url/api/backup/pitr/restore" -Headers @{ Authorization = "Bearer $adminToken" } -ContentType "application/json" -Body ($pitrRequest | ConvertTo-Json -Compress) -UseBasicParsing -TimeoutSec 1200
    } catch {
        $apiStderr = (Get-Content $stderr -Tail 160 -ErrorAction SilentlyContinue) -join "`n"
        $apiStdout = (Get-Content $stdout -Tail 160 -ErrorAction SilentlyContinue) -join "`n"
        $postgresLogTail = (Get-Content $pgLog -Tail 100 -ErrorAction SilentlyContinue) -join "`n"
        throw "PITR restore endpoint failed: $($_.Exception.Message)`nAPI stderr:`n$apiStderr`nAPI stdout:`n$apiStdout`nPostgreSQL log:`n$postgresLogTail"
    }
    if ($pitrResponse.StatusCode -ne 200) { throw "PITR restore endpoint failed: $($pitrResponse.Content)" }
    $recoveredRows = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM public."PitrProbe" WHERE id = 1').Trim()
    if ($LASTEXITCODE -ne 0 -or $recoveredRows -ne "0") { throw "PITR did not restore the expected pre-insert database state." }
    Write-Host "PASS: PostgreSQL WAL archive, pg_basebackup manifest verification, and point-in-time recovery to a pre-transaction target passed."
    # Verify a native PostgreSQL physical backup/restore cycle in an isolated database.
    $pgDump = Join-Path $pgBin "pg_dump.exe"
    $pgRestore = Join-Path $pgBin "pg_restore.exe"
    $psql = Join-Path $pgBin "psql.exe"
    if (!(Test-Path $pgDump) -or !(Test-Path $pgRestore) -or !(Test-Path $psql)) {
        throw "PostgreSQL backup/restore utilities were not packaged."
    }
    $dumpPath = Join-Path $temp "arya-smoke.dump"
    & $pgDump --host=127.0.0.1 --port=$pgPort --username=postgres --format=custom --no-owner --file=$dumpPath arya_smoke
    if ($LASTEXITCODE -ne 0 -or !(Test-Path $dumpPath) -or (Get-Item $dumpPath).Length -le 0) {
        throw "pg_dump failed to create a non-empty custom-format backup."
    }
    & $createdb -h 127.0.0.1 -p $pgPort -U postgres arya_restore
    if ($LASTEXITCODE -ne 0) { throw "Could not create the isolated PostgreSQL restore database." }
    & $pgRestore --host=127.0.0.1 --port=$pgPort --username=postgres --dbname=arya_restore --no-owner --exit-on-error $dumpPath
    if ($LASTEXITCODE -ne 0) { throw "pg_restore failed to restore the PostgreSQL backup." }
    $sourceContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0) { throw "Could not read source contractor count for restore verification." }
    $restoredContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_restore -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0 -or $restoredContractors -ne $sourceContractors) {
        throw "PostgreSQL restore verification failed: source contractors=$sourceContractors, restored contractors=$restoredContractors."
    }
    $sourceMigrations = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM "__EFMigrationsHistory"').Trim()
    $restoredMigrations = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_restore -Atc 'SELECT COUNT(*) FROM "__EFMigrationsHistory"').Trim()
    if ($LASTEXITCODE -ne 0 -or $restoredMigrations -ne $sourceMigrations) {
        throw "PostgreSQL migration history did not survive backup/restore."
    }

    # Exercise 50 simultaneous authenticated API reads and enforce a bounded response time.
    $loadTimer = [Diagnostics.Stopwatch]::StartNew()
    $loadResults = 1..50 | ForEach-Object -Parallel {
        $requestTimer = [Diagnostics.Stopwatch]::StartNew()
        try {
            $response = Invoke-WebRequest -Uri "$using:url/api/contractors" -Headers @{ Authorization = "Bearer $using:adminToken" } -UseBasicParsing -TimeoutSec 30
            $requestTimer.Stop()
            [pscustomobject]@{ Ok = ($response.StatusCode -eq 200); Status = [int]$response.StatusCode; ElapsedMs = $requestTimer.ElapsedMilliseconds }
        } catch {
            $requestTimer.Stop()
            [pscustomobject]@{ Ok = $false; Status = 0; ElapsedMs = $requestTimer.ElapsedMilliseconds; Error = $_.Exception.Message }
        }
    } -ThrottleLimit 50
    $loadTimer.Stop()
    $failedRequests = @($loadResults | Where-Object { !$_.Ok })
    if ($loadResults.Count -ne 50 -or $failedRequests.Count -gt 0) {
        throw "50-client PostgreSQL API load test failed: completed=$($loadResults.Count), failed=$($failedRequests.Count)."
    }
    $latencies = @($loadResults | ForEach-Object { [long]$_.ElapsedMs } | Sort-Object)
    $p95Index = [Math]::Min($latencies.Count - 1, [Math]::Ceiling($latencies.Count * 0.95) - 1)
    Write-Host "PASS: PostgreSQL pg_dump/pg_restore verified; contractor rows=$restoredContractors; 50 concurrent reads passed in $($loadTimer.ElapsedMilliseconds) ms; p95=$($latencies[$p95Index]) ms."

        # Prove the destructive test seeder fails closed on a Production database.
    if ($process -and !$process.HasExited) {
        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
        $process.WaitForExit(5000)
    }
    $contractorsBeforeGuard = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM public."Contractors"').Trim()
    if ($LASTEXITCODE -ne 0) { throw "Could not capture contractor count before the seeder safety check." }
    $env:ARYA_TEST_DATA_SEED_ON_START = "true"
    $env:ARYA_TEST_DATABASE = "arya_smoke"
    $guardStdout = Join-Path $temp "seeder-guard.out.log"
    $guardStderr = Join-Path $temp "seeder-guard.err.log"
    $guardProcess = Start-Process -FilePath $server -WorkingDirectory (Split-Path $server) -PassThru -WindowStyle Hidden -RedirectStandardOutput $guardStdout -RedirectStandardError $guardStderr
    if (!$guardProcess.WaitForExit(30000)) {
        Stop-Process -Id $guardProcess.Id -Force -ErrorAction SilentlyContinue
        throw "Destructive test seeder safety check did not terminate the Production API startup."
    }
    if ($guardProcess.ExitCode -eq 0) { throw "Destructive test seeder unexpectedly started against a Production database." }
    $guardOutput = (Get-Content $guardStdout -Raw -ErrorAction SilentlyContinue) + (Get-Content $guardStderr -Raw -ErrorAction SilentlyContinue)
    if ($guardOutput -notmatch "Development" -or $guardOutput -notmatch "loopback") {
        throw "Destructive test seeder did not fail with the expected environment and loopback guard."
    }
    $contractorsAfterGuard = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM public."Contractors"').Trim()
    if ($LASTEXITCODE -ne 0 -or $contractorsAfterGuard -ne $contractorsBeforeGuard) {
        throw "Production seeder guard changed contractor data: before=$contractorsBeforeGuard, after=$contractorsAfterGuard."
    }
    Remove-Item Env:ARYA_TEST_DATA_SEED_ON_START, Env:ARYA_TEST_DATABASE -ErrorAction SilentlyContinue
    Write-Host "PASS: destructive test seeder refused Production startup and preserved existing PostgreSQL contractor data."

# Verify the exact authentication-bypass mode used by the pre-release Windows desktop.
    if ($process -and !$process.HasExited) {
        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
        $process.WaitForExit(5000)
    }
    $env:IRP_PREVIEW_AUTH_BYPASS = "true"
    $env:ConnectionStrings__Irp = "Host=127.0.0.1;Port=$pgPort;Database=arya_smoke;Username=postgres;Pooling=true"
    $previewStdout = Join-Path $temp "preview-api.out.log"
    $previewStderr = Join-Path $temp "preview-api.err.log"
    $process = Start-Process -FilePath $server -WorkingDirectory (Split-Path $server) -PassThru -WindowStyle Hidden -RedirectStandardOutput $previewStdout -RedirectStandardError $previewStderr
    $previewReady = $false
    for ($i = 0; $i -lt 60; $i++) {
        if ($process.HasExited) { throw "Preview API exited during startup. $((Get-Content $previewStderr -Raw -ErrorAction SilentlyContinue))" }
        try {
            $health = Invoke-WebRequest -Uri "$url/health/ready" -UseBasicParsing -TimeoutSec 2
            if ($health.StatusCode -eq 200) { $previewReady = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (!$previewReady) { throw "Preview API did not become ready. $((Get-Content $previewStderr -Raw -ErrorAction SilentlyContinue))" }

    $previewStatus = Invoke-Api GET "/api/auth/preview-status" $null
    if ($previewStatus.StatusCode -ne 200 -or !(($previewStatus.Content | ConvertFrom-Json).enabled)) {
        throw "Preview authentication bypass was not enabled in the local API."
    }

    $previewLoginBlocked = $false
    try { Invoke-Api POST "/api/auth/login" $null @{ username = "admin"; password = "SmokeAdmin@12345" } | Out-Null }
    catch {
        if ([int]$_.Exception.Response.StatusCode -eq 403) { $previewLoginBlocked = $true } else { throw }
    }
    if (!$previewLoginBlocked) { throw "Password login must be blocked in preview mode." }

    $previewUsersBlocked = $false
    try { Invoke-Api GET "/api/users" $null | Out-Null }
    catch {
        if ([int]$_.Exception.Response.StatusCode -eq 403) { $previewUsersBlocked = $true } else { throw }
    }
    if (!$previewUsersBlocked) { throw "Preview Manager must not access user management." }

    $previewContractors = Invoke-Api GET "/api/contractors" $null
    if ($previewContractors.StatusCode -ne 200) { throw "Preview Manager should enter the application and read contractor data." }

    Write-Host "PASS: standard RBAC, reports, backup, and Windows preview mode (direct access, password login blocked, user management denied)."
}
finally {
    if ($process -and !$process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
    if (-not [string]::IsNullOrWhiteSpace($remoteCredentialTarget)) {
        & (Join-Path $env:SystemRoot "System32\cmdkey.exe") "/delete:$remoteCredentialTarget" | Out-Null
    }
    if ($encryptedRestoreDatabaseCreated -and (Test-Path (Join-Path $pgBin "dropdb.exe"))) {
        & (Join-Path $pgBin "dropdb.exe") -h 127.0.0.1 -p $pgPort -U postgres arya_smoke_encrypted_restore | Out-Null
    }
    if ($backupEncryptionKey) { [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($backupEncryptionKey) }
    if ((Test-Path $pgCtl) -and (Test-Path (Join-Path $pgData "PG_VERSION"))) {
        & $pgCtl -D $pgData -m fast -w stop | Out-Null
    }
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item Env:ASPNETCORE_URLS, Env:ASPNETCORE_ENVIRONMENT, Env:IRP_STORAGE, Env:IRP_PREVIEW_AUTH_BYPASS, Env:ConnectionStrings__Irp, Env:Jwt__Issuer, Env:Jwt__Audience, Env:Jwt__SigningKey, Env:IRP_ADMIN_USERNAME, Env:IRP_ADMIN_PASSWORD, Env:Arya__Backup__Directory, Env:Arya__Backup__AdminConnection, Env:Arya__Backup__PhysicalBaseBackupEnabled, Env:Arya__Backup__DataDirectory, Env:Arya__Backup__WalArchiveDirectory, Env:Arya__Backup__MinimumFreeSpaceMb, Env:Arya__Backup__SecondaryDirectory, Env:Arya__Backup__EncryptionKey -ErrorAction SilentlyContinue
}
) {
            throw "ARYA_TEST_REMOTE_SECONDARY_UNC must be a valid UNC share path."
        }

        $remoteServer = [regex]::Match($secondaryUnc, '^\\\\([^\\]+)\\').Groups[1].Value
        $remoteUsername = $env:ARYA_TEST_REMOTE_USERNAME
        $remotePassword = $env:ARYA_TEST_REMOTE_PASSWORD
        if ([string]::IsNullOrWhiteSpace($remoteUsername) -xor [string]::IsNullOrWhiteSpace($remotePassword)) {
            throw "Both remote SMB username and password secrets must be configured together."
        }
        if (-not [string]::IsNullOrWhiteSpace($remoteUsername)) {
            $remoteCredentialTarget = $remoteServer
            $cmdkey = Join-Path $env:SystemRoot "System32\cmdkey.exe"
            & $cmdkey "/add:$remoteServer" "/user:$remoteUsername" "/pass:$remotePassword" | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "Could not register temporary credentials for the remote SMB server." }
        }

        New-Item -ItemType Directory -Force -Path $secondaryUnc | Out-Null
        if (-not (Test-Path -LiteralPath $secondaryUnc)) {
            throw "Configured remote SMB/UNC destination is not accessible: $secondaryUnc"
        }
        Write-Host "Using configured remote SMB/UNC destination: $secondaryUnc"
    } else {
        $secondarySharePath = Join-Path $temp "secondary-share"
        New-Item -ItemType Directory -Force $secondarySharePath | Out-Null
        $driveLetter = [System.IO.Path]::GetPathRoot($secondarySharePath).Substring(0, 1)
        $relativeSharePath = $secondarySharePath.Substring(3).Replace("/", "\")
        $secondaryUnc = '\\localhost\' + $driveLetter + '$\' + $relativeSharePath
        if (-not (Test-Path -LiteralPath $secondaryUnc)) {
            throw "Runner administrative SMB/UNC path is not accessible: $secondaryUnc"
        }
        Write-Warning "Remote SMB/UNC integration was not run; configure ARYA_TEST_REMOTE_SECONDARY_UNC and optional credentials to test the operational file server."
    }
    $backupEncryptionKey = [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)
    $env:Arya__Backup__SecondaryDirectory = $secondaryUnc
    $env:Arya__Backup__EncryptionKey = [Convert]::ToBase64String($backupEncryptionKey)

    $process = Start-Process -FilePath $server -WorkingDirectory (Split-Path $server) -PassThru -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        if ($process.HasExited) { throw "Local API exited during startup. $((Get-Content $stderr -Raw -ErrorAction SilentlyContinue))" }
        try {
            $health = Invoke-WebRequest -Uri "$url/health/ready" -UseBasicParsing -TimeoutSec 2
            if ($health.StatusCode -eq 200) { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (!$ready) { throw "Local API did not become ready. $((Get-Content $stderr -Raw -ErrorAction SilentlyContinue))" }

    $login = Invoke-Api POST "/api/auth/login" $null @{ username = "admin"; password = "SmokeAdmin@12345" }
    $adminToken = ($login.Content | ConvertFrom-Json).accessToken
    if (!$adminToken) { throw "Admin login failed." }

    $users = Invoke-Api GET "/api/users" $adminToken
    if ($users.StatusCode -ne 200) { throw "Admin user list access failed." }

    $created = Invoke-Api POST "/api/users" $adminToken @{ username = "viewer"; password = "ViewerSmoke@12345"; role = "Viewer" }
    if ($created.StatusCode -ne 201) { throw "Admin could not create a Viewer account." }

    $managerCreated = Invoke-Api POST "/api/users" $adminToken @{ username = "manager"; password = "ManagerSmoke@12345"; role = "Manager" }
    if ($managerCreated.StatusCode -ne 201) { throw "Admin could not create a Manager account." }
    $managerLogin = Invoke-Api POST "/api/auth/login" $null @{ username = "manager"; password = "ManagerSmoke@12345" }
    $managerToken = ($managerLogin.Content | ConvertFrom-Json).accessToken
    if (!$managerToken) { throw "Manager login failed." }
    $managerContractor = Invoke-Api POST "/api/contractors" $managerToken @{ name = "Manager Smoke Contractor"; contractStartDate = "2026-12-09" }
    if ($managerContractor.StatusCode -ne 201) { throw "Manager should be able to manage contractor master data." }

    $managerContractorData = $managerContractor.Content | ConvertFrom-Json
    $contractorId = $managerContractorData.id
    $device = Invoke-Api POST "/api/devices" $managerToken @{
        code = "SMOKE-TRUCK"; name = "Smoke Truck"; type = "کامیون"; workRole = "بارگیرنده"; contractorId = $contractorId; identityMode = "name"
    }
    if ($device.StatusCode -ne 201) { throw "Manager could not register a contractor device." }
    $rate = Invoke-Api POST "/api/rates" $managerToken @{
        effectiveDate = "2026-12-09"; deviceCode = ""; rateType = "وزنی"; amount = 1000
    }
    if ($rate.StatusCode -ne 201) { throw "Manager could not register an effective weight rate." }

    $operatorCreated = Invoke-Api POST "/api/users" $adminToken @{ username = "operator"; password = "OperatorSmoke@12345"; role = "Operator" }
    if ($operatorCreated.StatusCode -ne 201) { throw "Admin could not create an Operator account." }
    $operatorLogin = Invoke-Api POST "/api/auth/login" $null @{ username = "operator"; password = "OperatorSmoke@12345" }
    $operatorToken = ($operatorLogin.Content | ConvertFrom-Json).accessToken
    if (!$operatorToken) { throw "Operator login failed." }

    $operatorOperationAllowed = $false
    try {
        Invoke-Api POST "/api/operations/weight" $operatorToken @{
            operationDate = "2026-12-09"; deviceCode = "UNKNOWN"; baseName = "Smoke"; weight = 1; services = 1
        } | Out-Null
    } catch {
        $status = [int]$_.Exception.Response.StatusCode
        if ($status -eq 400) { $operatorOperationAllowed = $true } elseif ($status -ne 403) { throw }
    }
    if (!$operatorOperationAllowed) { throw "Operator role should be allowed to submit operational entries." }

    $canonicalLoadTypes = Invoke-Api GET "/api/load-types" $managerToken
    $knownLoadTypes = @($canonicalLoadTypes.Content | ConvertFrom-Json)
    if (!($knownLoadTypes | Where-Object { $_.name -eq "کلینکر" })) {
        $createdLoadType = Invoke-Api POST "/api/load-types" $managerToken @{ name = "کلینکر" }
        if ($createdLoadType.StatusCode -ne 201) { throw "Manager could not create the canonical load type." }
    }

    $validOperation = Invoke-Api POST "/api/operations/weight" $operatorToken @{
        operationDate = "2026-12-09"; operationTime = "08:30"; deviceCode = "SMOKE-TRUCK";
        baseName = "Smoke Base"; cargoType = "کلینکر";
        origin = "معدن"; pella = "پله آزمایشی"; destination = "کارخانه"; weight = 2; services = 1
    }
    if ($validOperation.StatusCode -ne 201 -or ($validOperation.Content | ConvertFrom-Json).destination -ne "کارخانه") { throw "Operator could not create a valid weight operation with the new fields." }

    $hourV2 = Invoke-Api POST "/api/operations/hours" $operatorToken @{
        operationDate = "2026-12-09"; deviceCode = "SMOKE-TRUCK"; regularHours = 8; overtimeHours = 0;
        startTime = "07:00"; endTime = "16:00"; breakHours = 1; workType = "موظفی"; isApproved = $true; notes = "تست ساعات"
    }
    if ($hourV2.StatusCode -ne 201 -or !($hourV2.Content | ConvertFrom-Json).isApproved) { throw "New hours fields were not persisted." }

    $fuelPurchase = Invoke-Api POST "/api/fuel/purchases" $managerToken @{
        operationDate = "2026-12-09"; fuelType = "سوخت دولتی از شرکت نفت"; quantity = 100; unitPrice = 1000; supplier = "SMOKE"
    }
    if ($fuelPurchase.StatusCode -ne 201) { throw "Manager could not add fuel to the central tank." }
    $fuelOperation = Invoke-Api POST "/api/operations/fuel" $operatorToken @{
        operationDate = "2026-12-09"; deviceCode = "SMOKE-TRUCK"; fuelType = "سوخت دولتی از شرکت نفت"; purchase = 0; consumption = 10
    }
    if ($fuelOperation.StatusCode -ne 201) { throw "Operator could not create a fuel operation." }
    $fuelRows = Invoke-Api GET "/api/operations/fuel?from=2026-12-09&to=2026-12-09&deviceCode=SMOKE-TRUCK" $operatorToken
    $fuelPayload = $fuelRows.Content | ConvertFrom-Json
    $fuelData = @($fuelPayload.rows)
    if ($fuelRows.StatusCode -ne 200 -or [int]$fuelPayload.total -ne 1 -or $fuelData.Count -ne 1 -or [decimal]$fuelData[0].balance -ne 90) {
        throw "Fuel balance query did not return the expected filtered balance."
    }
    $fuelTypes = Invoke-Api GET "/api/fuel/types" $managerToken
    if (@($fuelTypes.Content | ConvertFrom-Json).Count -lt 3) { throw "Default fuel types were not seeded." }

    # Verify ComboBox-managed reference lists persist add, inline edit, deactivate and restore operations in PostgreSQL.
    $comboSuffix = [guid]::NewGuid().ToString("N").Substring(0, 8)
    $pellaName = "Combo Smoke Pella $comboSuffix"
    $pellaEditedName = "$pellaName Edited"
    $pellaCreate = Invoke-Api POST "/api/pellas" $managerToken @{ name = $pellaName }
    if ($pellaCreate.StatusCode -ne 201) { throw "ComboBox could not add a Pella through the API." }
    $pellaId = [int](($pellaCreate.Content | ConvertFrom-Json).id)
    $pellaEdit = Invoke-Api PUT "/api/pellas/$pellaId" $managerToken @{ name = $pellaEditedName }
    if ($pellaEdit.StatusCode -ne 200 -or ($pellaEdit.Content | ConvertFrom-Json).name -ne $pellaEditedName) { throw "ComboBox inline Pella edit was not persisted." }
    $pellaDeactivate = Invoke-Api PUT "/api/pellas/$pellaId/status" $managerToken @{ isActive = $false }
    if ($pellaDeactivate.StatusCode -ne 200 -or ($pellaDeactivate.Content | ConvertFrom-Json).isActive) { throw "ComboBox Pella delete/deactivation failed." }
    $pellaRestore = Invoke-Api PUT "/api/pellas/$pellaId/status" $managerToken @{ isActive = $true }
    if ($pellaRestore.StatusCode -ne 200 -or !($pellaRestore.Content | ConvertFrom-Json).isActive) { throw "ComboBox Pella restore failed." }
    $pellaList = Invoke-Api GET "/api/pellas" $managerToken
    if (!(@($pellaList.Content | ConvertFrom-Json) | Where-Object { $_.id -eq $pellaId -and $_.name -eq $pellaEditedName -and $_.isActive })) { throw "ComboBox Pella CRUD changes were not visible in PostgreSQL." }

    $categoryName = "Combo Smoke Category $comboSuffix"
    $categoryEditedName = "$categoryName Edited"
    $categoryCreate = Invoke-Api POST "/api/base-categories" $managerToken @{ name = $categoryName }
    if ($categoryCreate.StatusCode -ne 201) { throw "ComboBox could not add a base category through the API." }
    $categoryId = [int](($categoryCreate.Content | ConvertFrom-Json).id)
    $categoryEdit = Invoke-Api PUT "/api/base-categories/$categoryId" $managerToken @{ name = $categoryEditedName }
    if ($categoryEdit.StatusCode -ne 200 -or ($categoryEdit.Content | ConvertFrom-Json).name -ne $categoryEditedName) { throw "ComboBox inline base-category edit was not persisted." }
    $categoryDeactivate = Invoke-Api PUT "/api/base-categories/$categoryId/status" $managerToken @{ isActive = $false }
    if ($categoryDeactivate.StatusCode -ne 200 -or ($categoryDeactivate.Content | ConvertFrom-Json).isActive) { throw "ComboBox base-category delete/deactivation failed." }
    $categoryRestore = Invoke-Api PUT "/api/base-categories/$categoryId/status" $managerToken @{ isActive = $true }
    if ($categoryRestore.StatusCode -ne 200 -or !($categoryRestore.Content | ConvertFrom-Json).isActive) { throw "ComboBox base-category restore failed." }
    $categoryList = Invoke-Api GET "/api/base-categories" $managerToken
    if (!(@($categoryList.Content | ConvertFrom-Json) | Where-Object { $_.id -eq $categoryId -and $_.name -eq $categoryEditedName -and $_.isActive })) { throw "ComboBox base-category CRUD changes were not visible in PostgreSQL." }

    $fuelTypeName = "Combo Smoke Fuel $comboSuffix"
    $fuelTypeEditedName = "$fuelTypeName Edited"
    $fuelTypeCreate = Invoke-Api POST "/api/fuel/types" $managerToken @{ name = $fuelTypeName }
    if ($fuelTypeCreate.StatusCode -ne 201) { throw "ComboBox could not add a fuel type through the API." }
    $fuelTypeId = [int](($fuelTypeCreate.Content | ConvertFrom-Json).id)
    $fuelTypeEdit = Invoke-Api PUT "/api/fuel/types/$fuelTypeId" $managerToken @{ name = $fuelTypeEditedName }
    if ($fuelTypeEdit.StatusCode -ne 200 -or ($fuelTypeEdit.Content | ConvertFrom-Json).name -ne $fuelTypeEditedName) { throw "ComboBox inline fuel-type edit was not persisted." }
    $fuelTypeDeactivate = Invoke-Api PUT "/api/fuel/types/$fuelTypeId/status" $managerToken @{ isActive = $false }
    if ($fuelTypeDeactivate.StatusCode -ne 200 -or ($fuelTypeDeactivate.Content | ConvertFrom-Json).isActive) { throw "ComboBox fuel-type delete/deactivation failed." }
    $fuelTypeRestore = Invoke-Api PUT "/api/fuel/types/$fuelTypeId/status" $managerToken @{ isActive = $true }
    if ($fuelTypeRestore.StatusCode -ne 200 -or !($fuelTypeRestore.Content | ConvertFrom-Json).isActive) { throw "ComboBox fuel-type restore failed." }
    $managedFuelTypes = Invoke-Api GET "/api/fuel/types/manage" $managerToken
    if (!(@($managedFuelTypes.Content | ConvertFrom-Json) | Where-Object { $_.id -eq $fuelTypeId -and $_.name -eq $fuelTypeEditedName -and $_.isActive })) { throw "ComboBox fuel-type CRUD changes were not visible in PostgreSQL." }
    Write-Host "PASS: ComboBox Pella, base-category and fuel-type add/edit/deactivate/restore persisted through the API to PostgreSQL."
    $financeSummary = Invoke-Api GET "/api/finance/summary" $managerToken
    if ([decimal](($financeSummary.Content | ConvertFrom-Json).expense) -ne 100000) { throw "Fuel purchase was not recorded in finance expenses." }
    $incomeEntry = Invoke-Api POST "/api/finance/transactions" $managerToken @{
        transactionDate = "2026-12-09"; direction = "income"; category = "Smoke income"; amount = 250000; party = "SMOKE"
    }
    if ($incomeEntry.StatusCode -ne 201) { throw "Finance income entry failed." }

    $operatorMasterDataDenied = $false
    try { Invoke-Api POST "/api/contractors" $operatorToken @{ name = "Operator Must Not Create" } | Out-Null }
    catch { if ([int]$_.Exception.Response.StatusCode -eq 403) { $operatorMasterDataDenied = $true } else { throw } }
    if (!$operatorMasterDataDenied) { throw "Operator must not be allowed to create master-data contractors." }

    $viewerLogin = Invoke-Api POST "/api/auth/login" $null @{ username = "viewer"; password = "ViewerSmoke@12345" }
    $viewerToken = ($viewerLogin.Content | ConvertFrom-Json).accessToken
    if (!$viewerToken) { throw "Viewer login failed." }

    $read = Invoke-Api GET "/api/contractors" $viewerToken
    if ($read.StatusCode -ne 200) { throw "Viewer should be able to read contractor data." }

    $writeDenied = $false
    try { Invoke-Api POST "/api/contractors" $viewerToken @{ name = "Viewer Must Not Create" } | Out-Null }
    catch {
        $status = [int]$_.Exception.Response.StatusCode
        if ($status -eq 403) { $writeDenied = $true } else { throw }
    }
    if (!$writeDenied) { throw "Viewer write access was not denied." }

    $changePassword = Invoke-Api POST "/api/auth/change-password" $viewerToken @{ currentPassword = "ViewerSmoke@12345"; newPassword = "ViewerSmoke@67890" }
    if ($changePassword.StatusCode -ne 204) { throw "Self-service password change failed for Viewer role." }

    $report = Invoke-Api GET "/api/reports/contractor-monthly" $adminToken
    if ($report.StatusCode -ne 200) { throw "Monthly contractor report endpoint failed." }
    $reportRows = @($report.Content | ConvertFrom-Json)
    $contractorReport = $reportRows | Where-Object { $_.contractorName -eq "Manager Smoke Contractor" } | Select-Object -First 1
    if (!$contractorReport) { throw "Monthly report did not include the contractor's operation." }
    if ([decimal]$contractorReport.weight -ne 2 -or [int]$contractorReport.services -ne 1) { throw "Monthly report weight/service totals are incorrect." }
    if ([decimal]$contractorReport.grossAmount -ne 2000 -or [decimal]$contractorReport.retentionAmount -ne 200 -or [decimal]$contractorReport.netAmount -ne 1800) { throw "Monthly report gross, retention or net calculation is incorrect." }

    $xlsxReport = Invoke-WebRequest -Uri "$url/api/reports/contractor-monthly-xlsx" -Headers @{ Authorization = "Bearer $adminToken" } -UseBasicParsing
    if ($xlsxReport.StatusCode -ne 200 -or $xlsxReport.Headers["Content-Type"] -notlike "*spreadsheetml*") { throw "Monthly contractor Excel export failed." }

    $backupPath = Join-Path $temp "backup.json"
    $backup = Invoke-WebRequest -Uri "$url/api/admin/backup" -Headers @{ Authorization = "Bearer $adminToken" } -UseBasicParsing
    if ($backup.StatusCode -ne 200) { throw "Admin JSON backup export failed." }
    [System.IO.File]::WriteAllText($backupPath, $backup.Content)
    $backupJson = Get-Content $backupPath -Raw | ConvertFrom-Json
    if ($backupJson.format -ne "arya-json-backup-v1") { throw "Backup format marker is invalid." }
    if ($backupJson.users | Where-Object { $_.PSObject.Properties.Name -contains "PasswordHash" }) { throw "Backup must not export password hashes." }
    if (!$backupJson.fuelTypes -or !$backupJson.fuelPurchases -or !$backupJson.financialTransactions) { throw "Backup omitted fuel inventory or finance data." }

    # Verify a PostgreSQL physical base backup and recover to a point before a later committed row.
    $pgBaseBackup = Join-Path $pgBin "pg_basebackup.exe"
    $pgVerifyBackup = Join-Path $pgBin "pg_verifybackup.exe"
    $psql = Join-Path $pgBin "psql.exe"
    if (!(Test-Path $pgBaseBackup) -or !(Test-Path $pgVerifyBackup) -or !(Test-Path $psql)) { throw "PostgreSQL PITR utilities were not packaged." }
    & $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -v ON_ERROR_STOP=1 -c 'CREATE TABLE IF NOT EXISTS public."PitrProbe" (id integer PRIMARY KEY, value text NOT NULL);'
    if ($LASTEXITCODE -ne 0) { throw "Could not create the PITR probe table." }
    try {
        $verifyResponse = Invoke-WebRequest -Method Post -Uri "$url/api/backup/verify" -UseBasicParsing -TimeoutSec 600
    } catch {
        $apiStderr = (Get-Content $stderr -Tail 100 -ErrorAction SilentlyContinue) -join "`n"
        $apiStdout = (Get-Content $stdout -Tail 100 -ErrorAction SilentlyContinue) -join "`n"
        throw "Verified backup/PITR preparation endpoint failed: $($_.Exception.Message)`nAPI stderr:`n$apiStderr`nAPI stdout:`n$apiStdout"
    }
    if ($verifyResponse.StatusCode -ne 200) { throw "Verified backup/PITR preparation endpoint failed." }
    $verifyBody = $verifyResponse.Content | ConvertFrom-Json
    if (!$verifyBody.verified) { throw "Verified backup endpoint did not report success." }

    # وضعیت: فایل ثانویه روی SMB/UNC بررسی، HMAC آن احراز و سپس dump رمزگشایی‌شده واقعاً restore می‌شود.
    $encryptedDeadline = (Get-Date).AddSeconds(30)
    $encryptedBackup = $null
    do {
        $encryptedBackup = Get-ChildItem -LiteralPath $secondaryUnc -Filter "arya-*.dump.enc" -File -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
        if ($encryptedBackup) { break }
        Start-Sleep -Seconds 1
    } while ((Get-Date) -lt $encryptedDeadline)
    if (-not $encryptedBackup) { throw "Verified backup did not create an encrypted file on the SMB/UNC destination." }

    $encryptedBytes = [System.IO.File]::ReadAllBytes($encryptedBackup.FullName)
    if ($encryptedBytes.Length -lt 72 -or [Text.Encoding]::ASCII.GetString($encryptedBytes, 0, 8) -ne "ARYABKP1") {
        throw "Encrypted secondary backup has an invalid or truncated header."
    }
    $authenticatedLength = $encryptedBytes.Length - 32
    $authenticatedBytes = [byte[]]::new($authenticatedLength)
    [Array]::Copy($encryptedBytes, 0, $authenticatedBytes, 0, $authenticatedLength)
    $actualTag = [byte[]]::new(32)
    [Array]::Copy($encryptedBytes, $authenticatedLength, $actualTag, 0, 32)
    $macDeriver = [System.Security.Cryptography.HMACSHA256]::new($backupEncryptionKey)
    try { $macKey = $macDeriver.ComputeHash([Text.Encoding]::ASCII.GetBytes("AryaBackupFileMac-v1")) }
    finally { $macDeriver.Dispose() }
    $mac = [System.Security.Cryptography.HMACSHA256]::new($macKey)
    try { $expectedTag = $mac.ComputeHash($authenticatedBytes) }
    finally {
        $mac.Dispose()
        [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($macKey)
    }
    if (-not [System.Security.Cryptography.CryptographicOperations]::FixedTimeEquals($expectedTag, $actualTag)) {
        throw "Encrypted secondary backup HMAC authentication failed."
    }

    $cipherLength = $authenticatedLength - 24
    if ($cipherLength -le 0 -or ($cipherLength % 16) -ne 0) { throw "Encrypted backup ciphertext length is invalid." }
    $iv = [byte[]]::new(16)
    [Array]::Copy($encryptedBytes, 8, $iv, 0, 16)
    $ciphertext = [byte[]]::new($cipherLength)
    [Array]::Copy($encryptedBytes, 24, $ciphertext, 0, $cipherLength)
    $aes = [System.Security.Cryptography.Aes]::Create()
    try {
        $aes.KeySize = 256
        $aes.BlockSize = 128
        $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
        $aes.Key = $backupEncryptionKey
        $aes.IV = $iv
        $decryptor = $aes.CreateDecryptor()
        try { $decryptedBytes = $decryptor.TransformFinalBlock($ciphertext, 0, $ciphertext.Length) }
        finally { $decryptor.Dispose() }
    } finally {
        $aes.Dispose()
        [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($iv)
    }
    $decryptedDump = Join-Path $temp "secondary-restored.dump"
    [System.IO.File]::WriteAllBytes($decryptedDump, $decryptedBytes)
    [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($decryptedBytes)

    $pgRestore = Join-Path $pgBin "pg_restore.exe"
    $psql = Join-Path $pgBin "psql.exe"
    if (!(Test-Path $pgRestore) -or !(Test-Path $psql)) { throw "PostgreSQL restore verification tools are missing." }
    & $createdb -h 127.0.0.1 -p $pgPort -U postgres arya_smoke_encrypted_restore
    if ($LASTEXITCODE -ne 0) { throw "Could not create the encrypted-backup restore database." }
    $encryptedRestoreDatabaseCreated = $true
    & $pgRestore --host=127.0.0.1 --port=$pgPort --username=postgres --dbname=arya_smoke_encrypted_restore --no-owner --exit-on-error $decryptedDump
    if ($LASTEXITCODE -ne 0) { throw "The decrypted SMB backup could not be restored by pg_restore." }
    $sourceContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0) { throw "Could not read source contractor count." }
    $restoredContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke_encrypted_restore -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0 -or $restoredContractors -ne $sourceContractors) {
        throw "Encrypted SMB restore failed: source contractors=$sourceContractors, restored contractors=$restoredContractors."
    }
    Write-Host "PASS: encrypted PostgreSQL backup was copied to SMB/UNC, HMAC-authenticated, decrypted and restored; contractor rows=$restoredContractors."

    $null = Invoke-WebRequest -Method Post -Uri "$url/api/backup/verify/release" -UseBasicParsing -TimeoutSec 10
    $baseBackup = Get-ChildItem (Join-Path $backupDirectory "PITR") -Directory -Filter "arya-base-*" | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
    if (!$baseBackup -or !(Test-Path (Join-Path $baseBackup.FullName "backup_manifest"))) { throw "A physical PostgreSQL base backup with manifest was not created." }
    & $pgVerifyBackup $baseBackup.FullName
    if ($LASTEXITCODE -ne 0) { throw "pg_verifybackup rejected the physical base backup." }
    $targetTime = [DateTime]::UtcNow.AddSeconds(3)
    Start-Sleep -Seconds 9
    & $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -v ON_ERROR_STOP=1 -c 'INSERT INTO public."PitrProbe" (id, value) VALUES (1, ''after-target'');'
    if ($LASTEXITCODE -ne 0) { throw "Could not create the post-target transaction for PITR verification." }
    $postInsertWalName = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT pg_walfile_name(pg_switch_wal() - 1)').Trim()
    if ($LASTEXITCODE -ne 0 -or $postInsertWalName -notmatch '^[0-9A-F]{24}$') { throw "Could not identify the exact post-target WAL segment for PITR verification: $postInsertWalName" }
    $postInsertWalPath = Join-Path $walArchive $postInsertWalName
    $archivedWalReady = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if (Test-Path -LiteralPath $postInsertWalPath -PathType Leaf) { $archivedWalReady = $true; break }
        Start-Sleep -Seconds 1
    }
    if (!$archivedWalReady) {
        $archiverDiagnostics = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d postgres -Atc "SELECT 'archived_count=' || archived_count || ', failed_count=' || failed_count || ', last_failed_wal=' || COALESCE(last_failed_wal, '') || ', last_failed_time=' || COALESCE(last_failed_time::text, '') || ', last_archived_wal=' || COALESCE(last_archived_wal, '') || ', last_archived_time=' || COALESCE(last_archived_time::text, '') FROM pg_stat_archiver; SHOW archive_command;") -join [Environment]::NewLine
        $archiverExitCode = $LASTEXITCODE
        $archiveFiles = (Get-ChildItem $walArchive -File -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Name) -join ", "
        $pgLogTail = (Get-Content $pgLog -Tail 80 -ErrorAction SilentlyContinue) -join [Environment]::NewLine
        throw "PostgreSQL did not archive required WAL segment $postInsertWalName within 30 seconds (pg_stat_archiver exit=$archiverExitCode). Archiver diagnostics:$([Environment]::NewLine)$archiverDiagnostics$([Environment]::NewLine)Archive files:$([Environment]::NewLine)$archiveFiles$([Environment]::NewLine)PostgreSQL log:$([Environment]::NewLine)$pgLogTail"
    }
    $pitrRequest = @{ baseBackupDirectoryName = $baseBackup.Name; targetTimeUtc = $targetTime.ToString("o", [Globalization.CultureInfo]::InvariantCulture) }
    try {
        $pitrResponse = Invoke-WebRequest -Method Post -Uri "$url/api/backup/pitr/restore" -Headers @{ Authorization = "Bearer $adminToken" } -ContentType "application/json" -Body ($pitrRequest | ConvertTo-Json -Compress) -UseBasicParsing -TimeoutSec 1200
    } catch {
        $apiStderr = (Get-Content $stderr -Tail 160 -ErrorAction SilentlyContinue) -join "`n"
        $apiStdout = (Get-Content $stdout -Tail 160 -ErrorAction SilentlyContinue) -join "`n"
        $postgresLogTail = (Get-Content $pgLog -Tail 100 -ErrorAction SilentlyContinue) -join "`n"
        throw "PITR restore endpoint failed: $($_.Exception.Message)`nAPI stderr:`n$apiStderr`nAPI stdout:`n$apiStdout`nPostgreSQL log:`n$postgresLogTail"
    }
    if ($pitrResponse.StatusCode -ne 200) { throw "PITR restore endpoint failed: $($pitrResponse.Content)" }
    $recoveredRows = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM public."PitrProbe" WHERE id = 1').Trim()
    if ($LASTEXITCODE -ne 0 -or $recoveredRows -ne "0") { throw "PITR did not restore the expected pre-insert database state." }
    Write-Host "PASS: PostgreSQL WAL archive, pg_basebackup manifest verification, and point-in-time recovery to a pre-transaction target passed."
    # Verify a native PostgreSQL physical backup/restore cycle in an isolated database.
    $pgDump = Join-Path $pgBin "pg_dump.exe"
    $pgRestore = Join-Path $pgBin "pg_restore.exe"
    $psql = Join-Path $pgBin "psql.exe"
    if (!(Test-Path $pgDump) -or !(Test-Path $pgRestore) -or !(Test-Path $psql)) {
        throw "PostgreSQL backup/restore utilities were not packaged."
    }
    $dumpPath = Join-Path $temp "arya-smoke.dump"
    & $pgDump --host=127.0.0.1 --port=$pgPort --username=postgres --format=custom --no-owner --file=$dumpPath arya_smoke
    if ($LASTEXITCODE -ne 0 -or !(Test-Path $dumpPath) -or (Get-Item $dumpPath).Length -le 0) {
        throw "pg_dump failed to create a non-empty custom-format backup."
    }
    & $createdb -h 127.0.0.1 -p $pgPort -U postgres arya_restore
    if ($LASTEXITCODE -ne 0) { throw "Could not create the isolated PostgreSQL restore database." }
    & $pgRestore --host=127.0.0.1 --port=$pgPort --username=postgres --dbname=arya_restore --no-owner --exit-on-error $dumpPath
    if ($LASTEXITCODE -ne 0) { throw "pg_restore failed to restore the PostgreSQL backup." }
    $sourceContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0) { throw "Could not read source contractor count for restore verification." }
    $restoredContractors = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_restore -Atc 'SELECT COUNT(*) FROM "Contractors"').Trim()
    if ($LASTEXITCODE -ne 0 -or $restoredContractors -ne $sourceContractors) {
        throw "PostgreSQL restore verification failed: source contractors=$sourceContractors, restored contractors=$restoredContractors."
    }
    $sourceMigrations = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM "__EFMigrationsHistory"').Trim()
    $restoredMigrations = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_restore -Atc 'SELECT COUNT(*) FROM "__EFMigrationsHistory"').Trim()
    if ($LASTEXITCODE -ne 0 -or $restoredMigrations -ne $sourceMigrations) {
        throw "PostgreSQL migration history did not survive backup/restore."
    }

    # Exercise 50 simultaneous authenticated API reads and enforce a bounded response time.
    $loadTimer = [Diagnostics.Stopwatch]::StartNew()
    $loadResults = 1..50 | ForEach-Object -Parallel {
        $requestTimer = [Diagnostics.Stopwatch]::StartNew()
        try {
            $response = Invoke-WebRequest -Uri "$using:url/api/contractors" -Headers @{ Authorization = "Bearer $using:adminToken" } -UseBasicParsing -TimeoutSec 30
            $requestTimer.Stop()
            [pscustomobject]@{ Ok = ($response.StatusCode -eq 200); Status = [int]$response.StatusCode; ElapsedMs = $requestTimer.ElapsedMilliseconds }
        } catch {
            $requestTimer.Stop()
            [pscustomobject]@{ Ok = $false; Status = 0; ElapsedMs = $requestTimer.ElapsedMilliseconds; Error = $_.Exception.Message }
        }
    } -ThrottleLimit 50
    $loadTimer.Stop()
    $failedRequests = @($loadResults | Where-Object { !$_.Ok })
    if ($loadResults.Count -ne 50 -or $failedRequests.Count -gt 0) {
        throw "50-client PostgreSQL API load test failed: completed=$($loadResults.Count), failed=$($failedRequests.Count)."
    }
    $latencies = @($loadResults | ForEach-Object { [long]$_.ElapsedMs } | Sort-Object)
    $p95Index = [Math]::Min($latencies.Count - 1, [Math]::Ceiling($latencies.Count * 0.95) - 1)
    Write-Host "PASS: PostgreSQL pg_dump/pg_restore verified; contractor rows=$restoredContractors; 50 concurrent reads passed in $($loadTimer.ElapsedMilliseconds) ms; p95=$($latencies[$p95Index]) ms."

        # Prove the destructive test seeder fails closed on a Production database.
    if ($process -and !$process.HasExited) {
        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
        $process.WaitForExit(5000)
    }
    $contractorsBeforeGuard = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM public."Contractors"').Trim()
    if ($LASTEXITCODE -ne 0) { throw "Could not capture contractor count before the seeder safety check." }
    $env:ARYA_TEST_DATA_SEED_ON_START = "true"
    $env:ARYA_TEST_DATABASE = "arya_smoke"
    $guardStdout = Join-Path $temp "seeder-guard.out.log"
    $guardStderr = Join-Path $temp "seeder-guard.err.log"
    $guardProcess = Start-Process -FilePath $server -WorkingDirectory (Split-Path $server) -PassThru -WindowStyle Hidden -RedirectStandardOutput $guardStdout -RedirectStandardError $guardStderr
    if (!$guardProcess.WaitForExit(30000)) {
        Stop-Process -Id $guardProcess.Id -Force -ErrorAction SilentlyContinue
        throw "Destructive test seeder safety check did not terminate the Production API startup."
    }
    if ($guardProcess.ExitCode -eq 0) { throw "Destructive test seeder unexpectedly started against a Production database." }
    $guardOutput = (Get-Content $guardStdout -Raw -ErrorAction SilentlyContinue) + (Get-Content $guardStderr -Raw -ErrorAction SilentlyContinue)
    if ($guardOutput -notmatch "Development" -or $guardOutput -notmatch "loopback") {
        throw "Destructive test seeder did not fail with the expected environment and loopback guard."
    }
    $contractorsAfterGuard = (& $psql -h 127.0.0.1 -p $pgPort -U postgres -d arya_smoke -Atc 'SELECT COUNT(*) FROM public."Contractors"').Trim()
    if ($LASTEXITCODE -ne 0 -or $contractorsAfterGuard -ne $contractorsBeforeGuard) {
        throw "Production seeder guard changed contractor data: before=$contractorsBeforeGuard, after=$contractorsAfterGuard."
    }
    Remove-Item Env:ARYA_TEST_DATA_SEED_ON_START, Env:ARYA_TEST_DATABASE -ErrorAction SilentlyContinue
    Write-Host "PASS: destructive test seeder refused Production startup and preserved existing PostgreSQL contractor data."

# Verify the exact authentication-bypass mode used by the pre-release Windows desktop.
    if ($process -and !$process.HasExited) {
        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
        $process.WaitForExit(5000)
    }
    $env:IRP_PREVIEW_AUTH_BYPASS = "true"
    $env:ConnectionStrings__Irp = "Host=127.0.0.1;Port=$pgPort;Database=arya_smoke;Username=postgres;Pooling=true"
    $previewStdout = Join-Path $temp "preview-api.out.log"
    $previewStderr = Join-Path $temp "preview-api.err.log"
    $process = Start-Process -FilePath $server -WorkingDirectory (Split-Path $server) -PassThru -WindowStyle Hidden -RedirectStandardOutput $previewStdout -RedirectStandardError $previewStderr
    $previewReady = $false
    for ($i = 0; $i -lt 60; $i++) {
        if ($process.HasExited) { throw "Preview API exited during startup. $((Get-Content $previewStderr -Raw -ErrorAction SilentlyContinue))" }
        try {
            $health = Invoke-WebRequest -Uri "$url/health/ready" -UseBasicParsing -TimeoutSec 2
            if ($health.StatusCode -eq 200) { $previewReady = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (!$previewReady) { throw "Preview API did not become ready. $((Get-Content $previewStderr -Raw -ErrorAction SilentlyContinue))" }

    $previewStatus = Invoke-Api GET "/api/auth/preview-status" $null
    if ($previewStatus.StatusCode -ne 200 -or !(($previewStatus.Content | ConvertFrom-Json).enabled)) {
        throw "Preview authentication bypass was not enabled in the local API."
    }

    $previewLoginBlocked = $false
    try { Invoke-Api POST "/api/auth/login" $null @{ username = "admin"; password = "SmokeAdmin@12345" } | Out-Null }
    catch {
        if ([int]$_.Exception.Response.StatusCode -eq 403) { $previewLoginBlocked = $true } else { throw }
    }
    if (!$previewLoginBlocked) { throw "Password login must be blocked in preview mode." }

    $previewUsersBlocked = $false
    try { Invoke-Api GET "/api/users" $null | Out-Null }
    catch {
        if ([int]$_.Exception.Response.StatusCode -eq 403) { $previewUsersBlocked = $true } else { throw }
    }
    if (!$previewUsersBlocked) { throw "Preview Manager must not access user management." }

    $previewContractors = Invoke-Api GET "/api/contractors" $null
    if ($previewContractors.StatusCode -ne 200) { throw "Preview Manager should enter the application and read contractor data." }

    Write-Host "PASS: standard RBAC, reports, backup, and Windows preview mode (direct access, password login blocked, user management denied)."
}
finally {
    if ($process -and !$process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
    if ($encryptedRestoreDatabaseCreated -and (Test-Path (Join-Path $pgBin "dropdb.exe"))) {
        & (Join-Path $pgBin "dropdb.exe") -h 127.0.0.1 -p $pgPort -U postgres arya_smoke_encrypted_restore | Out-Null
    }
    if ($backupEncryptionKey) { [System.Security.Cryptography.CryptographicOperations]::ZeroMemory($backupEncryptionKey) }
    if ((Test-Path $pgCtl) -and (Test-Path (Join-Path $pgData "PG_VERSION"))) {
        & $pgCtl -D $pgData -m fast -w stop | Out-Null
    }
    Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item Env:ASPNETCORE_URLS, Env:ASPNETCORE_ENVIRONMENT, Env:IRP_STORAGE, Env:IRP_PREVIEW_AUTH_BYPASS, Env:ConnectionStrings__Irp, Env:Jwt__Issuer, Env:Jwt__Audience, Env:Jwt__SigningKey, Env:IRP_ADMIN_USERNAME, Env:IRP_ADMIN_PASSWORD, Env:Arya__Backup__Directory, Env:Arya__Backup__AdminConnection, Env:Arya__Backup__PhysicalBaseBackupEnabled, Env:Arya__Backup__DataDirectory, Env:Arya__Backup__WalArchiveDirectory, Env:Arya__Backup__MinimumFreeSpaceMb, Env:Arya__Backup__SecondaryDirectory, Env:Arya__Backup__EncryptionKey -ErrorAction SilentlyContinue
}
