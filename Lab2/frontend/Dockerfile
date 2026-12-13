# Stage 1: Compile Go crypto module to WebAssembly
FROM golang:1.23-alpine AS wasm-builder

WORKDIR /wasm
COPY wasm-crypto/ ./

RUN GOOS=js GOARCH=wasm go build -o /out/crypto.wasm . && \
    if [ -f "$(go env GOROOT)/misc/wasm/wasm_exec.js" ]; then \
      cp "$(go env GOROOT)/misc/wasm/wasm_exec.js" /out/wasm_exec.js; \
    else \
      cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" /out/wasm_exec.js; \
    fi

# Stage 2: Node.js + npm + React + Tailwind frontend
FROM node:22-alpine

WORKDIR /app
COPY web/package*.json ./
RUN npm install

COPY web/ ./
COPY --from=wasm-builder /out/crypto.wasm /wasm-assets/crypto.wasm
COPY --from=wasm-builder /out/wasm_exec.js /wasm-assets/wasm_exec.js

EXPOSE 5173
CMD ["sh", "-c", "mkdir -p /app/public && cp /wasm-assets/crypto.wasm /wasm-assets/wasm_exec.js /app/public/ && npm run dev"]
