@echo off
setlocal
cd /d "%~dp0.."
echo === DECLIC PARTY - PC de preparation musicale ===
where node >nul 2>nul || (echo Installer Node.js 22 LTS, puis relancer ce fichier. & pause & exit /b 1)
where ffmpeg >nul 2>nul || (echo Installer FFmpeg et ajouter son dossier bin au PATH. & pause & exit /b 1)
where ffprobe >nul 2>nul || (echo FFprobe est requis avec FFmpeg. & pause & exit /b 1)
node -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)" || (echo Node.js 22 ou plus recent requis. & pause & exit /b 1)
if not exist node_modules\ws\package.json (
 echo Premier demarrage : installation des dependances Node.js.
 call npm ci --omit=dev
 if errorlevel 1 (echo Installation echouee. & pause & exit /b 1)
)
set "DECLIC_DATA_DIR=%CD%\.declic-preparation"
where allin1 >nul 2>nul
if not errorlevel 1 if not defined DECLIC_ALLIN1_BIN set "DECLIC_ALLIN1_BIN=allin1"
echo Les dossiers MP3 et de synchronisation sont configurables dans Music Studio.
echo Fermer la fenetre ou Ctrl+C pour arreter le serveur.
echo Quand le serveur affiche son adresse, ouvrir http://localhost:3103
start "" "http://localhost:3103"
node dev.mjs --port 3103 --rehearsal-port 3104
pause
