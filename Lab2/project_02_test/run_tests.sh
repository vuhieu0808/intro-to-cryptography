#!/usr/bin/env sh
set -eu

LAB_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "=== [1/2] Chay Unit Test Mat Ma (Go WASM Crypto Core) ==="
docker run --rm -v "$LAB_DIR/frontend/wasm-crypto:/src" -w /src golang:1.23-alpine sh -c "go test -v ./... && GOOS=js GOARCH=wasm go build -o /tmp/crypto.wasm ."

echo ""
echo "=== [2/2] Chay Integration Test Backend API (Auth, Notes, Share) ==="
docker run --rm -v "$LAB_DIR/backend:/src" -w /src golang:1.23-alpine sh -c "go mod tidy && go test -v ./..."

echo ""
echo "Tat ca test case da PASS!"
