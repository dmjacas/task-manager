package domain

import (
	"errors"
	"testing"
	"time"
)

func TestValidateCreate(t *testing.T) {
	t.Parallel()
	longTitle := make([]rune, 121)
	for i := range longTitle {
		longTitle[i] = 'a'
	}
	longDescription := make([]rune, 1001)
	for i := range longDescription {
		longDescription[i] = 'b'
	}

	tests := []struct {
		name        string
		title       string
		description string
		wantErr     bool
		wantField   string
	}{
		{name: "valid", title: "Comprar pan", description: "Integral"},
		{name: "minimal title", title: "x"},
		{name: "empty title", title: "   ", wantErr: true, wantField: "title"},
		{name: "title at limit", title: string(make([]rune, 120))},
		{name: "title over limit", title: string(longTitle), wantErr: true, wantField: "title"},
		{name: "description over limit", title: "ok", description: string(longDescription), wantErr: true, wantField: "description"},
		{name: "unicode title counts runes", title: "áéíóú"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			err := ValidateCreate(tt.title, tt.description)
			if tt.wantErr {
				if err == nil {
					t.Fatalf("expected error, got nil")
				}
				if !errors.Is(err, ErrValidation) {
					t.Fatalf("expected ErrValidation, got %v", err)
				}
				var ve *ValidationError
				if !errors.As(err, &ve) {
					t.Fatalf("expected *ValidationError, got %T", err)
				}
				if len(ve.Fields) == 0 || ve.Fields[0].Field != tt.wantField {
					t.Fatalf("expected field %q, got %+v", tt.wantField, ve.Fields)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
		})
	}
}

func TestTaskCompleteIsIdempotent(t *testing.T) {
	t.Parallel()
	now := time.Date(2026, 12, 13, 10, 30, 0, 0, time.FixedZone("COT", -5*3600))
	task := Task{ID: "01", Status: StatusPending}

	if !task.Complete(now) {
		t.Fatal("first completion should change the task")
	}
	if task.Status != StatusCompleted {
		t.Fatalf("expected completed, got %s", task.Status)
	}
	if task.CompletedAt == nil || !task.CompletedAt.Equal(now.UTC()) {
		t.Fatalf("completedAt must be the UTC instant, got %v", task.CompletedAt)
	}

	first := *task.CompletedAt
	if task.Complete(now.Add(time.Hour)) {
		t.Fatal("second completion must be a no-op")
	}
	if !task.CompletedAt.Equal(first) {
		t.Fatal("completedAt must not change on repeated completion")
	}
}

func TestNormalize(t *testing.T) {
	t.Parallel()
	title, desc := Normalize("  Hola  ", "  mundo ")
	if title != "Hola" || desc != "mundo" {
		t.Fatalf("unexpected normalisation: %q %q", title, desc)
	}
}

// Firestore keeps microseconds: the instant returned right after completing
// must equal the one read back later, or completion looks non-idempotent.
func TestCompleteUsesStoredPrecision(t *testing.T) {
	t.Parallel()
	now := time.Date(2026, 12, 13, 20, 10, 5, 990461579, time.UTC)
	task := Task{ID: "01", Status: StatusPending}
	task.Complete(now)

	want := time.Date(2026, 12, 13, 20, 10, 5, 990461000, time.UTC)
	if !task.CompletedAt.Equal(want) {
		t.Fatalf("completedAt = %v, want %v (microsecond precision)", task.CompletedAt, want)
	}
	if got := StoredTime(now.In(time.FixedZone("COT", -5*3600))); got.Location() != time.UTC || !got.Equal(want) {
		t.Fatalf("StoredTime must return UTC microseconds, got %v", got)
	}
}
