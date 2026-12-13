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
	ErrNoteNotFound = errors.New("note not found")
	ErrForbidden    = errors.New("forbidden")
)

type Note struct {
	ID               string    `json:"id"`
	OwnerID          string    `json:"owner_id"`
	Title            string    `json:"title"`
	MimeType         string    `json:"mime_type"`
	Size             int64     `json:"size"`
	Nonce            string    `json:"nonce"`
	EncryptedNoteKey string    `json:"encrypted_note_key,omitempty"`
	KeyNonce         string    `json:"key_nonce,omitempty"`
	CreatedAt        time.Time `json:"created_at"`
}

type NoteStore struct {
	mu       sync.RWMutex
	metaPath string
	blobDir  string
	notes    map[string]Note // keyed by note ID
}

func NewNoteStore(metaPath, blobDir string) (*NoteStore, error) {
	s := &NoteStore{
		metaPath: metaPath,
		blobDir:  blobDir,
		notes:    make(map[string]Note),
	}
	if err := os.MkdirAll(blobDir, 0o755); err != nil {
		return nil, err
	}
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *NoteStore) load() error {
	if err := os.MkdirAll(filepath.Dir(s.metaPath), 0o755); err != nil {
		return err
	}
	data, err := os.ReadFile(s.metaPath)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if len(data) == 0 {
		return nil
	}

	var list []Note
	if err := json.Unmarshal(data, &list); err != nil {
		return err
	}
	for _, n := range list {
		s.notes[n.ID] = n
	}
	return nil
}

func (s *NoteStore) saveLocked() error {
	list := make([]Note, 0, len(s.notes))
	for _, n := range s.notes {
		list = append(list, n)
	}
	data, err := json.MarshalIndent(list, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(s.metaPath, data, 0o600)
}

func (s *NoteStore) blobPath(noteID string) string {
	return filepath.Join(s.blobDir, noteID+".enc")
}

func (s *NoteStore) Create(note Note, ciphertext []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if err := os.WriteFile(s.blobPath(note.ID), ciphertext, 0o600); err != nil {
		return err
	}
	s.notes[note.ID] = note
	if err := s.saveLocked(); err != nil {
		_ = os.Remove(s.blobPath(note.ID))
		delete(s.notes, note.ID)
		return err
	}
	return nil
}

func (s *NoteStore) ListByOwner(ownerID string) []Note {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]Note, 0)
	for _, n := range s.notes {
		if n.OwnerID == ownerID {
			result = append(result, n)
		}
	}
	sort.Slice(result, func(i, j int) bool {
		return result[i].CreatedAt.After(result[j].CreatedAt)
	})
	return result
}

func (s *NoteStore) Get(noteID string) (Note, []byte, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	note, ok := s.notes[noteID]
	if !ok {
		return Note{}, nil, ErrNoteNotFound
	}
	data, err := os.ReadFile(s.blobPath(noteID))
	if err != nil {
		return Note{}, nil, err
	}
	return note, data, nil
}

func (s *NoteStore) Delete(noteID, ownerID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	note, ok := s.notes[noteID]
	if !ok {
		return ErrNoteNotFound
	}
	if note.OwnerID != ownerID {
		return ErrForbidden
	}

	delete(s.notes, noteID)
	_ = os.Remove(s.blobPath(noteID))
	return s.saveLocked()
}
