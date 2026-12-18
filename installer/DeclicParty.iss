[Setup]
AppId=DeclicParty.GrandSoir
AppName=Déclic Party
AppVersion=1.0
DefaultDirName={localappdata}\Programs\Declic Party
DisableDirPage=yes
DefaultGroupName=Déclic Party
PrivilegesRequired=lowest
OutputDir=output
OutputBaseFilename=Declic-Party-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName=Déclic Party (données conservées)
[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"
[Files]
Source: "install-windows.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "start-windows.cmd"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{autodesktop}\Déclic Party"; Filename: "{app}\start-windows.cmd"; WorkingDir: "{app}"
Name: "{group}\Déclic Party"; Filename: "{app}\start-windows.cmd"; WorkingDir: "{app}"
[Run]
Filename: "{cmd}"; Parameters: "/C ""{app}\start-windows.cmd"""; Description: "Démarrer Déclic Party"; Flags: postinstall nowait skipifsilent
[Code]
procedure CurStepChanged(CurStep: TSetupStep);
var ResultCode: Integer;
begin
  if CurStep = ssPostInstall then
  begin
    if not Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
      '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\install-windows.ps1') + '"',
      ExpandConstant('{app}'), SW_SHOW, ewWaitUntilTerminated, ResultCode) then
      RaiseException('Impossible de lancer la préparation de Déclic Party.');
    if ResultCode <> 0 then
      RaiseException('La préparation de Déclic Party a échoué. Les données existantes sont conservées.');
  end;
end;
