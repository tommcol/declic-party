@echo off
setlocal
title Declic Party - Gardez cette fenetre ouverte
set "PATH=%~dp0runtime;%~dp0git\cmd;%PATH%"
if not defined DECLIC_DATA_DIR set "DECLIC_DATA_DIR=%LOCALAPPDATA%\Declic Party\donnees"
if not defined DECLIC_BACKUP_DIR set "DECLIC_BACKUP_DIR=%LOCALAPPDATA%\Declic Party\sauvegardes"
cd /d "%~dp0app" || goto failure
"%~dp0runtime\node.exe" scripts\windows-manager.mjs
if not errorlevel 1 exit /b 0
:failure
echo Impossible de demarrer Declic Party. Verifiez si une autre fenetre est ouverte.
pause
exit /b 1
