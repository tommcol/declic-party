[Setup]
AppId=DeclicParty.GrandSoir
AppName=Déclic Party
AppVersion=2.0
ArchitecturesAllowed=x64compatible
SetupLogging=yes
DefaultDirName={localappdata}\Programs\Declic Party
DisableDirPage=yes
DefaultGroupName=Déclic Party
PrivilegesRequired=lowest
OutputDir=output
OutputBaseFilename=Declic-Party-Setup
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName=Déclic Party (données conservées)
[Languages]
Name: "french"; MessagesFile: "compiler:Languages\French.isl"
[Files]
Source: "output\bundle\runtime\*"; DestDir: "{app}\runtime"; Flags: ignoreversion recursesubdirs
Source: "output\bundle\git\*"; DestDir: "{app}\git"; Flags: ignoreversion recursesubdirs
Source: "output\bundle\LICENSE*"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist
Source: "output\bundle\app\*"; DestDir: "{app}\app"; Flags: ignoreversion recursesubdirs createallsubdirs uninsneveruninstall; Check: NewApp
Source: "output\bundle\repository\*"; DestDir: "{app}\app\.git"; Flags: ignoreversion recursesubdirs createallsubdirs uninsneveruninstall; Check: NewApp
Source: "start-windows.cmd"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{autodesktop}\Déclic Party"; Filename: "{app}\start-windows.cmd"; WorkingDir: "{app}"
Name: "{group}\Déclic Party"; Filename: "{app}\start-windows.cmd"; WorkingDir: "{app}"
[Run]
Filename: "{cmd}"; Parameters: "/C ""{app}\start-windows.cmd"""; Description: "Démarrer Déclic Party"; Flags: postinstall nowait skipifsilent
[Dirs]
Name: "{userdocs}\Declic Party\MP3"; Flags: uninsneveruninstall
Name: "{userdocs}\Declic Party\Karaokes"; Flags: uninsneveruninstall
Name: "{userdocs}\Declic Party\Jingles"; Flags: uninsneveruninstall
Name: "{userdocs}\Declic Party\Effets-sonores"; Flags: uninsneveruninstall
[Code]
var Fresh: Boolean;

function NewApp: Boolean;
begin
  Result := Fresh;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var Path: String;
begin
  Path := ExpandConstant('{app}\app');
  Fresh := not DirExists(Path);
  Result := '';
  if not Fresh then
    if not (FileExists(Path + '\scripts\windows-manager.mjs') and
            FileExists(Path + '\.git\HEAD') and FileExists(Path + '\node_modules\ws\package.json')) then
      Result := 'Installation incomplète. Fermez Déclic Party et renommez le dossier ' + Path + ' en app-ancien avant de réessayer. Vos fichiers sont conservés.';
end;
