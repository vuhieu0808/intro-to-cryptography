package notes

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"lab2-backend/auth"
	"lab2-backend/store"
)

const maxUploadBytes = 25 << 20 // 25 MiB

type Service struct {
	notes *store.NoteStore
}

func NewService(notes *store.NoteStore) *Service {
	return &Service{notes: notes}
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func randomID() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func getClaims(r *http.Request) (*auth.Claims, bool) {
	claims, ok := r.Context().Value(auth.UserContextKey).(*auth.Claims)
	return claims, ok
}

type createNoteRequest struct {
	Title            string `json:"title"`
	MimeType         string `json:"mime_type"`
	Size             int64  `json:"size"`
	Nonce            string `json:"nonce"`
	Ciphertext       string `json:"ciphertext"`
	EncryptedNoteKey string `json:"encrypted_note_key"`
	KeyNonce         string `json:"key_nonce"`
}

func (s *Service) ListHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := getClaims(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}
	items := s.notes.ListByOwner(claims.UserID)
	writeJSON(w, http.StatusOK, map[string]any{"notes": items})
}

func (s *Service) CreateHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := getClaims(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxUploadBytes)
	var req createNoteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Dữ liệu ghi chú không hợp lệ hoặc vượt quá 25MB"})
		return
	}

	req.Title = strings.TrimSpace(req.Title)
	if req.Title == "" || len(req.Title) > 200 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Tên ghi chú phải từ 1 đến 200 ký tự"})
		return
	}
	if req.Nonce == "" || req.Ciphertext == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Thiếu dữ liệu mã hóa (nonce hoặc ciphertext)"})
		return
	}

	cipherBytes, err := base64.StdEncoding.DecodeString(req.Ciphertext)
	if err != nil || len(cipherBytes) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Ciphertext Base64 không hợp lệ"})
		return
	}

	if req.MimeType == "" {
		req.MimeType = "text/plain"
	}

	noteID, err := randomID()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể tạo ID ghi chú"})
		return
	}

	note := store.Note{
		ID:               noteID,
		OwnerID:          claims.UserID,
		Title:            req.Title,
		MimeType:         req.MimeType,
		Size:             req.Size,
		Nonce:            req.Nonce,
		EncryptedNoteKey: req.EncryptedNoteKey,
		KeyNonce:         req.KeyNonce,
		CreatedAt:        time.Now().UTC(),
	}

	if err := s.notes.Create(note, cipherBytes); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi lưu ghi chú trên server"})
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{"note": note})
}

func (s *Service) GetHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := getClaims(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}

	noteID := r.PathValue("id")
	note, cipherBytes, err := s.notes.Get(noteID)
	if err != nil {
		if errors.Is(err, store.ErrNoteNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Không tìm thấy ghi chú"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi đọc ghi chú"})
		return
	}

	if note.OwnerID != claims.UserID {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Bạn không có quyền truy cập ghi chú này"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"note":               note,
		"nonce":              note.Nonce,
		"ciphertext":         base64.StdEncoding.EncodeToString(cipherBytes),
		"encrypted_note_key": note.EncryptedNoteKey,
		"key_nonce":          note.KeyNonce,
	})
}

func (s *Service) DeleteHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := getClaims(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}

	noteID := r.PathValue("id")
	if err := s.notes.Delete(noteID, claims.UserID); err != nil {
		if errors.Is(err, store.ErrNoteNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Không tìm thấy ghi chú"})
			return
		}
		if errors.Is(err, store.ErrForbidden) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Bạn không có quyền xóa ghi chú này"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi xóa ghi chú"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Đã xóa ghi chú"})
}
