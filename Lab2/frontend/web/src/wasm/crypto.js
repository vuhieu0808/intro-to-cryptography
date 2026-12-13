let wasmReadyPromise = null;

export function initGoWasm() {
  if (wasmReadyPromise) return wasmReadyPromise;

  wasmReadyPromise = (async () => {
    if (typeof window.Go !== "function") {
      throw new Error("Không tìm thấy Go WASM runtime (wasm_exec.js)");
    }
    const go = new window.Go();
    const result = await WebAssembly.instantiateStreaming(
      fetch("/crypto.wasm"),
      go.importObject
    );
    go.run(result.instance);
    return true;
  })();

  return wasmReadyPromise;
}

export function bytesToBase64(uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < uint8Array.length; i += chunkSize) {
    const slice = uint8Array.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function textToBase64(text) {
  return bytesToBase64(new TextEncoder().encode(text));
}

export function base64ToText(b64) {
  return new TextDecoder().decode(base64ToBytes(b64));
}
