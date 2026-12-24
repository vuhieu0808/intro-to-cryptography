package store

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"
)

var (
	ErrShareNotFound     = errors.New("share link not found")
	ErrShareExpired      = errors.New("share link expired")
	ErrShareMaxViews     = errors.New("share link reached maximum views")
	ErrShareRevoked      = errors.New("share link was revoked")
	ErrShareAuthRequired = errors.New("authentication required for this share link")
)

type ShareLink struct {
	Token                  string    `json:"token"`
	NoteID                 string    `json:"note_id"`
	OwnerID                string    `json:"owner_id"`
	SenderPub              string    `json:"sender_pub"`
	EncryptedNoteKey       string    `json:"encrypted_note_key"`
	KeyNonce               string    `json:"key_nonce"`
	EncryptedRecipientPriv string    `json:"encrypted_recipient_priv,omitempty"`
	PrivNonce              string    `json:"priv_nonce,omitempty"`
	ExpiresAt              time.Time `json:"expires_at"`
	MaxViews               int       `json:"max_views"` // 0 = unlimited
	CurrentViews           int       `json:"current_views"`
	RequireAuth            bool      `json:"require_auth"`
	Revoked                bool      `json:"revoked"`
	CreatedAt              time.Time `json:"created_at"`
}

type ShareStore struct {
	mu       sync.RWMutex
	filePath string
	shares   map[string]ShareLink // keyed by token
}

func NewShareStore(filePath string) (*ShareStore, error) {
	s := &ShareStore{
		filePath: filePath,
		shares:   make(map[string]ShareLink),
	}
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *ShareStore) load() error {
	if err := os.MkdirAll(filepath.Dir(s.filePath), 0o755); err != nil {
		return err
	}
	data, err := os.ReadFile(s.filePath)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if len(data) == 0 {
		return nil
	}

	var list []ShareLink
	if err := json.Unmarshal(data, &list); err != nil {
		return err
	}
	for _, item := range list {
		s.shares[item.Token] = item
	}
	return nil
}

func (s *ShareStore) saveLocked() error {
	list := make([]ShareLink, 0, len(s.shares))
	for _, item := range s.shares {
		list = append(list, item)
	}
	data, err := json.MarshalIndent(list, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(s.filePath, data, 0o600)
}

func (s *ShareStore) Create(link ShareLink) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.shares[link.Token] = link
	return s.saveLocked()
}

func (s *ShareStore) ListByOwner(ownerID string) []ShareLink {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]ShareLink, 0)
	for _, item := range s.shares {
		if item.OwnerID == ownerID && !item.Revoked {
			result = append(result, item)
		}
	}
	sort.Slice(result, func(i, j int) bool {
		return result[i].CreatedAt.After(result[j].CreatedAt)
	})
	return result
}

func (s *ShareStore) Consume(token string, isAuthenticated bool) (ShareLink, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	link, ok := s.shares[token]
	if !ok {
		return ShareLink{}, ErrShareNotFound
	}
	if link.Revoked {
		return ShareLink{}, ErrShareRevoked
	}
	if time.Now().UTC().After(link.ExpiresAt) {
		delete(s.shares, token)
		_ = s.saveLocked()
		return ShareLink{}, ErrShareExpired
	}
	if link.MaxViews > 0 && link.CurrentViews >= link.MaxViews {
		return ShareLink{}, ErrShareMaxViews
	}
	if link.RequireAuth && !isAuthenticated {
		return ShareLink{}, ErrShareAuthRequired
	}

	link.CurrentViews++
	s.shares[token] = link
	if err := s.saveLocked(); err != nil {
		return ShareLink{}, err
	}
	return link, nil
}

func (s *ShareStore) Revoke(token, ownerID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	link, ok := s.shares[token]
	if !ok {
		return ErrShareNotFound
	}
	if link.OwnerID != ownerID {
		return ErrForbidden
	}

	delete(s.shares, token)
	return s.saveLocked()
}

func (s *ShareStore) DeleteByNoteID(noteID string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	changed := false
	for token, link := range s.shares {
		if link.NoteID == noteID {
			delete(s.shares, token)
			changed = true
		}
	}
	if changed {
		_ = s.saveLocked()
	}
}

func (s *ShareStore) CleanupExpired() int {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC()
	removed := 0
	for token, link := range s.shares {
		expired := now.After(link.ExpiresAt)
		exhausted := link.MaxViews > 0 && link.CurrentViews >= link.MaxViews
		if link.Revoked || expired || exhausted {
			delete(s.shares, token)
			removed++
		}
	}
	if removed > 0 {
		_ = s.saveLocked()
	}
	return removed
}
