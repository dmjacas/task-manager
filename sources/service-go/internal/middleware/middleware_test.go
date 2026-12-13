package middleware_test

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/dmjacas/task-manager/service-go/internal/middleware"
	"google.golang.org/api/idtoken"
)

const (
	audience = "https://task-manager-go.a.run.app"
	gwSA     = "task-manager-gateway@p.iam.gserviceaccount.com"
)

// fakeValidator emulates idtoken.Validate: the token string selects the payload.
func fakeValidator(_ context.Context, token, aud string) (*idtoken.Payload, error) {
	payload := &idtoken.Payload{Issuer: "https://accounts.google.com", Audience: aud,
		Claims: map[string]any{"email": gwSA, "email_verified": true}}
	switch token {
	case "valid":
	case "valid-short-iss":
		payload.Issuer = "accounts.google.com"
	case "wrong-aud":
		return nil, errors.New("idtoken: audience provided does not match aud claim in the JWT")
	case "expired":
		return nil, errors.New("idtoken: token expired")
	case "bad-signature":
		return nil, errors.New("idtoken: invalid token signature")
	case "wrong-iss":
		payload.Issuer = "https://evil.example"
	case "other-sa":
		payload.Claims["email"] = "attacker@other.iam.gserviceaccount.com"
	case "unverified":
		payload.Claims["email_verified"] = false
	default:
		return nil, errors.New("idtoken: malformed")
	}
	return payload, nil
}

func TestInternalAuth(t *testing.T) {
	t.Parallel()
	ok := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	h := middleware.InternalAuth(middleware.InternalAuthConfig{
		Audience: audience, AllowedEmails: []string{gwSA}, Validate: fakeValidator,
	})(ok)

	cases := []struct {
		name, auth string
		want       int
	}{
		{"no header", "", http.StatusUnauthorized},
		{"basic scheme", "Basic dXNlcjpwYXNz", http.StatusUnauthorized},
		{"empty bearer", "Bearer ", http.StatusUnauthorized},
		{"wrong audience", "Bearer wrong-aud", http.StatusUnauthorized},
		{"expired", "Bearer expired", http.StatusUnauthorized},
		{"bad signature", "Bearer bad-signature", http.StatusUnauthorized},
		{"wrong issuer", "Bearer wrong-iss", http.StatusUnauthorized},
		{"other service account", "Bearer other-sa", http.StatusForbidden},
		{"email not verified", "Bearer unverified", http.StatusForbidden},
		{"allowed", "Bearer valid", http.StatusNoContent},
		{"allowed short issuer", "Bearer valid-short-iss", http.StatusNoContent},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/api/v1/tasks", nil)
			req.Header.Set("X-User-Id", "victim")
			if tc.auth != "" {
				req.Header.Set("Authorization", tc.auth)
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("expected %d, got %d (%s)", tc.want, rec.Code, rec.Body)
			}
			if tc.want >= 400 {
				if ct := rec.Header().Get("Content-Type"); !strings.Contains(ct, "application/problem+json") {
					t.Fatalf("expected problem+json, got %q", ct)
				}
				// NFR-6: the validation error stays in the log, never in the body.
				if strings.Contains(rec.Body.String(), "idtoken") || strings.Contains(rec.Body.String(), "attacker") {
					t.Fatalf("response leaks validation detail: %s", rec.Body)
				}
			}
		})
	}
}

func TestInternalAuthWithoutAllowListOnlyChecksToken(t *testing.T) {
	t.Parallel()
	h := middleware.InternalAuth(middleware.InternalAuthConfig{Audience: audience, Validate: fakeValidator})(
		http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }))
	req := httptest.NewRequest(http.MethodGet, "/api/v1/tasks", nil)
	req.Header.Set("Authorization", "Bearer other-sa")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("expected 204, got %d", rec.Code)
	}
}

func TestIdentityDecodesUserName(t *testing.T) {
	t.Parallel()
	var got middleware.Identity
	h := middleware.IdentityMiddleware(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		got, _ = middleware.FromContext(r.Context())
	}))
	for header, want := range map[string]string{
		"Jos%C3%A9%20P%C3%A9rez": "José Pérez",
		"Local Dev":              "Local Dev",
		"50%zz":                  "50%zz",
	} {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/me", nil)
		req.Header.Set("X-User-Id", "u1")
		req.Header.Set("X-User-Name", header)
		h.ServeHTTP(httptest.NewRecorder(), req)
		if got.Name != want {
			t.Fatalf("X-User-Name %q: expected %q, got %q", header, want, got.Name)
		}
	}
}

func TestRecoverReturnsProblem(t *testing.T) {
	t.Parallel()
	var buf bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buf, nil))
	h := middleware.RequestID(middleware.Recover(logger)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom secret")
	})))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/v1/tasks", nil))
	if rec.Code != http.StatusInternalServerError || !strings.Contains(rec.Header().Get("Content-Type"), "problem+json") {
		t.Fatalf("expected 500 problem+json, got %d %q", rec.Code, rec.Header().Get("Content-Type"))
	}
	if strings.Contains(rec.Body.String(), "boom") || strings.Contains(rec.Body.String(), "goroutine") {
		t.Fatalf("response leaks panic detail: %s", rec.Body)
	}
	logs := buf.String()
	for _, want := range []string{`"level":"ERROR"`, "boom secret", `"stack":"goroutine`, `"request_id":"`} {
		if !strings.Contains(logs, want) {
			t.Fatalf("log missing %s: %s", want, logs)
		}
	}
}

func TestAccessLogFields(t *testing.T) {
	t.Parallel()
	var buf bytes.Buffer
	logger := slog.New(slog.NewJSONHandler(&buf, nil))
	h := middleware.RequestID(middleware.AccessLog(logger)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusCreated)
	})))
	req := httptest.NewRequest(http.MethodPost, "/api/v1/tasks", nil)
	req.Header.Set("X-Request-Id", "req-123")
	h.ServeHTTP(httptest.NewRecorder(), req)
	logs := buf.String()
	for _, want := range []string{`"method":"POST"`, `"path":"/api/v1/tasks"`, `"status":201`, `"duration_ms":`, `"request_id":"req-123"`} {
		if !strings.Contains(logs, want) {
			t.Fatalf("log missing %s: %s", want, logs)
		}
	}
}
