@echo off
setlocal
cd /d "%~dp0app" || exit /b 1
set "PATH=%ProgramFiles%\nodejs;%ProgramFiles%\Git\cmd;%LOCALAPPDATA%\Programs\Git\cmd;%LOCALAPPDATA%\Programs\nodejs;%PATH%"
if not exist scripts\launcher.mjs (
 echo Le lanceur est introuvable. Relancez l'installation.
 pause
 exit /b 1
)
if not defined DECLIC_DATA_DIR set "DECLIC_DATA_DIR=%LOCALAPPDATA%\Declic Party\donnees"
if not defined DECLIC_BACKUP_DIR set "DECLIC_BACKUP_DIR=%LOCALAPPDATA%\Declic Party\sauvegardes"
set "DECLIC_OPEN_BROWSER=1"
node scripts\launcher.mjs --port 3000
if errorlevel 1 pause
