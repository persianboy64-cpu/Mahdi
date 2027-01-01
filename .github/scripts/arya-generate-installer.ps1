$installerScript = @'
#define MyAppVersion "1.1.__ARYA_RUN_NUMBER__"
#define SourceDir "package"
#define IsDeltaBuild "no"
#define BaseVersion ""
#ifndef EnableRollbackFault
  #define EnableRollbackFault "no"
#endif
[Setup]
AppId={{A4F5B6E1-5D8C-4D30-9A2C-4A7A20261217}}
AppName=Arya Contractor Management
AppVersion={#MyAppVersion}
AppPublisher=Arya
DefaultDirName={autopf}\AryaContractorManagement
DefaultGroupName=Arya
OutputDir=.
OutputBaseFilename=Arya-Setup-Windows-x64-v1.1.__ARYA_RUN_NUMBER__
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=admin
WizardStyle=modern
SetupIconFile=IRP-V1\assets\arya.ico
UninstallDisplayIcon={app}\AryaContractorManagement.exe
DisableProgramGroupPage=yes
CloseApplications=force
AllowCancelDuringInstall=yes
RestartApplications=no
SetupLogging=yes
Uninstallable=yes
Compression=lzma2
SolidCompression=yes
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"
[Files]
#if EnableRollbackFault == "yes"
Source: "{#SourceDir}\rollback-test-payload.txt"; Flags: dontcopy noencryption
#endif
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\Arya"; Filename: "{app}\AryaContractorManagement.exe"; Check: not IsExtractOnly
Name: "{autodesktop}\Arya"; Filename: "{app}\AryaContractorManagement.exe"; Tasks: desktopicon; Check: not IsExtractOnly
[Run]
Filename: "{app}\\Prerequisites\\vc_redist.x64.exe"; Parameters: "/install /quiet /norestart"; StatusMsg: "Installing Microsoft Visual C++ runtime..."; Flags: waituntilterminated; Check: not IsExtractOnly
Filename: "{app}\AryaContractorManagement.exe"; Description: "Launch Arya"; Parameters: "{code:GetLaunchParameters}"; Check: ShouldLaunchApp; Flags: nowait runasoriginaluser
[Registry]
Root: HKLM64; Subkey: "Software\Arya\ContractorManagement"; ValueType: string; ValueName: "Version"; ValueData: "{#MyAppVersion}"; Flags: uninsdeletevalue; Check: not IsExtractOnly
[Code]
// وضعیت مرحله F: ساختار پیام‌های Win32 برای فرایند ۳۲بیتی نصب‌ساز با LongWord/Longint تعریف شده است؛ تغییر مجدد این بخش نیازمند تأیید مالک پروژه است.
type
  TInstallerPoint = record
    X, Y: Longint;
  end;
  TInstallerMessage = record
    hwnd: HWND;
    message: LongWord;
    wParam: LongWord;
    lParam: Longint;
    time: LongWord;
    pt: TInstallerPoint;
  end;

const
  INSTALLER_PM_REMOVE = 1;

var
  InstallBackupReady: Boolean;
  InstallCompleted: Boolean;
  BackupDirectory: String;
  DatabaseBackupDirectory: String;
  RollbackFaultInjected: Boolean;

procedure Sleep(dwMilliseconds: LongWord); external 'Sleep@kernel32.dll stdcall';
function PeekMessage(var Msg: TInstallerMessage; hWnd: HWND; wMsgFilterMin, wMsgFilterMax, wRemoveMsg: LongWord): Boolean; external 'PeekMessageW@user32.dll stdcall';
function TranslateMessage(const Msg: TInstallerMessage): Boolean; external 'TranslateMessage@user32.dll stdcall';
function DispatchMessage(const Msg: TInstallerMessage): Longint; external 'DispatchMessageW@user32.dll stdcall';

procedure PumpInstallerMessages();
var
  Msg: TInstallerMessage;
begin
  while PeekMessage(Msg, 0, 0, 0, INSTALLER_PM_REMOVE) do
  begin
    TranslateMessage(Msg);
    DispatchMessage(Msg);
  end;
end;

function InstallInProgressMarkerPath(): String;
begin
  Result := ExpandConstant('{localappdata}\\AryaContractorManagement\\Updates\\InstallInProgress.marker');
end;

function PreviousInstallDirectoryMarkerPath(): String;
begin
  Result := AddBackslash(ExtractFileDir(InstallInProgressMarkerPath())) + 'PreviousInstallDirectory.marker';
end;

function SavePreviousInstallDirectoryMarker(const Value: String): Boolean;
var
  MarkerLines: TArrayOfString;
begin
  SetArrayLength(MarkerLines, 1);
  MarkerLines[0] := Value;
  Result := SaveStringsToUTF8File(PreviousInstallDirectoryMarkerPath(), MarkerLines, False);
end;

function SaveInstallMarker(const Value: String): Boolean;
var
  MarkerLines: TArrayOfString;
begin
  SetArrayLength(MarkerLines, 1);
  MarkerLines[0] := Value;
  Result := SaveStringsToUTF8File(InstallInProgressMarkerPath(), MarkerLines, False);
end;

function RestorePreviousInstall(LaunchPreviousApp, RestoreApplicationFiles: Boolean): Boolean;
var
  Root, MarkerPath, AppDirectory, DataDirectory, PgCtlPath, RecoveryErrorPath, MarkerValue: String;
  MarkerLines, AppDirectoryLines: TArrayOfString;
  ResultCode: Integer;
begin
  Result := True;
  Root := ExpandConstant('{localappdata}\\AryaContractorManagement\\Updates');
  MarkerPath := InstallInProgressMarkerPath();
  if not FileExists(MarkerPath) then
    exit;

  Result := False;
  RecoveryErrorPath := AddBackslash(Root) + 'installer-recovery-error.log';
  if not LoadStringsFromFile(MarkerPath, MarkerLines) then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Could not read the interrupted-install marker.', False);
    exit;
  end;
  MarkerValue := '';
  if GetArrayLength(MarkerLines) > 0 then
    MarkerValue := MarkerLines[0];

  if MarkerValue = 'completed' then
  begin
    if FileExists(PreviousInstallDirectoryMarkerPath()) and not DeleteFile(PreviousInstallDirectoryMarkerPath()) then
    begin
      SaveStringToFile(RecoveryErrorPath, 'Could not remove the completed-install path manifest.', False);
      exit;
    end;
    if DeleteFile(MarkerPath) then
      Result := True
    else
      SaveStringToFile(RecoveryErrorPath, 'Could not remove the completed-install marker.', False);
    exit;
  end;

  BackupDirectory := AddBackslash(Root) + 'PreviousStable';
  if not DirExists(BackupDirectory) then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Interrupted installation detected but PreviousStable is missing.', False);
    exit;
  end;

  // وضعیت مرحله F: مسیر نصب قبلی پیش از شروع نصب در manifest پایدار ذخیره می‌شود؛ بازیابی به زمان‌بندی یا محتوای رجیستری Uninstall وابسته نیست.
  AppDirectory := '';
  if not LoadStringsFromFile(PreviousInstallDirectoryMarkerPath(), AppDirectoryLines) then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Interrupted installation detected but the previous install path manifest is missing or unreadable.', False);
    exit;
  end;
  if GetArrayLength(AppDirectoryLines) > 0 then
    AppDirectory := AppDirectoryLines[0];
  if (AppDirectory = '') or (Pos(#13, AppDirectory) > 0) or (Pos(#10, AppDirectory) > 0) then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Interrupted installation detected but the previous install path manifest is invalid.', False);
    exit;
  end;
  if RestoreApplicationFiles then
  begin
    Log('ROLLBACK_RECOVERY: restoring application files from PreviousStable after abrupt process termination.');
    if not Exec(
      ExpandConstant('{sys}\\robocopy.exe'),
      '"' + BackupDirectory + '" "' + AppDirectory + '" /MIR /R:2 /W:1',
      '', SW_HIDE, ewWaitUntilTerminated, ResultCode) or (ResultCode > 7) then
    begin
      SaveStringToFile(RecoveryErrorPath, 'Application file recovery failed. Robocopy exit code: ' + IntToStr(ResultCode), False);
      exit;
    end;
  end
  else
    Log('ROLLBACK_RECOVERY: application files are delegated to Inno Setup native rollback; restoring only the PostgreSQL data snapshot.');

  DatabaseBackupDirectory := '';
  if MarkerValue <> '' then
  begin
    if (Pos('PostgreSQL-', MarkerValue) <> 1) or (Pos('\', MarkerValue) > 0) or (Pos('/', MarkerValue) > 0) then
    begin
      SaveStringToFile(RecoveryErrorPath, 'Interrupted-install database backup name is invalid.', False);
      exit;
    end;
    DatabaseBackupDirectory := AddBackslash(Root) + MarkerValue;
    if not FileExists(AddBackslash(DatabaseBackupDirectory) + 'PG_VERSION') then
    begin
      SaveStringToFile(RecoveryErrorPath, 'Interrupted installation database backup is missing PG_VERSION.', False);
      exit;
    end;

    DataDirectory := ExpandConstant('{localappdata}\\AryaContractorManagement\\PostgreSQLData');
    PgCtlPath := AddBackslash(BackupDirectory) + 'PostgreSQL\\pgsql\\bin\\pg_ctl.exe';
    if not FileExists(PgCtlPath) then
    begin
      SaveStringToFile(RecoveryErrorPath, 'Previous PostgreSQL control utility is missing; database recovery stopped.', False);
      exit;
    end;
    if not Exec(PgCtlPath, '-D "' + DataDirectory + '" status', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
    begin
      SaveStringToFile(RecoveryErrorPath, 'Could not inspect PostgreSQL before interrupted-install recovery.', False);
      exit;
    end;
    if ResultCode = 0 then
    begin
      if (not Exec(PgCtlPath, '-D "' + DataDirectory + '" -m fast -w stop', '', SW_HIDE, ewWaitUntilTerminated, ResultCode))
        or (ResultCode <> 0) then
      begin
        SaveStringToFile(RecoveryErrorPath, 'Could not stop PostgreSQL before interrupted-install recovery.', False);
        exit;
      end;
    end
    else if ResultCode <> 3 then
    begin
      SaveStringToFile(RecoveryErrorPath, 'PostgreSQL status is unknown; database recovery stopped.', False);
      exit;
    end;

    Log('ROLLBACK_RECOVERY: restoring PostgreSQL data directory from the pre-update snapshot.');
    if not Exec(
      ExpandConstant('{sys}\\robocopy.exe'),
      '"' + DatabaseBackupDirectory + '" "' + DataDirectory + '" /MIR /R:2 /W:1',
      '', SW_HIDE, ewWaitUntilTerminated, ResultCode) or (ResultCode > 7) then
    begin
      SaveStringToFile(RecoveryErrorPath, 'PostgreSQL data recovery failed. Robocopy exit code: ' + IntToStr(ResultCode), False);
      exit;
    end;
  end;

  if not SaveInstallMarker('completed') then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Recovery completed but the completed-install marker could not be persisted.', False);
    exit;
  end;
  if FileExists(PreviousInstallDirectoryMarkerPath()) and not DeleteFile(PreviousInstallDirectoryMarkerPath()) then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Recovery completed but the install path manifest could not be removed.', False);
    exit;
  end;
  if not DeleteFile(MarkerPath) then
  begin
    SaveStringToFile(RecoveryErrorPath, 'Recovery completed but the interrupted-install marker could not be removed.', False);
    exit;
  end;
  DeleteFile(RecoveryErrorPath);
  Log('ROLLBACK_RECOVERY: application files and PostgreSQL data recovery completed.');
  if LaunchPreviousApp then
  begin
    if FileExists(AddBackslash(AppDirectory) + 'AryaContractorManagement.exe') then
      Exec(AddBackslash(AppDirectory) + 'AryaContractorManagement.exe', '', AppDirectory, SW_SHOWNORMAL, ewNoWait, ResultCode);
  end;
  Result := True;
end;

function InitializeSetup(): Boolean;
var
  InstalledVersion: String;
begin
  Result := RestorePreviousInstall(False, True);
  if not Result then
  begin
    MsgBox('بازیابی نصب ناقص قبلی موفق نبود. فایل installer-recovery-error.log را بررسی کنید؛ نصب جدید متوقف شد.', mbError, MB_OK);
    exit;
  end;
  Result := True;
  #if EnableRollbackFault == "yes"
  if Pos('/ROLLBACKRECOVERYONLY', Uppercase(GetCmdTail)) > 0 then
  begin
    Log('ROLLBACK_TEST: recovery-only startup restored the previous installation; stopping before a new installation.');
    Result := False;
    exit;
  end;
  #endif
  if '{#IsDeltaBuild}' = 'yes' then
  begin
    InstalledVersion := '';
    if not RegQueryStringValue(HKLM64, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{A4F5B6E1-5D8C-4D30-9A2C-4A7A20261217}_is1', 'DisplayVersion', InstalledVersion) then
      RegQueryStringValue(HKLM, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{A4F5B6E1-5D8C-4D30-9A2C-4A7A20261217}_is1', 'DisplayVersion', InstalledVersion);
    if InstalledVersion <> '{#BaseVersion}' then
    begin
      MsgBox('This delta installer requires version {#BaseVersion}. Detected: ' + InstalledVersion + '. Please install the full setup package instead.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

procedure CopyDirectoryRecursive(SourceDir, DestDir: String);
var
  FindRec: TFindRec;
  SourcePath, DestPath: String;
begin
  if not ForceDirectories(DestDir) then
    RaiseException('Cannot create backup directory: ' + DestDir);
  if FindFirst(AddBackslash(SourceDir) + '*', FindRec) then
  try
    repeat
      if (FindRec.Name <> '.') and (FindRec.Name <> '..') then
      begin
        SourcePath := AddBackslash(SourceDir) + FindRec.Name;
        DestPath := AddBackslash(DestDir) + FindRec.Name;
        if (FindRec.Attributes and FILE_ATTRIBUTE_DIRECTORY) <> 0 then
          CopyDirectoryRecursive(SourcePath, DestPath)
        else if not FileCopy(SourcePath, DestPath, False) then
          RaiseException('Cannot back up file: ' + SourcePath);
      end;
    until not FindNext(FindRec);
  finally
    FindClose(FindRec);
  end;
end;

procedure CreatePreUpdateBackup();
var
  Root, RollbackDir, TempDir, OldDir, DataDir, PreviousVersion, PgCtlPath: String;
  ResultCode: Integer;
begin
  if not DirExists(ExpandConstant('{app}')) then
    exit;

  Root := ExpandConstant('{localappdata}\AryaContractorManagement\Updates');
  if not ForceDirectories(Root) then
    RaiseException('Cannot create update backup directory.');

  RollbackDir := AddBackslash(Root) + 'PreviousStable';
  BackupDirectory := RollbackDir;
  TempDir := RollbackDir + '.new-' + GetDateTimeString('yyyymmddhhnnss', '-', ':');
  OldDir := RollbackDir + '.old';
  if DirExists(TempDir) then
    DelTree(TempDir, True, True, True);
  if not ForceDirectories(TempDir) then
    RaiseException('Cannot create temporary rollback directory.');

  CopyDirectoryRecursive(ExpandConstant('{app}'), TempDir);
  if DirExists(OldDir) then
    DelTree(OldDir, True, True, True);
  if DirExists(RollbackDir) then
    if not RenameFile(RollbackDir, OldDir) then
      RaiseException('Cannot rotate the previous rollback snapshot.');
  if not RenameFile(TempDir, RollbackDir) then
  begin
    if DirExists(OldDir) then RenameFile(OldDir, RollbackDir);
    RaiseException('Cannot activate the new rollback snapshot.');
  end;
  if DirExists(OldDir) then
    DelTree(OldDir, True, True, True);

  PreviousVersion := 'unknown';
  if not RegQueryStringValue(HKLM64, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{A4F5B6E1-5D8C-4D30-9A2C-4A7A20261217}_is1', 'DisplayVersion', PreviousVersion) then
    RegQueryStringValue(HKLM64, 'Software\Arya\ContractorManagement', 'Version', PreviousVersion);
  if not SaveStringToFile(AddBackslash(Root) + 'PreviousStable.version', PreviousVersion, False) then
    RaiseException('Cannot save the previous version number.');

  DatabaseBackupDirectory := '';
  DataDir := ExpandConstant('{localappdata}\\AryaContractorManagement\\PostgreSQLData');
  PgCtlPath := ExpandConstant('{app}\\PostgreSQL\\pgsql\\bin\\pg_ctl.exe');
  if FileExists(AddBackslash(DataDir) + 'PG_VERSION') then
  begin
    if not FileExists(PgCtlPath) then
      RaiseException('PostgreSQL control utility is missing; cannot create a safe database backup.');
    if not Exec(PgCtlPath, '-D "' + DataDir + '" status', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
      RaiseException('Cannot inspect PostgreSQL before update backup.');
    if ResultCode = 0 then
    begin
      if (not Exec(PgCtlPath, '-D "' + DataDir + '" -m fast -w stop', '', SW_HIDE, ewWaitUntilTerminated, ResultCode)) or (ResultCode <> 0) then
        RaiseException('Cannot stop PostgreSQL safely before update backup.');
    end
    else if ResultCode <> 3 then
      RaiseException('PostgreSQL status is unknown; refusing an unsafe database backup.');
    DatabaseBackupDirectory := 'PostgreSQL-' + GetDateTimeString('yyyymmddhhnnss', '-', ':');
    if not ForceDirectories(AddBackslash(Root) + DatabaseBackupDirectory) then
      RaiseException('Cannot create PostgreSQL backup directory.');
    CopyDirectoryRecursive(DataDir, AddBackslash(Root) + DatabaseBackupDirectory);
  end;
  if not SavePreviousInstallDirectoryMarker(ExpandConstant('{app}')) then
    RaiseException('Cannot persist the previous application install directory.');
  if not SaveInstallMarker(DatabaseBackupDirectory) then
    RaiseException('Cannot persist the interrupted-install recovery marker.');
  InstallBackupReady := True;
end;

function IsExtractOnly(): Boolean;
begin
  Result := Pos('/EXTRACTONLY', Uppercase(GetCmdTail)) > 0;
end;

function ShouldLaunchApp(): Boolean;
begin
  // وضعیت مرحله D: آزمون Uninstaller با /NOAUTOLAUNCH برنامه را فقط یک‌بار و به‌صورت صریح اجرا می‌کند؛ نصب عادی همچنان رفتار قبلی را دارد.
  Result := not IsExtractOnly() and (Pos('/NOAUTOLAUNCH', Uppercase(GetCmdTail)) = 0);
end;

function GetLaunchParameters(Param: String): String;
begin
  if Pos('/LANMODE', Uppercase(GetCmdTail)) > 0 then
    Result := '--lan'
  else
    Result := '';
end;

// وضعیت مرحله F: تزریق خطای Rollback فقط از ssInstall انجام می‌شود؛ Abort در این رویداد طبق قرارداد Inno Setup نصب را متوقف می‌کند.
#if EnableRollbackFault == "yes"
procedure InjectRollbackFaultAtInstallStart(WaitForKill: Boolean);
var
  FaultMarkerValue, PayloadPath, PartialPath, MarkerPath: String;
begin
  ExtractTemporaryFile('rollback-test-payload.txt');
  PayloadPath := ExpandConstant('{tmp}\rollback-test-payload.txt');
  PartialPath := ExpandConstant('{app}\rollback-install-probe.txt');
  MarkerPath := ExpandConstant('{localappdata}\AryaContractorManagement\Updates\rollback-fault-injected.marker');
  if not FileCopy(PayloadPath, PartialPath, False) then
    RaiseException('Could not copy the first rollback test payload into the previous installation directory.');
  if WaitForKill then
    FaultMarkerValue := 'after-first-file-install-waiting-for-kill'
  else
    FaultMarkerValue := 'after-first-file-install';
  if not SaveStringToFile(MarkerPath, FaultMarkerValue, False) then
    RaiseException('Could not persist the rollback fault-injection marker.');
  RollbackFaultInjected := True;
  Log('ROLLBACK_TEST: first real payload file copied after the pre-install snapshot was created.');
  if WaitForKill then
  begin
    Log('ROLLBACK_TEST: abrupt-termination mode; waiting for the external test runner to terminate Setup.');
    while True do
      Sleep(250);
  end;
  Log('ROLLBACK_TEST: deliberately aborting from CurStepChanged(ssInstall) after the first payload file copy.');
  Abort;
end;
#endif

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssInstall) and not IsExtractOnly() then
  begin
    CreatePreUpdateBackup();
    #if EnableRollbackFault == "yes"
    InjectRollbackFaultAtInstallStart(Pos('/ROLLBACKKILLTEST', Uppercase(GetCmdTail)) > 0);
    #endif
  end;
  if CurStep = ssPostInstall then
  begin
    InstallCompleted := True;
    if FileExists(InstallInProgressMarkerPath()) then
    begin
      if not SaveInstallMarker('completed') then
        Log('Could not mark the install as completed; recovery marker remains active.')
      else if FileExists(PreviousInstallDirectoryMarkerPath()) and not DeleteFile(PreviousInstallDirectoryMarkerPath()) then
        Log('Could not remove the completed-install path manifest; completed marker remains for cleanup.')
      else if not DeleteFile(InstallInProgressMarkerPath()) then
        Log('Could not remove the completed-install recovery marker.');
    end;
  end;
end;

procedure DeinitializeSetup();
var
  RestoreSucceeded: Boolean;
begin
  if RollbackFaultInjected then
  begin
    Log('ROLLBACK_TEST: DeinitializeSetup entered.');
    if not SaveStringToFile(ExpandConstant('{localappdata}\\AryaContractorManagement\\Updates\\rollback-deinitialize.marker'), 'deinitialize-setup', False) then
      Log('Could not write rollback DeinitializeSetup marker.');
    if not SaveStringToFile(ExpandConstant('{localappdata}\\AryaContractorManagement\\Updates\\rollback-restore-started.marker'), 'restore-started', False) then
      Log('ROLLBACK_TEST: could not write restore-started marker.');
  end;
  if InstallBackupReady and not InstallCompleted then
  begin
    Log('ROLLBACK_TEST: Arya restores the application files and PostgreSQL snapshot created before the injected partial file copy.');
    RestoreSucceeded := RestorePreviousInstall(True, False);
    if RollbackFaultInjected then
      if not SaveStringToFile(
        ExpandConstant('{localappdata}\\AryaContractorManagement\\Updates\\rollback-restore-finished.marker'),
        'restore-completed=' + IntToStr(Ord(RestoreSucceeded)), False) then
        Log('ROLLBACK_TEST: could not write restore-finished marker.');
    if not RestoreSucceeded then
      Log('ROLLBACK_TEST: automatic application/database rollback failed; recovery marker was preserved.');
  end;
end;
'@
$installerScript = $installerScript.Replace('__ARYA_RUN_NUMBER__', $env:ARYA_RUN_NUMBER)
$installerScript | Set-Content -Encoding UTF8 AryaSetup.iss
