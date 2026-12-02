@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. Install it from https://nodejs.org/
  exit /b 1
)

if not exist "node_modules\vinext\dist\cli.js" (
  echo Installing Daymark dependencies for the first run...
  call npm ci
  if errorlevel 1 exit /b 1
)

if not exist "dist\server\wrangler.json" (
  echo Preparing the local server...
  call npm run build
  if errorlevel 1 exit /b 1
)

echo Preparing the local notes database...
call node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file scripts/local-db.sql
if errorlevel 1 exit /b 1

echo.
echo Daymark will open at http://127.0.0.1:5173/desk
echo Keep this terminal open while using the app. Press Ctrl+C to stop.
echo.
call npm run dev
endlocal
