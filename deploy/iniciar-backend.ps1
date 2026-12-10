$ErrorActionPreference = 'Stop'
$talcaRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath (Join-Path $talcaRoot 'backend')
$env:TALCA_BEHIND_PROXY = 'True'
$env:DEBUG = 'False'
# No abrir a la LAN/Internet: solo Caddy debe comunicarse con Waitress.
& '.\.venv\Scripts\python.exe' -m waitress --listen=127.0.0.1:8002 config.wsgi:application
exit $LASTEXITCODE
