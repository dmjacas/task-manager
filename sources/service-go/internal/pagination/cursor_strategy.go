// Package pagination implements the opaque cursor strategy used by the list
// endpoint. The encoding is deliberately opaque to clients so the storage
// key layout can evolve without breaking the API.
package pagination

import (
	"encoding/base64"
	"errors"
	"fmt"
	"strings"
	"time"
)

// ErrInvalidCursor is returned when a client sends a malformed cursor.
var ErrInvalidCursor = errors.New("invalid cursor")

// Cursor is a keyset cursor: (createdAt, id) in descending order.
type Cursor struct {
	CreatedAt time.Time
	ID        string
}

// Strategy defines how a result page is turned into a cursor and back.
// PATTERN: Strategy — cursor encoding is interchangeable (keyset now, offset later).
type Strategy interface {
	Encode(c Cursor) string
	Decode(raw string) (Cursor, error)
	DefaultLimit() int
	MaxLimit() int
	ValidateLimit(limit int) (int, error)
}

// KeysetStrategy encodes base64url(createdAtRFC3339Nano|id).
type KeysetStrategy struct {
	Default int
	Max     int
}

// NewKeyset builds the default strategy used by the service (limit 1-50,
// default 10 per the OAS contract).
func NewKeyset() *KeysetStrategy {
	return &KeysetStrategy{Default: 10, Max: 50}
}

func (s *KeysetStrategy) DefaultLimit() int { return s.Default }
func (s *KeysetStrategy) MaxLimit() int     { return s.Max }

// ValidateLimit returns the default when limit <= 0.
func (s *KeysetStrategy) ValidateLimit(limit int) (int, error) {
	if limit == 0 {
		return s.Default, nil
	}
	if limit < 1 || limit > s.Max {
		return 0, fmt.Errorf("limit must be between 1 and %d", s.Max)
	}
	return limit, nil
}

// Encode converts a cursor to its opaque representation.
func (s *KeysetStrategy) Encode(c Cursor) string {
	raw := c.CreatedAt.UTC().Format(time.RFC3339Nano) + "|" + c.ID
	return base64.RawURLEncoding.EncodeToString([]byte(raw))
}

// Decode parses and validates an opaque cursor.
func (s *KeysetStrategy) Decode(raw string) (Cursor, error) {
	if raw == "" {
		return Cursor{}, nil
	}
	decoded, err := base64.RawURLEncoding.DecodeString(raw)
	if err != nil {
		return Cursor{}, ErrInvalidCursor
	}
	parts := strings.SplitN(string(decoded), "|", 2)
	if len(parts) != 2 || parts[1] == "" {
		return Cursor{}, ErrInvalidCursor
	}
	createdAt, err := time.Parse(time.RFC3339Nano, parts[0])
	if err != nil {
		return Cursor{}, ErrInvalidCursor
	}
	return Cursor{CreatedAt: createdAt.UTC(), ID: parts[1]}, nil
}
