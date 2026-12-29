# Préparation sur la machine de compilation uniquement.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot\..
$out = "$PSScriptRoot\output\bundle"
if (Test-Path $out) { throw 'Utiliser un dossier de compilation neuf.' }
New-Item -ItemType Directory -Path "$out\runtime\node_modules" -Force | Out-Null
function CheckedGit {
    & git @args
    if ($LASTEXITCODE) { throw "Git : $args" }
}
# Un clone local neuf ne réutilise ni la configuration ni les identifiants du runner.
CheckedGit clone --no-hardlinks --single-branch -b show-experience . "$out\app"
CheckedGit -C "$out\app" remote set-url origin https://github.com/tommcol/declic-party.git
if ((CheckedGit -C "$out\app" rev-parse HEAD) -ne (CheckedGit rev-parse HEAD)) { throw 'Version incorrecte' }
# Inno ignore les répertoires cachés lors de la collecte par joker.
attrib.exe -H "$out\app\.git"
Move-Item -Force "$out\app\.git" "$out\repository"
if (!(Test-Path "$out\repository\HEAD")) { throw 'Révision Git absente' }
Copy-Item node_modules "$out\app\node_modules" -Recurse
$node = Split-Path (Get-Command node.exe).Source
Copy-Item "$node\node.exe","$node\LICENSE" "$out\runtime"
Copy-Item "$node\node_modules\npm" "$out\runtime\node_modules\npm" -Recurse
$gitHome = Split-Path (Split-Path (Get-Command git.exe).Source)
if (!(Test-Path "$gitHome\cmd\git.exe")) { throw 'Git Windows absent' }
Copy-Item $gitHome "$out\git" -Recurse -Force
$ff = Get-ChildItem "$env:ChocolateyInstall\lib\ffmpeg\tools" -Filter ffmpeg.exe -Recurse | Select-Object -First 1
if (!$ff) { throw 'FFmpeg absent' }
Copy-Item $ff.FullName,"$($ff.DirectoryName)\ffprobe.exe" "$out\runtime"
Get-ChildItem $ff.Directory.Parent.FullName -Filter 'LICENSE*' | Copy-Item -Destination "$out"
