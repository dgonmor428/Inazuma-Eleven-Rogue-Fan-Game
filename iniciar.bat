@echo off
rem Abre el juego en el navegador con un servidor local (necesita Node.js o Python).
rem Puerto 3080 (si esta ocupado, Node prueba el siguiente libre y abre ese).
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node server.js 3080 --abrir
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:3080
  python -m http.server 3080 --bind 127.0.0.1
  goto :eof
)
echo No se ha encontrado Node.js ni Python. Instala uno de los dos (ver README.md).
pause
