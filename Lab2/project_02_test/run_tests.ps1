$ErrorActionPreference = "Stop"

$LabDir = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $LabDir "backend"
$WasmDir = Join-Path $LabDir "frontend\wasm-crypto"

Write-Host "=== [1/2] Chay Unit Test Mat Ma (Go WASM Crypto Core) ===" -ForegroundColor Cyan
docker run --rm -v "${WasmDir}:/src" -w /src golang:1.23-alpine sh -c "go test -v ./... && GOOS=js GOARCH=wasm go build -o /tmp/crypto.wasm ."
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== [2/2] Chay Integration Test Backend API (Auth, Notes, Share) ===" -ForegroundColor Cyan
docker run --rm -v "${BackendDir}:/src" -w /src golang:1.23-alpine sh -c "go mod tidy && go test -v ./..."
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nTat ca test case da PASS!" -ForegroundColor Green
