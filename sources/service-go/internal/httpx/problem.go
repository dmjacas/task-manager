// Package httpx contains HTTP response helpers shared by handlers.
package httpx

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/dmjacas/task-manager/service-go/internal/domain"
)

// Problem is an RFC 9457 problem details document.
type Problem struct {
	Type     string              `json:"type"`
	Title    string              `json:"title"`
	Status   int                 `json:"status"`
	Detail   string              `json:"detail,omitempty"`
	Instance string              `json:"instance,omitempty"`
	Errors   []domain.FieldError `json:"errors,omitempty"`
}

// WriteJSON writes a JSON body with the given status.
func WriteJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if body == nil {
		return
	}
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("failed to encode response", "error", err)
	}
}

// WriteProblem writes an application/problem+json response.
func WriteProblem(w http.ResponseWriter, p Problem) {
	w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
	w.WriteHeader(p.Status)
	if err := json.NewEncoder(w).Encode(p); err != nil {
		slog.Error("failed to encode problem", "error", err)
	}
}

// ProblemFor is a convenience constructor with the shared type base.
func ProblemFor(status int, title, detail, instance string) Problem {
	return Problem{
		Type:     "https://task-manager.dev/problems/" + slug(status),
		Title:    title,
		Status:   status,
		Detail:   detail,
		Instance: instance,
	}
}

func slug(status int) string {
	switch status {
	case http.StatusBadRequest:
		return "bad-request"
	case http.StatusUnauthorized:
		return "unauthorized"
	case http.StatusForbidden:
		return "forbidden"
	case http.StatusNotFound:
		return "not-found"
	case http.StatusConflict:
		return "conflict"
	case http.StatusUnprocessableEntity:
		return "validation-error"
	case http.StatusTooManyRequests:
		return "rate-limited"
	default:
		return "internal-error"
	}
}
