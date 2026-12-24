package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"lab2-backend/auth"
	"lab2-backend/notes"
	"lab2-backend/share"
	"lab2-backend/store"
)

type testEnv struct {
	handler    http.Handler
	userStore  *store.UserStore
	noteStore  *store.NoteStore
	shareStore *store.ShareStore
}

func setupTestEnv(t *testing.T) *testEnv {
	t.Helper()
	dir := t.TempDir()

	userStore, err := store.NewUserStore(filepath.Join(dir, "users.json"))
	if err != nil {
		t.Fatalf("NewUserStore: %v", err)
	}
	noteStore, err := store.NewNoteStore(filepath.Join(dir, "notes.json"), filepath.Join(dir, "blobs"))
	if err != nil {
		t.Fatalf("NewNoteStore: %v", err)
	}
	shareStore, err := store.NewShareStore(filepath.Join(dir, "shares.json"))
	if err != nil {
		t.Fatalf("NewShareStore: %v", err)
	}

	authSvc := auth.NewService(userStore, "test-jwt-secret", "test-pepper")
	notesSvc := notes.NewService(noteStore)
	shareSvc := share.NewService(shareStore, noteStore, authSvc)

	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/register", authSvc.RegisterHandler)
	mux.HandleFunc("POST /api/login", authSvc.LoginHandler)
	mux.HandleFunc("GET /api/me", authSvc.Middleware(authSvc.MeHandler))

	mux.HandleFunc("GET /api/notes", authSvc.Middleware(notesSvc.ListHandler))
	mux.HandleFunc("POST /api/notes", authSvc.Middleware(notesSvc.CreateHandler))
	mux.HandleFunc("GET /api/notes/{id}", authSvc.Middleware(notesSvc.GetHandler))
	mux.HandleFunc("DELETE /api/notes/{id}", authSvc.Middleware(notesSvc.DeleteHandler))

	mux.HandleFunc("GET /api/shares", authSvc.Middleware(shareSvc.ListMySharesHandler))
	mux.HandleFunc("POST /api/notes/{id}/share", authSvc.Middleware(shareSvc.CreateHandler))
	mux.HandleFunc("GET /api/share/{token}", shareSvc.AccessHandler)
	mux.HandleFunc("DELETE /api/share/{token}", authSvc.Middleware(shareSvc.RevokeHandler))

	return &testEnv{
		handler:    mux,
		userStore:  userStore,
		noteStore:  noteStore,
		shareStore: shareStore,
	}
}

func doReq(t *testing.T, h http.Handler, method, path, token string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			t.Fatalf("encode body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func registerAndLogin(t *testing.T, h http.Handler, username, password string) string {
	t.Helper()
	reg := doReq(t, h, http.MethodPost, "/api/register", "", map[string]string{
		"username": username,
		"password": password,
	})
	if reg.Code != http.StatusCreated {
		t.Fatalf("register %s failed (%d): %s", username, reg.Code, reg.Body.String())
	}

	login := doReq(t, h, http.MethodPost, "/api/login", "", map[string]string{
		"username": username,
		"password": password,
	})
	if login.Code != http.StatusOK {
		t.Fatalf("login %s failed (%d): %s", username, login.Code, login.Body.String())
	}
	var res struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(login.Body.Bytes(), &res)
	if res.Token == "" {
		t.Fatal("expected non-empty JWT token")
	}
	return res.Token
}

func TestAuthFlow(t *testing.T) {
	env := setupTestEnv(t)

	// Invalid password length
	rec := doReq(t, env.handler, http.MethodPost, "/api/register", "", map[string]string{
		"username": "alice",
		"password": "123",
	})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for short password, got %d", rec.Code)
	}

	// Register & Login success
	token := registerAndLogin(t, env.handler, "alice", "SecretPass123")

	// Duplicate username
	dup := doReq(t, env.handler, http.MethodPost, "/api/register", "", map[string]string{
		"username": "alice",
		"password": "SecretPass123",
	})
	if dup.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate user, got %d", dup.Code)
	}

	// Wrong password login
	badLogin := doReq(t, env.handler, http.MethodPost, "/api/login", "", map[string]string{
		"username": "alice",
		"password": "WrongPassword",
	})
	if badLogin.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for wrong password, got %d", badLogin.Code)
	}

	// Protected /api/me without token
	noAuth := doReq(t, env.handler, http.MethodGet, "/api/me", "", nil)
	if noAuth.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without token, got %d", noAuth.Code)
	}

	// Protected /api/me with tampered token
	badAuth := doReq(t, env.handler, http.MethodGet, "/api/me", token+"tamper", nil)
	if badAuth.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for tampered token, got %d", badAuth.Code)
	}

	// Protected /api/me with valid token
	okAuth := doReq(t, env.handler, http.MethodGet, "/api/me", token, nil)
	if okAuth.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid token, got %d", okAuth.Code)
	}
}

