package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"io"
)

// pbkdf2SHA256 implements RFC 2898 PBKDF2 with HMAC-SHA256.
func pbkdf2SHA256(password, salt []byte, iter, keyLen int) []byte {
	prf := hmac.New(sha256.New, password)
	hashLen := prf.Size()
	numBlocks := (keyLen + hashLen - 1) / hashLen

	var dk []byte
	u := make([]byte, hashLen)
	blockBuf := make([]byte, 4)

	for block := 1; block <= numBlocks; block++ {
		prf.Reset()
		prf.Write(salt)
		binary.BigEndian.PutUint32(blockBuf, uint32(block))
		prf.Write(blockBuf)
		dk = prf.Sum(dk)
		t := dk[len(dk)-hashLen:]
		copy(u, t)

		for i := 2; i <= iter; i++ {
			prf.Reset()
			prf.Write(u)
			u = prf.Sum(u[:0])
			for j := range t {
				t[j] ^= u[j]
			}
		}
	}
	return dk[:keyLen]
}

func deriveMasterKey(password, saltB64 string) (string, error) {
	salt, err := base64.StdEncoding.DecodeString(saltB64)
	if err != nil {
		return "", errors.New("invalid base64 salt: " + err.Error())
	}
	masterKey := pbkdf2SHA256([]byte(password), salt, 100000, 32)
	return base64.StdEncoding.EncodeToString(masterKey), nil
}

func encryptNoteRandomKey(plainB64 string) (keyB64, nonceB64, cipherB64 string, err error) {
	key := make([]byte, 32)
	if _, err := io.ReadFull(rand.Reader, key); err != nil {
		return "", "", "", err
	}

	keyB64 = base64.StdEncoding.EncodeToString(key)
	nonceB64, cipherB64, err = encryptWithKey(keyB64, plainB64)
	if err != nil {
		return "", "", "", err
	}
	return keyB64, nonceB64, cipherB64, nil
}

func encryptWithKey(keyB64, plainB64 string) (nonceB64, cipherB64 string, err error) {
	key, err := base64.StdEncoding.DecodeString(keyB64)
	if err != nil {
		return "", "", errors.New("invalid base64 key: " + err.Error())
	}
	plaintext, err := base64.StdEncoding.DecodeString(plainB64)
	if err != nil {
		return "", "", errors.New("invalid base64 plaintext: " + err.Error())
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", "", err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", "", err
	}

	ciphertext := gcm.Seal(nil, nonce, plaintext, nil)
	return base64.StdEncoding.EncodeToString(nonce), base64.StdEncoding.EncodeToString(ciphertext), nil
}

func decryptWithKey(keyB64, nonceB64, cipherB64 string) (string, error) {
	key, err := base64.StdEncoding.DecodeString(keyB64)
	if err != nil {
		return "", errors.New("invalid base64 key: " + err.Error())
	}
	nonce, err := base64.StdEncoding.DecodeString(nonceB64)
	if err != nil {
		return "", errors.New("invalid base64 nonce: " + err.Error())
	}
	ciphertext, err := base64.StdEncoding.DecodeString(cipherB64)
	if err != nil {
		return "", errors.New("invalid base64 ciphertext: " + err.Error())
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}

	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", errors.New("decryption/authentication failed: " + err.Error())
	}
	return base64.StdEncoding.EncodeToString(plaintext), nil
}

func generateECDHKeyPair() (privB64, pubB64 string, err error) {
	curve := ecdh.X25519()
	priv, err := curve.GenerateKey(rand.Reader)
	if err != nil {
		return "", "", err
	}
	return base64.StdEncoding.EncodeToString(priv.Bytes()),
		base64.StdEncoding.EncodeToString(priv.PublicKey().Bytes()),
		nil
}

func deriveSessionKey(privB64, peerPubB64 string) (string, error) {
	privBytes, err := base64.StdEncoding.DecodeString(privB64)
	if err != nil {
		return "", err
	}
	pubBytes, err := base64.StdEncoding.DecodeString(peerPubB64)
	if err != nil {
		return "", err
	}

	curve := ecdh.X25519()
	priv, err := curve.NewPrivateKey(privBytes)
	if err != nil {
		return "", err
	}
	peerPub, err := curve.NewPublicKey(pubBytes)
	if err != nil {
		return "", err
	}

	sharedSecret, err := priv.ECDH(peerPub)
	if err != nil {
		return "", err
	}
	sessionKey := sha256.Sum256(sharedSecret)
	return base64.StdEncoding.EncodeToString(sessionKey[:]), nil
}
