package auth

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/argon2"

	"lab2-backend/store"
)

type contextKey string

const UserContextKey contextKey = "auth_user"

// Argon2id parameters (OWASP recommended baseline)
const (
	argonTime    = 1
	argonMemory  = 64 * 1024
	argonThreads = 4
	argonKeyLen  = 32
	saltLen      = 16
)

type Claims struct {
	UserID   string `json:"sub"`
	Username string `json:"username"`
	jwt.RegisteredClaims
}

type Service struct {
	users     *store.UserStore
	jwtSecret []byte
	pepper    string
}

func NewService(users *store.UserStore, jwtSecret, pepper string) *Service {
	return &Service{
		users:     users,
		jwtSecret: []byte(jwtSecret),
		pepper:    pepper,
	}
}

func randomHex(nBytes int) (string, error) {
	b := make([]byte, nBytes)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func (s *Service) hashPassword(password string, salt []byte) string {
	peppered := password + s.pepper
	hash := argon2.IDKey([]byte(peppered), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	return base64.StdEncoding.EncodeToString(hash)
}

func (s *Service) verifyPassword(password, saltB64, expectedHashB64 string) bool {
	salt, err := base64.StdEncoding.DecodeString(saltB64)
	if err != nil {
		return false
	}
	expectedHash, err := base64.StdEncoding.DecodeString(expectedHashB64)
	if err != nil {
		return false
	}
	peppered := password + s.pepper
	actualHash := argon2.IDKey([]byte(peppered), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	return subtle.ConstantTimeCompare(actualHash, expectedHash) == 1
}

type authRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type publicUser struct {
	ID        string    `json:"id"`
	Username  string    `json:"username"`
	KeySalt   string    `json:"key_salt,omitempty"`
	CreatedAt time.Time `json:"created_at,omitempty"`
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func (s *Service) RegisterHandler(w http.ResponseWriter, r *http.Request) {
	var req authRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Dữ liệu JSON không hợp lệ"})
		return
	}

	req.Username = strings.TrimSpace(req.Username)
	if len(req.Username) < 3 || len(req.Username) > 32 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Tên đăng nhập phải từ 3 đến 32 ký tự"})
		return
	}
	if len(req.Password) < 6 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Mật khẩu phải có ít nhất 6 ký tự"})
		return
	}

	salt := make([]byte, saltLen)
	if _, err := rand.Read(salt); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể tạo salt"})
		return
	}

	keySalt := make([]byte, saltLen)
	if _, err := rand.Read(keySalt); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể tạo key salt"})
		return
	}

	userID, err := randomHex(16)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể tạo user ID"})
		return
	}

	user := store.User{
		ID:           userID,
		Username:     req.Username,
		PasswordHash: s.hashPassword(req.Password, salt),
		Salt:         base64.StdEncoding.EncodeToString(salt),
		KeySalt:      base64.StdEncoding.EncodeToString(keySalt),
		CreatedAt:    time.Now().UTC(),
	}

	if err := s.users.Create(user); err != nil {
		if errors.Is(err, store.ErrUserExists) {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "Tên đăng nhập đã tồn tại"})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Lỗi lưu trữ người dùng"})
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"message": "Đăng ký thành công",
		"user": publicUser{
			ID:        user.ID,
			Username:  user.Username,
			KeySalt:   user.KeySalt,
			CreatedAt: user.CreatedAt,
		},
	})
}

func (s *Service) LoginHandler(w http.ResponseWriter, r *http.Request) {
	var req authRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Dữ liệu JSON không hợp lệ"})
		return
	}

	req.Username = strings.TrimSpace(req.Username)
	user, err := s.users.GetByUsername(req.Username)
	if err != nil || !s.verifyPassword(req.Password, user.Salt, user.PasswordHash) {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Tên đăng nhập hoặc mật khẩu không đúng"})
		return
	}

	if user.KeySalt == "" {
		ks := make([]byte, saltLen)
		if _, err := rand.Read(ks); err == nil {
			user.KeySalt = base64.StdEncoding.EncodeToString(ks)
			_ = s.users.UpdateKeySalt(user.Username, user.KeySalt)
		}
	}

	now := time.Now().UTC()
	claims := Claims{
		UserID:   user.ID,
		Username: user.Username,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(24 * time.Hour)),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	signedToken, err := token.SignedString(s.jwtSecret)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Không thể tạo JWT"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"token": signedToken,
		"user": publicUser{
			ID:        user.ID,
			Username:  user.Username,
			KeySalt:   user.KeySalt,
			CreatedAt: user.CreatedAt,
		},
	})
}

func (s *Service) TryParseToken(r *http.Request) (*Claims, bool) {
	authHeader := r.Header.Get("Authorization")
	if !strings.HasPrefix(authHeader, "Bearer ") {
		return nil, false
	}

	tokenStr := strings.TrimPrefix(authHeader, "Bearer ")
	claims := &Claims{}
	parsed, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return s.jwtSecret, nil
	})
	if err != nil || !parsed.Valid {
		return nil, false
	}
	return claims, true
}

func (s *Service) Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		claims, ok := s.TryParseToken(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Token không hợp lệ hoặc đã hết hạn"})
			return
		}

		ctx := context.WithValue(r.Context(), UserContextKey, claims)
		next(w, r.WithContext(ctx))
	}
}

func (s *Service) MeHandler(w http.ResponseWriter, r *http.Request) {
	claims, ok := r.Context().Value(UserContextKey).(*Claims)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Chưa xác thực"})
		return
	}
	user, err := s.users.GetByUsername(claims.Username)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Người dùng không tồn tại"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"user": publicUser{
			ID:        user.ID,
			Username:  user.Username,
			KeySalt:   user.KeySalt,
			CreatedAt: user.CreatedAt,
		},
	})
}
