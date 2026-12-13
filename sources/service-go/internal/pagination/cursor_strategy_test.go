package pagination

import (
	"errors"
	"testing"
	"time"
)

func TestKeysetRoundTrip(t *testing.T) {
	t.Parallel()
	s := NewKeyset()
	in := Cursor{
		CreatedAt: time.Date(2026, 12, 13, 14, 5, 6, 123456789, time.UTC),
		ID:        "01J8ZZZZZZZZZZZZZZZZZZZZZZ",
	}
	encoded := s.Encode(in)
	if encoded == "" {
		t.Fatal("encoded cursor must not be empty")
	}
	out, err := s.Decode(encoded)
	if err != nil {
		t.Fatalf("decode: %v", err)
	}
	if !out.CreatedAt.Equal(in.CreatedAt) || out.ID != in.ID {
		t.Fatalf("round trip mismatch: %+v vs %+v", out, in)
	}
}

func TestDecodeEmptyMeansFirstPage(t *testing.T) {
	t.Parallel()
	c, err := NewKeyset().Decode("")
	if err != nil || !c.CreatedAt.IsZero() || c.ID != "" {
		t.Fatalf("expected zero cursor, got %+v err=%v", c, err)
	}
}

func TestDecodeInvalid(t *testing.T) {
	t.Parallel()
	cases := []string{
		"!!!not-base64!!!",
		"bm90LWEtY3Vyc29y",             // "not-a-cursor"
		"MjAyNi0xMy0xM3x4",             // bad timestamp
		"MjAyNi0xMi0xM1QxMDowMDowMFp8", // empty id
	}
	for _, raw := range cases {
		if _, err := NewKeyset().Decode(raw); !errors.Is(err, ErrInvalidCursor) {
			t.Errorf("cursor %q: expected ErrInvalidCursor, got %v", raw, err)
		}
	}
}

func TestValidateLimit(t *testing.T) {
	t.Parallel()
	s := NewKeyset()
	tests := []struct {
		in      int
		want    int
		wantErr bool
	}{
		{0, 10, false},
		{1, 1, false},
		{50, 50, false},
		{51, 0, true},
		{-2, 0, true},
	}
	for _, tt := range tests {
		got, err := s.ValidateLimit(tt.in)
		if tt.wantErr {
			if err == nil {
				t.Errorf("limit %d: expected error", tt.in)
			}
			continue
		}
		if err != nil || got != tt.want {
			t.Errorf("limit %d: got %d err=%v", tt.in, got, err)
		}
	}
}
