$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path
    foreach ($dir in @("$env:ProgramFiles\nodejs", "$env:ProgramFiles\Git\cmd", "$env:LOCALAPPDATA\Programs\Git\cmd", "$env:LOCALAPPDATA\Programs\nodejs", "$env:LOCALAPPDATA\Microsoft\WinGet\Links")) {
        if (Test-Path $dir) { $env:Path = "$dir;" + $env:Path }
    }
}
function Run-Checked([string]$program, [string[]]$arguments) {
    & $program @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program a échoué ($LASTEXITCODE)." }
}
function Install-Prerequisite([string]$id) {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw "Installez App Installer depuis le Microsoft Store, puis relancez l'installation." }
    Run-Checked 'winget' @('install','--id',$id,'--exact','--source','winget','--accept-package-agreements','--accept-source-agreements','--disable-interactivity')
    Refresh-Path
}
try {
    Refresh-Path
    if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) { Install-Prerequisite 'Git.Git' }
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { Install-Prerequisite 'OpenJS.NodeJS.LTS' }
    Run-Checked 'node.exe' @('-e',"const [major,minor]=process.versions.node.split('.').map(Number);if(major<22||(major===22&&minor<12))process.exit(1)")
    if (-not (Get-Command ffmpeg.exe -ErrorAction SilentlyContinue) -or -not (Get-Command ffprobe.exe -ErrorAction SilentlyContinue)) {
        Install-Prerequisite 'Gyan.FFmpeg'
        if (-not (Get-Command ffmpeg.exe -ErrorAction SilentlyContinue) -or -not (Get-Command ffprobe.exe -ErrorAction SilentlyContinue)) { throw 'FFmpeg et FFprobe introuvables après installation.' }
    }
    $app = Join-Path $PSScriptRoot 'app'
    if (Test-Path $app) {
        if (-not (Test-Path (Join-Path $app '.git'))) { throw 'Un dossier app existant ne peut pas être remplacé.' }
        if (-not (Test-Path (Join-Path $app 'scripts\windows-manager.mjs'))) { throw "Mettez d’abord à jour Déclic Party depuis son ancienne interface, puis relancez cet installateur." }
        Write-Host 'Installation existante conservée. Utilisez le bouton de mise à jour dans Déclic Party.'
    } else {
        Run-Checked 'git.exe' @('clone','--branch','show-experience','--single-branch','https://github.com/tommcol/declic-party.git',$app)
    }
    if (-not (Test-Path (Join-Path $app 'node_modules\ws\package.json'))) {
        Push-Location $app
        try { Run-Checked 'npm.cmd' @('ci','--omit=dev','--ignore-scripts') } finally { Pop-Location }
    }
    $media = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Declic Party'
    foreach ($name in @('MP3','Karaokes','Jingles','Effets-sonores')) { New-Item -ItemType Directory -Force -Path (Join-Path $media $name) | Out-Null }
    Write-Host 'Installation terminée.'
    exit 0
} catch {
    Write-Host "`nInstallation interrompue : $_" -ForegroundColor Red
    if (-not $env:CI) { Read-Host 'Appuyez sur Entrée pour fermer' | Out-Null }
    exit 1
}
