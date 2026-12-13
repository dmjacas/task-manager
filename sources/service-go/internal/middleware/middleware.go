// Package middleware provides transport-level concerns for the Go service.
package middleware

import (
	"context"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/dmjacas/task-manager/service-go/internal/httpx"
	"google.golang.org/api/idtoken"
)

type identityKey struct{}

// Identity is the authenticated caller propagated by the gateway.
type Identity struct {
	ID      string
	Email   string
	Name    string
	Picture string
}

// FromContext extracts the identity set by IdentityMiddleware.
func FromContext(ctx context.Context) (Identity, bool) {
	id, ok := ctx.Value(identityKey{}).(Identity)
	return id, ok
}

// WithIdentity is used by tests and internal adapters.
func WithIdentity(ctx context.Context, id Identity) context.Context {
	return context.WithValue(ctx, identityKey{}, id)
}

// IdentityMiddleware trusts the gateway headers. The gateway is the only
// public entry point; Cloud Run IAM plus InternalAuth make the service private.
func IdentityMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := Identity{
			ID:      strings.TrimSpace(r.Header.Get("X-User-Id")),
			Email:   strings.TrimSpace(r.Header.Get("X-User-Email")),
			Name:    strings.TrimSpace(r.Header.Get("X-User-Name")),
			Picture: strings.TrimSpace(r.Header.Get("X-User-Picture")),
		}
		if id.ID == "" {
			httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized",
				"Missing authenticated identity", r.URL.Path))
			return
		}
		next.ServeHTTP(w, r.WithContext(WithIdentity(r.Context(), id)))
	})
}

// InternalAuth verifies a Google-signed ID token when an audience is
// configured. In local development the audience is empty and the check is
// skipped (Cloud Run IAM remains the production boundary).
// PATTERN: Chain of Responsibility — this link protects the private service.
func InternalAuth(audience string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if audience == "" {
				next.ServeHTTP(w, r)
				return
			}
			header := r.Header.Get("Authorization")
			if !strings.HasPrefix(header, "Bearer ") {
				httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized",
					"Missing service ID token", r.URL.Path))
				return
			}
			raw := strings.TrimPrefix(header, "Bearer ")
			payload, err := idtoken.Validate(r.Context(), raw, audience)
			if err != nil {
				slog.Warn("invalid internal token", "error", err)
				httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized",
					"Invalid service ID token", r.URL.Path))
				return
			}
			if payload.Issuer != "https://accounts.google.com" && payload.Issuer != "accounts.google.com" {
				httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized",
					"Invalid token issuer", r.URL.Path))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// RequestID injects a request id header if absent.
func RequestID(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reqID := r.Header.Get("X-Request-Id")
		if reqID == "" {
			reqID = time.Now().UTC().Format("20060102T150405.000000000")
		}
		w.Header().Set("X-Request-Id", reqID)
		r.Header.Set("X-Request-Id", reqID)
		next.ServeHTTP(w, r)
	})
}

// AccessLog logs method, path, status and duration.
func AccessLog(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(sw, r)
			logger.Info("request",
				"method", r.Method,
				"path", r.URL.Path,
				"status", sw.status,
				"duration_ms", time.Since(start).Milliseconds(),
				"request_id", w.Header().Get("X-Request-Id"),
			)
		})
	}
}

// Recover converts panics into RFC 9457 500 responses.
func Recover(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if rec := recover(); rec != nil {
					logger.Error("panic recovered", "panic", rec, "path", r.URL.Path)
					httpx.WriteProblem(w, httpx.ProblemFor(http.StatusInternalServerError,
						"Internal error", "Unexpected server error", r.URL.Path))
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}
