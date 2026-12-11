@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" (
  echo Falta backend\.venv. Preparar el entorno Python antes de iniciar.
  exit /b 1
)
if not exist "frontend\dist\index.html" (
  echo Falta compilar React. Ejecutar npm.cmd run build desde frontend.
  exit /b 1
)
cd backend
".venv\Scripts\python.exe" manage.py servir_logistica --settings=config.production
exit /b %errorlevel%
