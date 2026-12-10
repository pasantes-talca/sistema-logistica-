$ErrorActionPreference = 'Stop'
$talcaRoot = Split-Path -Parent $PSScriptRoot
$env:TALCA_FRONTEND_ROOT = (Join-Path $talcaRoot 'frontend\dist').Replace('\', '/')
$talcaCaddy = Join-Path $PSScriptRoot 'caddy.exe'
if (-not (Test-Path -LiteralPath $talcaCaddy)) {
    throw 'Falta deploy\caddy.exe. Descargar Caddy para Windows desde https://caddyserver.com/download (no descargar módulos adicionales).'
}
if (-not (Test-Path -LiteralPath (Join-Path $env:TALCA_FRONTEND_ROOT 'index.html'))) {
    throw 'Falta frontend\dist\index.html. Ejecutar npm.cmd run build desde frontend.'
}
& $talcaCaddy validate --config (Join-Path $PSScriptRoot 'Caddyfile') --adapter caddyfile
if ($LASTEXITCODE -ne 0) { throw 'La configuración de Caddy no es válida. No se inició el proxy.' }
& $talcaCaddy run --config (Join-Path $PSScriptRoot 'Caddyfile') --adapter caddyfile
exit $LASTEXITCODE
