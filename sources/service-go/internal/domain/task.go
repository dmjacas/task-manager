// Package domain contains the Task entity and its business rules.
package domain

import (
	"errors"
	"strings"
	"time"
	"unicode/utf8"
)

// Status is the lifecycle state of a task.
type Status string

const (
	StatusPending   Status = "pending"
	StatusCompleted Status = "completed"
)

// Validation limits defined by the API contract.
const (
	TitleMaxLen       = 120
	DescriptionMaxLen = 1000
)

// Domain errors shared by repositories and handlers.
var (
	ErrNotFound   = errors.New("task not found")
	ErrValidation = errors.New("validation error")
)

// Task is the aggregate root. UserID and UserEmail are never serialised to
// public JSON: they only exist for ownership checks and auditing.
type Task struct {
	ID          string     `json:"id" firestore:"id"`
	UserID      string     `json:"-" firestore:"userId"`
	UserEmail   string     `json:"-" firestore:"userEmail"`
	Title       string     `json:"title" firestore:"title"`
	Description string     `json:"description" firestore:"description"`
	Status      Status     `json:"status" firestore:"status"`
	CreatedAt   time.Time  `json:"createdAt" firestore:"createdAt"`
	CompletedAt *time.Time `json:"completedAt" firestore:"completedAt"`
}

// FieldError describes a single validation failure.
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// ValidationError carries one or more field errors.
type ValidationError struct {
	Fields []FieldError
}

func (e *ValidationError) Error() string {
	parts := make([]string, 0, len(e.Fields))
	for _, f := range e.Fields {
		parts = append(parts, f.Field+": "+f.Message)
	}
	return "validation error: " + strings.Join(parts, "; ")
}

// Unwrap allows errors.Is(err, ErrValidation).
func (e *ValidationError) Unwrap() error { return ErrValidation }

// ValidateCreate validates a new task payload after normalisation.
func ValidateCreate(title, description string) error {
	errs := make([]FieldError, 0, 2)
	title = strings.TrimSpace(title)
	if utf8.RuneCountInString(title) == 0 {
		errs = append(errs, FieldError{Field: "title", Message: "is required"})
	} else if utf8.RuneCountInString(title) > TitleMaxLen {
		errs = append(errs, FieldError{Field: "title", Message: "must have at most 120 characters"})
	}
	if utf8.RuneCountInString(description) > DescriptionMaxLen {
		errs = append(errs, FieldError{Field: "description", Message: "must have at most 1000 characters"})
	}
	if len(errs) > 0 {
		return &ValidationError{Fields: errs}
	}
	return nil
}

// Normalize trims the title and description so persistence is canonical.
func Normalize(title, description string) (string, string) {
	return strings.TrimSpace(title), strings.TrimSpace(description)
}

// StoredTime normalises an instant to what Firestore keeps: UTC with
// microsecond precision. Without it a fresh response carries nanoseconds and a
// later read of the same task returns a different (truncated) value.
func StoredTime(t time.Time) time.Time {
	return t.UTC().Truncate(time.Microsecond)
}

// Complete applies the idempotent completion transition. The returned bool
// reports whether the task changed.
func (t *Task) Complete(now time.Time) bool {
	if t.Status == StatusCompleted {
		return false
	}
	t.Status = StatusCompleted
	completedAt := StoredTime(now)
	t.CompletedAt = &completedAt
	return true
}

// Stats counts the caller's tasks. Total = Pending + Completed.
type Stats struct {
	Total     int `json:"total"`
	Pending   int `json:"pending"`
	Completed int `json:"completed"`
}
