package share

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"lab2-backend/auth"
	"lab2-backend/store"
)

type Service struct {
	shares *store.ShareStore
	notes  *store.NoteStore
	auth   *auth.Service
}

func NewService(shares *store.ShareStore, notes *store.NoteStore, authSvc *auth.Service) *Service {
	return &Service{
		shares: shares,
		notes:  notes,
		auth:   authSvc,
	}
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func randomToken() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

type createShareRequest struct {
	SenderPub              string `json:"sender_pub"`
	EncryptedNoteKey       string `json:"encrypted_note_key"`
	KeyNonce               string `json:"key_nonce"`
	EncryptedRecipientPriv string `json:"encrypted_recipient_priv"`
	PrivNonce              string `json:"priv_nonce"`
	ExpiresInMinutes       int    `json:"expires_in_minutes"`
	MaxViews               int    `json:"max_views"`
	RequireAuth            bool   `json:"require_auth"`
}

func (s *Service) CreateHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := r.Context().Value(auth.UserContextKey).(*auth.Claims)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}

	noteID := r.PathValue("id")
	note, _, err := s.notes.Get(noteID)
	if err != nil {
		if errors.Is(err, store.ErrNoteNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Không tìm thấy ghi chú"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi đọc ghi chú"})
		return
	}
	if note.OwnerID != claims.UserID {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Bạn không có quyền chia sẻ ghi chú này"})
		return
	}

	var req createShareRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Dữ liệu yêu cầu không hợp lệ"})
		return
	}
	if req.SenderPub == "" || req.EncryptedNoteKey == "" || req.KeyNonce == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Thiếu thông tin khóa phiên E2EE"})
		return
	}
	if req.ExpiresInMinutes <= 0 {
		req.ExpiresInMinutes = 15
	}
	if req.ExpiresInMinutes > 60*24*30 {
		req.ExpiresInMinutes = 60 * 24 * 30
	}
	if req.MaxViews < 0 {
		req.MaxViews = 0
	}

	token, err := randomToken()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể tạo token chia sẻ"})
		return
	}

	now := time.Now().UTC()
	link := store.ShareLink{
		Token:                  token,
		NoteID:                 note.ID,
		OwnerID:                claims.UserID,
		SenderPub:              req.SenderPub,
		EncryptedNoteKey:       req.EncryptedNoteKey,
		KeyNonce:               req.KeyNonce,
		EncryptedRecipientPriv: req.EncryptedRecipientPriv,
		PrivNonce:              req.PrivNonce,
		ExpiresAt:              now.Add(time.Duration(req.ExpiresInMinutes) * time.Minute),
		MaxViews:               req.MaxViews,
		CurrentViews:           0,
		RequireAuth:            req.RequireAuth,
		Revoked:                false,
		CreatedAt:              now,
	}

	if err := s.shares.Create(link); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể lưu liên kết chia sẻ"})
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{"share": link})
}

type shareWithTitle struct {
	store.ShareLink
	NoteTitle string `json:"note_title"`
}

func (s *Service) ListMySharesHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := r.Context().Value(auth.UserContextKey).(*auth.Claims)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}

	links := s.shares.ListByOwner(claims.UserID)
	notesList := s.notes.ListByOwner(claims.UserID)
	titleMap := make(map[string]string, len(notesList))
	for _, n := range notesList {
		titleMap[n.ID] = n.Title
	}

	out := make([]shareWithTitle, 0, len(links))
	for _, l := range links {
		title := titleMap[l.NoteID]
		if title == "" {
			title = "(Ghi chú đã xóa)"
		}
		out = append(out, shareWithTitle{
			ShareLink: l,
			NoteTitle: title,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"shares": out})
}

func (s *Service) AccessHandler(w http.ResponseWriter, r *http.Request) {
	token := r.PathValue("token")
	_, isAuthenticated := s.auth.TryParseToken(r)

	link, err := s.shares.Consume(token, isAuthenticated)
	if err != nil {
		switch {
		case errors.Is(err, store.ErrShareNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Liên kết chia sẻ không tồn tại hoặc đã bị xóa"})
		case errors.Is(err, store.ErrShareExpired):
			writeJSON(w, http.StatusGone, map[string]string{"error": "Liên kết chia sẻ đã hết hạn truy cập"})
		case errors.Is(err, store.ErrShareMaxViews):
			writeJSON(w, http.StatusGone, map[string]string{"error": "Liên kết đã đạt giới hạn số lượt xem tối đa"})
		case errors.Is(err, store.ErrShareRevoked):
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Liên kết đã bị chủ sở hữu thu hồi"})
		case errors.Is(err, store.ErrShareAuthRequired):
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Liên kết này yêu cầu đăng nhập để truy cập"})
		default:
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi kiểm tra liên kết chia sẻ"})
		}
		return
	}

	note, cipherBytes, err := s.notes.Get(link.NoteID)
	if err != nil {
		if errors.Is(err, store.ErrNoteNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Ghi chú gốc không còn tồn tại"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi đọc dữ liệu ghi chú"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"note_title":         note.Title,
		"mime_type":          note.MimeType,
		"size":               note.Size,
		"note_nonce":         note.Nonce,
		"note_ciphertext":    base64.StdEncoding.EncodeToString(cipherBytes),
		"sender_pub":         link.SenderPub,
		"encrypted_note_key": link.EncryptedNoteKey,
		"key_nonce":          link.KeyNonce,
		"expires_at":         link.ExpiresAt,
		"max_views":          link.MaxViews,
		"current_views":      link.CurrentViews,
	})
}

func (s *Service) RevokeHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := r.Context().Value(auth.UserContextKey).(*auth.Claims)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}

	token := r.PathValue("token")
	if err := s.shares.Revoke(token, claims.UserID); err != nil {
		if errors.Is(err, store.ErrShareNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "Không tìm thấy liên kết chia sẻ"})
			return
		}
		if errors.Is(err, store.ErrForbidden) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Bạn không có quyền hủy liên kết này"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi hủy liên kết"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Đã hủy liên kết chia sẻ"})
}
