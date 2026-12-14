@echo off
setlocal
cd /d "%~dp0"

set "PORT=4173"
set "URL=http://127.0.0.1:%PORT%/"
set "NODE_DIR=C:\nvm\v22.12.0"

if exist "%NODE_DIR%\node.exe" (
  set "PATH=%NODE_DIR%;%PATH%"
)

if not exist "dist\index.html" (
  where npm >nul 2>nul
  if not errorlevel 1 (
    if not exist "node_modules" (
      echo [SETUP] Installing dependencies...
      call npm install
    )
    echo [BUILD] Building production bundle into dist\...
    call npm run build
  )
)

if exist "dist\index.html" (
  if exist "%NODE_DIR%\node.exe" (
    if exist "node_modules\vite\bin\vite.js" (
      echo [START] Serving dist\ via Vite preview at %URL%
      start "" "%URL%"
      call "%NODE_DIR%\node.exe" "node_modules\vite\bin\vite.js" preview --port %PORT% --host 127.0.0.1
      goto :done
    )
  )
  where python >nul 2>nul
  if not errorlevel 1 (
    echo [START] Serving dist\ via Python http.server at %URL%
    start "" "%URL%"
    python -m http.server %PORT% --directory dist --bind 127.0.0.1
    goto :done
  )
  where node >nul 2>nul
  if not errorlevel 1 (
    if exist "node_modules\vite\bin\vite.js" (
      echo [START] Serving dist\ via Node Vite preview at %URL%
      start "" "%URL%"
      call node "node_modules\vite\bin\vite.js" preview --port %PORT% --host 127.0.0.1
      goto :done
    )
  )
)

where npm >nul 2>nul
if not errorlevel 1 (
  echo [START] Launching Vite dev server at http://127.0.0.1:5173/
  start "" "http://127.0.0.1:5173/"
  call npm run dev -- --port 5173 --host 127.0.0.1
  goto :done
)

echo [ERROR] Neither Node.js (with dist/node_modules) nor Python is available to serve the game.
pause
exit /b 1

:done
endlocal
