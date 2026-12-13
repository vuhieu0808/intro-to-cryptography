//go:build js && wasm

package main

import "syscall/js"

func errObj(msg string) map[string]any {
	return map[string]any{"error": msg}
}

func goDeriveMasterKey(_ js.Value, args []js.Value) any {
	if len(args) < 2 {
		return errObj("expected 2 arguments: password, salt")
	}
	mk, err := deriveMasterKey(args[0].String(), args[1].String())
	if err != nil {
		return errObj(err.Error())
	}
	return map[string]any{"masterKey": mk}
}

func goEncryptNote(_ js.Value, args []js.Value) any {
	if len(args) < 1 {
		return errObj("missing base64Plaintext argument")
	}
	key, nonce, ciphertext, err := encryptNoteRandomKey(args[0].String())
	if err != nil {
		return errObj(err.Error())
	}
	return map[string]any{
		"key":        key,
		"nonce":      nonce,
		"ciphertext": ciphertext,
	}
}

func goEncryptWithKey(_ js.Value, args []js.Value) any {
	if len(args) < 2 {
		return errObj("expected 2 arguments: key, plaintext")
	}
	nonce, ciphertext, err := encryptWithKey(args[0].String(), args[1].String())
	if err != nil {
		return errObj(err.Error())
	}
	return map[string]any{
		"nonce":      nonce,
		"ciphertext": ciphertext,
	}
}

func goDecryptNote(_ js.Value, args []js.Value) any {
	if len(args) < 3 {
		return errObj("expected 3 arguments: key, nonce, ciphertext")
	}
	plaintext, err := decryptWithKey(args[0].String(), args[1].String(), args[2].String())
	if err != nil {
		return errObj(err.Error())
	}
	return map[string]any{"plaintext": plaintext}
}

func goGenerateECDHKeyPair(_ js.Value, _ []js.Value) any {
	priv, pub, err := generateECDHKeyPair()
	if err != nil {
		return errObj(err.Error())
	}
	return map[string]any{
		"privateKey": priv,
		"publicKey":  pub,
	}
}

func goDeriveSessionKey(_ js.Value, args []js.Value) any {
	if len(args) < 2 {
		return errObj("expected 2 arguments: privateKey, peerPublicKey")
	}
	sk, err := deriveSessionKey(args[0].String(), args[1].String())
	if err != nil {
		return errObj(err.Error())
	}
	return map[string]any{"sessionKey": sk}
}

func main() {
	js.Global().Set("goDeriveMasterKey", js.FuncOf(goDeriveMasterKey))
	js.Global().Set("goEncryptNote", js.FuncOf(goEncryptNote))
	js.Global().Set("goEncryptWithKey", js.FuncOf(goEncryptWithKey))
	js.Global().Set("goDecryptNote", js.FuncOf(goDecryptNote))
	js.Global().Set("goGenerateECDHKeyPair", js.FuncOf(goGenerateECDHKeyPair))
	js.Global().Set("goDeriveSessionKey", js.FuncOf(goDeriveSessionKey))

	// Keep the Go WASM runtime alive
	select {}
}
