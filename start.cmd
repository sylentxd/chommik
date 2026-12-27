@echo off
rem Runs Chommik on this computer, accounts included, and opens it in its own window.
cd /d "%~dp0worker"
if not exist node_modules call npm install
call npx wrangler d1 execute chommik --local --file schema.sql >nul
start "" cmd /c "timeout /t 6 >nul & start chrome --app=http://localhost:8787"
call npx wrangler dev
