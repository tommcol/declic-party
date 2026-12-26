@echo off
setlocal
cd /d "%~dp0app" || exit /b 1
set "PATH=%ProgramFiles%\nodejs;%ProgramFiles%\Git\cmd;%LOCALAPPDATA%\Programs\Git\cmd;%LOCALAPPDATA%\Programs\nodejs;%PATH%"
if not exist scripts\windows-manager.mjs (
 echo Le lanceur est introuvable. Relancez l'installation.
 pause
 exit /b 1
)
if not defined DECLIC_DATA_DIR set "DECLIC_DATA_DIR=%LOCALAPPDATA%\Declic Party\donnees"
if not defined DECLIC_BACKUP_DIR set "DECLIC_BACKUP_DIR=%LOCALAPPDATA%\Declic Party\sauvegardes"
set "PATH=%LOCALAPPDATA%\Microsoft\WinGet\Links;%PATH%"
node scripts\windows-manager.mjs
if errorlevel 1 pause
