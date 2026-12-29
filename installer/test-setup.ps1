$ErrorActionPreference = 'Stop'
$root = "$env:RUNNER_TEMP\Déclic Party test"
$env:DECLIC_MANAGER_NO_BROWSER = '1'
$env:DECLIC_DATA_DIR = "$root\donnees"
$env:DECLIC_BACKUP_DIR = "$root\sauvegardes"
$env:Path = "$env:SystemRoot\System32;$env:SystemRoot"
function Install {
    $proc = Start-Process "$PSScriptRoot\output\Declic-Party-Setup.exe" -ArgumentList "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR=""$root"" /LOG=""$env:RUNNER_TEMP\setup-test.log""" -Wait -PassThru
    if ($proc.ExitCode) { Get-Content "$env:RUNNER_TEMP\setup-test.log" -Tail 30; throw 'Installation impossible' }
}
New-Item -ItemType Directory $root | Out-Null
Set-Content "$root\start-windows.cmd" 'exit /b 1'
Install
Set-Content "$root\app\.declic-local-marker" 'conserver'
Install
if ((Get-Content "$root\app\.declic-local-marker") -ne 'conserver') { throw 'Fichier perdu' }
Remove-Item "$root\app\.declic-local-marker"
foreach ($tool in 'ffprobe','ffmpeg') {
    & "$root\runtime\$tool.exe" -version | Select-Object -First 1
    if ($LASTEXITCODE) { throw "$tool absent" }
}
$dirty = & "$root\git\cmd\git.exe" -C "$root\app" status --porcelain
if ($LASTEXITCODE -or $dirty) { throw "Copie Git invalide : $dirty" }
$link = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Déclic Party.lnk'
if (!(Test-Path $link)) { throw 'Raccourci absent' }
Start-Process $link
$url = 'http://127.0.0.1:3099'
for ($i=0; $i -lt 60; $i++) {
    try {
        $html = (Invoke-WebRequest $url -TimeoutSec 3).Content
        if ($html -match "const token='([a-f0-9]{64})'") {
            $headers = @{'X-Declic-Manager'=$Matches[1]; Origin=$url}
            $status = Invoke-RestMethod "$url/status" -Headers $headers -TimeoutSec 5
            if ($status.state -eq 'running') { break }
        }
    } catch { $err = $_ }
    Start-Sleep 1
}
if ($status.state -ne 'running' -or $status.revision -ne $env:GITHUB_SHA) { throw "Démarrage impossible : $err $($status.logs)" }
foreach ($port in 3101,3102) {
    $page = Invoke-WebRequest "http://127.0.0.1:$port/" -TimeoutSec 10
    if ($page.StatusCode -ne 200 -or !$page.Content) { throw "Page absente sur $port" }
}
Invoke-RestMethod "$url/action" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"name":"stop"}'
