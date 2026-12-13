package main

import (
	"encoding/base64"
	"testing"
)

func TestAESGCMEncryptDecryptAndIntegrity(t *testing.T) {
	original := "Mat khau bi mat cua Lab 02 - 2026"
	plainB64 := base64.StdEncoding.EncodeToString([]byte(original))

	key, nonce, ciphertext, err := encryptNoteRandomKey(plainB64)
	if err != nil {
		t.Fatalf("encryptNoteRandomKey failed: %v", err)
	}

	// 1. Valid key decrypts back to original plaintext
	decryptedB64, err := decryptWithKey(key, nonce, ciphertext)
	if err != nil {
		t.Fatalf("decryptWithKey failed: %v", err)
	}
	decryptedBytes, _ := base64.StdEncoding.DecodeString(decryptedB64)
	if string(decryptedBytes) != original {
		t.Fatalf("expected %q, got %q", original, string(decryptedBytes))
	}

	// 2. Wrong key must fail
	wrongKey, _, _, _ := encryptNoteRandomKey(plainB64)
	if _, err := decryptWithKey(wrongKey, nonce, ciphertext); err == nil {
		t.Fatal("expected decryption with wrong key to fail")
	}

	// 3. Tampering 1 bit of ciphertext must fail GCM authentication
	cipherBytes, _ := base64.StdEncoding.DecodeString(ciphertext)
	cipherBytes[0] ^= 0x01
	tamperedB64 := base64.StdEncoding.EncodeToString(cipherBytes)
	if _, err := decryptWithKey(key, nonce, tamperedB64); err == nil {
		t.Fatal("expected decryption of tampered ciphertext to fail")
	}
}

func TestPBKDF2MasterKeyAndKeyWrapping(t *testing.T) {
	salt := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef"))

	mk1, err := deriveMasterKey("MyStrongPass123", salt)
	if err != nil {
		t.Fatalf("deriveMasterKey failed: %v", err)
	}
	mk2, err := deriveMasterKey("MyStrongPass123", salt)
	if err != nil {
		t.Fatalf("deriveMasterKey repeat failed: %v", err)
	}
	if mk1 != mk2 {
		t.Fatal("expected deterministic Master Key for identical password and salt")
	}

	mkWrong, _ := deriveMasterKey("WrongPass", salt)
	if mk1 == mkWrong {
		t.Fatal("different passwords must derive different Master Keys")
	}

	// Wrap and unwrap a note key using Master Key
	noteKey, _, _, _ := encryptNoteRandomKey(base64.StdEncoding.EncodeToString([]byte("hello")))
	keyNonce, wrappedKey, err := encryptWithKey(mk1, noteKey)
	if err != nil {
		t.Fatalf("encryptWithKey failed: %v", err)
	}

	unwrappedKey, err := decryptWithKey(mk1, keyNonce, wrappedKey)
	if err != nil {
		t.Fatalf("unwrap note key failed: %v", err)
	}
	if unwrappedKey != noteKey {
		t.Fatalf("expected unwrapped key %q, got %q", noteKey, unwrappedKey)
	}
}

func TestECDHX25519KeyExchangeAndE2EEShare(t *testing.T) {
	alicePriv, alicePub, err := generateECDHKeyPair()
	if err != nil {
		t.Fatalf("alice keygen failed: %v", err)
	}
	bobPriv, bobPub, err := generateECDHKeyPair()
	if err != nil {
		t.Fatalf("bob keygen failed: %v", err)
	}

	sessionAlice, err := deriveSessionKey(alicePriv, bobPub)
	if err != nil {
		t.Fatalf("alice derive failed: %v", err)
	}
	sessionBob, err := deriveSessionKey(bobPriv, alicePub)
	if err != nil {
		t.Fatalf("bob derive failed: %v", err)
	}

	if sessionAlice != sessionBob {
		t.Fatalf("ECDH session keys do not match: %s != %s", sessionAlice, sessionBob)
	}

	// Alice wraps note key with session key; Bob unwraps it
	notePlain := base64.StdEncoding.EncodeToString([]byte("Top secret note"))
	noteKey, noteNonce, noteCipher, _ := encryptNoteRandomKey(notePlain)
	keyNonce, wrappedNoteKey, err := encryptWithKey(sessionAlice, noteKey)
	if err != nil {
		t.Fatalf("wrap note key with session key failed: %v", err)
	}

	bobNoteKey, err := decryptWithKey(sessionBob, keyNonce, wrappedNoteKey)
	if err != nil {
		t.Fatalf("bob unwrap note key failed: %v", err)
	}
	bobPlainB64, err := decryptWithKey(bobNoteKey, noteNonce, noteCipher)
	if err != nil {
		t.Fatalf("bob decrypt note failed: %v", err)
	}
	bobPlain, _ := base64.StdEncoding.DecodeString(bobPlainB64)
	if string(bobPlain) != "Top secret note" {
		t.Fatalf("expected %q, got %q", "Top secret note", string(bobPlain))
	}
}
