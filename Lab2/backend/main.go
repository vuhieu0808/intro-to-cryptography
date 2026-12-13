package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"

	"lab2-backend/auth"
	"lab2-backend/notes"
	"lab2-backend/share"
	"lab2-backend/store"
)

type healthResponse struct {
	Status  string `json:"status"`
	Service string `json:"service"`
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func notImplementedHandler(name string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusNotImplemented, map[string]string{
			"message": name + " endpoint is ready for implementation",
		})
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	dataPath := getEnv("USERS_DATA_PATH", "./data/users.json")
	notesMetaPath := getEnv("NOTES_META_PATH", "./data/notes.json")
	notesBlobDir := getEnv("NOTES_BLOB_DIR", "./data/blobs")
	sharesDataPath := getEnv("SHARES_DATA_PATH", "./data/shares.json")
	jwtSecret := getEnv("JWT_SECRET", "dev-jwt-secret-change-in-production")
	pepper := getEnv("AUTH_PEPPER", "dev-pepper-change-in-production")

	userStore, err := store.NewUserStore(dataPath)
	if err != nil {
		log.Fatalf("failed to init user store: %v", err)
	}
	noteStore, err := store.NewNoteStore(notesMetaPath, notesBlobDir)
	if err != nil {
		log.Fatalf("failed to init note store: %v", err)
	}
	shareStore, err := store.NewShareStore(sharesDataPath)
	if err != nil {
		log.Fatalf("failed to init share store: %v", err)
	}

	// Background cleanup for expired or exhausted share links
	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			if removed := shareStore.CleanupExpired(); removed > 0 {
				log.Printf("Cleaned up %d expired/exhausted share link(s)", removed)
			}
		}
	}()

	authService := auth.NewService(userStore, jwtSecret, pepper)
	notesService := notes.NewService(noteStore)
	shareService := share.NewService(shareStore, noteStore, authService)

	mux := http.NewServeMux()

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, healthResponse{
			Status:  "ok",
			Service: "lab2-secure-notes-backend",
		})
	})

	// Auth routes
	mux.HandleFunc("POST /api/register", authService.RegisterHandler)
	mux.HandleFunc("POST /api/login", authService.LoginHandler)
	mux.HandleFunc("GET /api/me", authService.Middleware(authService.MeHandler))

	// Notes routes (Client-side encrypted)
	mux.HandleFunc("GET /api/notes", authService.Middleware(notesService.ListHandler))
	mux.HandleFunc("POST /api/notes", authService.Middleware(notesService.CreateHandler))
	mux.HandleFunc("GET /api/notes/{id}", authService.Middleware(notesService.GetHandler))
	mux.HandleFunc("DELETE /api/notes/{id}", authService.Middleware(notesService.DeleteHandler))

	// Time-sensitive share & E2EE routes
	mux.HandleFunc("GET /api/shares", authService.Middleware(shareService.ListMySharesHandler))
	mux.HandleFunc("POST /api/notes/{id}/share", authService.Middleware(shareService.CreateHandler))
	mux.HandleFunc("GET /api/share/{token}", shareService.AccessHandler)
	mux.HandleFunc("DELETE /api/share/{token}", authService.Middleware(shareService.RevokeHandler))

	port := getEnv("PORT", "8080")
	log.Printf("Backend server listening on :%s", port)
	if err := http.ListenAndServe(":"+port, corsMiddleware(mux)); err != nil {
		log.Fatal(err)
	}
}