func TestNotesFlowAndAuthorization(t *testing.T) {
	env := setupTestEnv(t)
	aliceToken := registerAndLogin(t, env.handler, "alice", "AlicePass123")
	bobToken := registerAndLogin(t, env.handler, "bob", "BobPass123")

	cipherB64 := base64.StdEncoding.EncodeToString([]byte("encrypted-note-bytes"))
	createRec := doReq(t, env.handler, http.MethodPost, "/api/notes", aliceToken, map[string]any{
		"title":              "secret.txt",
		"mime_type":          "text/plain",
		"size":               18,
		"nonce":              "bm9uY2UxMjM0NTY=",
		"ciphertext":         cipherB64,
		"encrypted_note_key": "d3JhcHBlZGtleQ==",
		"key_nonce":          "a2V5bm9uY2UxMg==",
	})
	if createRec.Code != http.StatusCreated {
		t.Fatalf("create note failed (%d): %s", createRec.Code, createRec.Body.String())
	}

	var created struct {
		Note store.Note `json:"note"`
	}
	_ = json.Unmarshal(createRec.Body.Bytes(), &created)

	// Bob cannot read or delete Alice's note
	bobGet := doReq(t, env.handler, http.MethodGet, "/api/notes/"+created.Note.ID, bobToken, nil)
	if bobGet.Code != http.StatusForbidden {
		t.Fatalf("expected 403 when Bob reads Alice's note, got %d", bobGet.Code)
	}
	bobDel := doReq(t, env.handler, http.MethodDelete, "/api/notes/"+created.Note.ID, bobToken, nil)
	if bobDel.Code != http.StatusForbidden {
		t.Fatalf("expected 403 when Bob deletes Alice's note, got %d", bobDel.Code)
	}

	// Alice reads and deletes her note
	aliceGet := doReq(t, env.handler, http.MethodGet, "/api/notes/"+created.Note.ID, aliceToken, nil)
	if aliceGet.Code != http.StatusOK {
		t.Fatalf("expected 200 for owner get, got %d", aliceGet.Code)
	}
	aliceDel := doReq(t, env.handler, http.MethodDelete, "/api/notes/"+created.Note.ID, aliceToken, nil)
	if aliceDel.Code != http.StatusOK {
		t.Fatalf("expected 200 for owner delete, got %d", aliceDel.Code)
	}

	// Note is gone
	afterDel := doReq(t, env.handler, http.MethodGet, "/api/notes/"+created.Note.ID, aliceToken, nil)
	if afterDel.Code != http.StatusNotFound {
		t.Fatalf("expected 404 after delete, got %d", afterDel.Code)
	}
}

func TestShareAccessControl(t *testing.T) {
	env := setupTestEnv(t)
	aliceToken := registerAndLogin(t, env.handler, "alice", "AlicePass123")
	bobToken := registerAndLogin(t, env.handler, "bob", "BobPass123")

	cipherB64 := base64.StdEncoding.EncodeToString([]byte("shared-ciphertext"))
	createRec := doReq(t, env.handler, http.MethodPost, "/api/notes", aliceToken, map[string]any{
		"title":      "shared.txt",
		"nonce":      "bm9uY2UxMjM0NTY=",
		"ciphertext": cipherB64,
	})
	var created struct {
		Note store.Note `json:"note"`
	}
	_ = json.Unmarshal(createRec.Body.Bytes(), &created)

	// 1. Max views = 2 & Master-Key-wrapped recipient priv visibility
	shareRec := doReq(t, env.handler, http.MethodPost, "/api/notes/"+created.Note.ID+"/share", aliceToken, map[string]any{
		"sender_pub":               "c2VuZGVycHVi",
		"encrypted_note_key":       "ZW5jX2tleQ==",
		"key_nonce":                "a2V5X25vbmNl",
		"encrypted_recipient_priv": "d3JhcHBlZF9wcml2",
		"priv_nonce":               "cHJpdl9ub25jZQ==",
		"expires_in_minutes":       10,
		"max_views":                2,
		"require_auth":             false,
	})
	if shareRec.Code != http.StatusCreated {
		t.Fatalf("create share failed (%d): %s", shareRec.Code, shareRec.Body.String())
	}
	var sh struct {
		Share store.ShareLink `json:"share"`
	}
	_ = json.Unmarshal(shareRec.Body.Bytes(), &sh)

	listSharesRec := doReq(t, env.handler, http.MethodGet, "/api/shares", aliceToken, nil)
	if listSharesRec.Code != http.StatusOK {
		t.Fatalf("list shares expected 200, got %d", listSharesRec.Code)
	}
	var listed struct {
		Shares []store.ShareLink `json:"shares"`
	}
	_ = json.Unmarshal(listSharesRec.Body.Bytes(), &listed)
	if len(listed.Shares) == 0 || listed.Shares[0].EncryptedRecipientPriv != "d3JhcHBlZF9wcml2" || listed.Shares[0].PrivNonce != "cHJpdl9ub25jZQ==" {
		t.Fatalf("expected owner GET /api/shares to return wrapped recipient priv")
	}

	for i := 1; i <= 2; i++ {
		r := doReq(t, env.handler, http.MethodGet, "/api/share/"+sh.Share.Token, "", nil)
		if r.Code != http.StatusOK {
			t.Fatalf("view %d expected 200, got %d", i, r.Code)
		}
		var pubPayload map[string]any
		_ = json.Unmarshal(r.Body.Bytes(), &pubPayload)
		if _, leaked := pubPayload["encrypted_recipient_priv"]; leaked {
			t.Fatalf("public share access must not expose encrypted_recipient_priv")
		}
	}
	overLimit := doReq(t, env.handler, http.MethodGet, "/api/share/"+sh.Share.Token, "", nil)
	if overLimit.Code != http.StatusGone {
		t.Fatalf("expected 410 after exceeding max_views, got %d", overLimit.Code)
	}

	// 2. Require auth & Revoke
	authShareRec := doReq(t, env.handler, http.MethodPost, "/api/notes/"+created.Note.ID+"/share", aliceToken, map[string]any{
		"sender_pub":         "c2VuZGVycHVi",
		"encrypted_note_key": "ZW5jX2tleQ==",
		"key_nonce":          "a2V5X25vbmNl",
		"expires_in_minutes": 10,
		"max_views":          5,
		"require_auth":       true,
	})
	var authSh struct {
		Share store.ShareLink `json:"share"`
	}
	_ = json.Unmarshal(authShareRec.Body.Bytes(), &authSh)

	unauthAccess := doReq(t, env.handler, http.MethodGet, "/api/share/"+authSh.Share.Token, "", nil)
	if unauthAccess.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when require_auth=true without token, got %d", unauthAccess.Code)
	}
	authAccess := doReq(t, env.handler, http.MethodGet, "/api/share/"+authSh.Share.Token, bobToken, nil)
	if authAccess.Code != http.StatusOK {
		t.Fatalf("expected 200 when authenticated, got %d", authAccess.Code)
	}

	// Revoke link
	revokeRec := doReq(t, env.handler, http.MethodDelete, "/api/share/"+authSh.Share.Token, aliceToken, nil)
	if revokeRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on revoke, got %d", revokeRec.Code)
	}
	afterRevoke := doReq(t, env.handler, http.MethodGet, "/api/share/"+authSh.Share.Token, bobToken, nil)
	if afterRevoke.Code != http.StatusNotFound {
		t.Fatalf("expected 404 after revoke, got %d", afterRevoke.Code)
	}

	// 3. Expired link & CleanupExpired
	expiredLink := store.ShareLink{
		Token:            "expired-token-test",
		NoteID:           created.Note.ID,
		OwnerID:          "owner-id",
		SenderPub:        "pub",
		EncryptedNoteKey: "enc",
		KeyNonce:         "nonce",
		ExpiresAt:        time.Now().UTC().Add(-1 * time.Minute),
		MaxViews:         5,
		CreatedAt:        time.Now().UTC().Add(-2 * time.Minute),
	}
	if err := env.shareStore.Create(expiredLink); err != nil {
		t.Fatalf("create expired link: %v", err)
	}
	expiredRec := doReq(t, env.handler, http.MethodGet, "/api/share/expired-token-test", "", nil)
	if expiredRec.Code != http.StatusGone {
		t.Fatalf("expected 410 for expired link, got %d", expiredRec.Code)
	}
}
