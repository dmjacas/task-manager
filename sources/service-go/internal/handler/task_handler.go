// Package handler exposes the HTTP transport for the Task service.
package handler

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/dmjacas/task-manager/service-go/internal/domain"
	"github.com/dmjacas/task-manager/service-go/internal/httpx"
	"github.com/dmjacas/task-manager/service-go/internal/middleware"
	"github.com/dmjacas/task-manager/service-go/internal/pagination"
	"github.com/dmjacas/task-manager/service-go/internal/repository"
	"github.com/go-chi/chi/v5"
	"github.com/oklog/ulid/v2"
)

// TaskHandler wires the repository, cursor strategy and clock.
type TaskHandler struct {
	repo   repository.TaskRepository
	cursor pagination.Strategy
	now    func() time.Time
	logger *slog.Logger
}

// NewTaskHandler builds the handler with production defaults.
func NewTaskHandler(repo repository.TaskRepository) *TaskHandler {
	return &TaskHandler{
		repo:   repo,
		cursor: pagination.NewKeyset(),
		now:    func() time.Time { return time.Now().UTC() },
		logger: slog.Default(),
	}
}

// SetClock enables deterministic tests.
func (h *TaskHandler) SetClock(now func() time.Time) { h.now = now }

type listResponse struct {
	Items      []domain.Task `json:"items"`
	NextCursor *string       `json:"nextCursor"`
	HasMore    bool          `json:"hasMore"`
}

type createRequest struct {
	Title       string `json:"title"`
	Description string `json:"description"`
}

type patchRequest struct {
	Title       *string `json:"title"`
	Description *string `json:"description"`
}

// List handles GET /api/v1/tasks.
func (h *TaskHandler) List(w http.ResponseWriter, r *http.Request) {
	identity, ok := middleware.FromContext(r.Context())
	if !ok {
		httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized", "Missing identity", r.URL.Path))
		return
	}
	limit := 0
	if raw := r.URL.Query().Get("limit"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil {
			writeValidation(w, r, []domain.FieldError{{Field: "limit", Message: "must be an integer"}})
			return
		}
		limit = parsed
	}
	limit, err := h.cursor.ValidateLimit(limit)
	if err != nil {
		writeValidation(w, r, []domain.FieldError{{Field: "limit", Message: err.Error()}})
		return
	}
	cursor, err := h.cursor.Decode(r.URL.Query().Get("cursor"))
	if err != nil {
		writeValidation(w, r, []domain.FieldError{{Field: "cursor", Message: "is not a valid cursor"}})
		return
	}
	var cursorPtr *pagination.Cursor
	if !cursor.CreatedAt.IsZero() {
		cursorPtr = &cursor
	}

	items, next, hasMore, err := h.repo.List(r.Context(), identity.ID, limit, cursorPtr)
	if err != nil {
		h.writeInternal(w, r, err)
		return
	}
	if items == nil {
		items = []domain.Task{}
	}
	var nextPtr *string
	if next != "" {
		nextPtr = &next
	}
	httpx.WriteJSON(w, http.StatusOK, listResponse{Items: items, NextCursor: nextPtr, HasMore: hasMore})
}

// Create handles POST /api/v1/tasks.
func (h *TaskHandler) Create(w http.ResponseWriter, r *http.Request) {
	identity, ok := middleware.FromContext(r.Context())
	if !ok {
		httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized", "Missing identity", r.URL.Path))
		return
	}
	var req createRequest
	if err := decodeJSON(r, &req); err != nil {
		writeValidation(w, r, []domain.FieldError{{Field: "body", Message: "must be a valid JSON object"}})
		return
	}
	title, description := domain.Normalize(req.Title, req.Description)
	if err := domain.ValidateCreate(title, description); err != nil {
		writeValidationError(w, r, err)
		return
	}
	task := domain.Task{
		ID:          ulid.Make().String(),
		UserID:      identity.ID,
		UserEmail:   identity.Email,
		Title:       title,
		Description: description,
		Status:      domain.StatusPending,
		CreatedAt:   domain.StoredTime(h.now()),
	}
	created, err := h.repo.Create(r.Context(), task)
	if err != nil {
		h.writeInternal(w, r, err)
		return
	}
	w.Header().Set("Location", "/api/v1/tasks/"+created.ID)
	httpx.WriteJSON(w, http.StatusCreated, created)
}

// Get handles GET /api/v1/tasks/{id}.
func (h *TaskHandler) Get(w http.ResponseWriter, r *http.Request) {
	identity := mustIdentity(w, r)
	if identity.ID == "" {
		return
	}
	task, err := h.repo.Get(r.Context(), identity.ID, chi.URLParam(r, "id"))
	if err != nil {
		h.writeRepoError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, task)
}

// Patch handles PATCH /api/v1/tasks/{id}.
func (h *TaskHandler) Patch(w http.ResponseWriter, r *http.Request) {
	identity := mustIdentity(w, r)
	if identity.ID == "" {
		return
	}
	var req patchRequest
	if err := decodeJSON(r, &req); err != nil {
		writeValidation(w, r, []domain.FieldError{{Field: "body", Message: "must be a valid JSON object"}})
		return
	}
	if req.Title == nil && req.Description == nil {
		writeValidation(w, r, []domain.FieldError{{Field: "body", Message: "at least one field is required"}})
		return
	}
	title, description := "", ""
	if req.Title != nil {
		title = strings.TrimSpace(*req.Title)
		req.Title = &title
	}
	if req.Description != nil {
		description = strings.TrimSpace(*req.Description)
		req.Description = &description
	}
	if err := domain.ValidateUpdate(req.Title, req.Description); err != nil {
		writeValidationError(w, r, err)
		return
	}
	task, err := h.repo.Update(r.Context(), identity.ID, chi.URLParam(r, "id"), repository.UpdateInput{
		Title:       req.Title,
		Description: req.Description,
	})
	if err != nil {
		h.writeRepoError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, task)
}

// Complete handles POST /api/v1/tasks/{id}/complete (idempotent).
func (h *TaskHandler) Complete(w http.ResponseWriter, r *http.Request) {
	identity := mustIdentity(w, r)
	if identity.ID == "" {
		return
	}
	task, err := h.repo.Complete(r.Context(), identity.ID, chi.URLParam(r, "id"))
	if err != nil {
		h.writeRepoError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, task)
}

// Delete handles DELETE /api/v1/tasks/{id}.
func (h *TaskHandler) Delete(w http.ResponseWriter, r *http.Request) {
	identity := mustIdentity(w, r)
	if identity.ID == "" {
		return
	}
	if err := h.repo.Delete(r.Context(), identity.ID, chi.URLParam(r, "id")); err != nil {
		h.writeRepoError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Me handles GET /api/v1/me.
func (h *TaskHandler) Me(w http.ResponseWriter, r *http.Request) {
	id, ok := middleware.FromContext(r.Context())
	if !ok {
		httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized", "Missing identity", r.URL.Path))
		return
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]string{
		"id":      id.ID,
		"name":    id.Name,
		"email":   id.Email,
		"picture": id.Picture,
	})
}

// Health handles GET /healthz.
func Health(w http.ResponseWriter, _ *http.Request) {
	httpx.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func mustIdentity(w http.ResponseWriter, r *http.Request) middleware.Identity {
	id, ok := middleware.FromContext(r.Context())
	if !ok {
		httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized", "Missing identity", r.URL.Path))
		return middleware.Identity{}
	}
	return id
}

func decodeJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	dec := json.NewDecoder(io.LimitReader(r.Body, 1<<20))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return err
	}
	if dec.More() {
		return errors.New("unexpected trailing content")
	}
	return nil
}

func writeValidation(w http.ResponseWriter, r *http.Request, fields []domain.FieldError) {
	p := httpx.ProblemFor(http.StatusUnprocessableEntity, "Validation error", "The request payload is invalid", r.URL.Path)
	p.Errors = fields
	httpx.WriteProblem(w, p)
}

func writeValidationError(w http.ResponseWriter, r *http.Request, err error) {
	var ve *domain.ValidationError
	if errors.As(err, &ve) {
		writeValidation(w, r, ve.Fields)
		return
	}
	writeValidation(w, r, []domain.FieldError{{Field: "body", Message: "is invalid"}})
}

func (h *TaskHandler) writeRepoError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, domain.ErrNotFound):
		httpx.WriteProblem(w, httpx.ProblemFor(http.StatusNotFound, "Not found", "Task not found", r.URL.Path))
	case errors.Is(err, domain.ErrValidation):
		writeValidationError(w, r, err)
	default:
		h.writeInternal(w, r, err)
	}
}

// writeInternal logs the original error and answers a generic 500: the cause
// (e.g. FAILED_PRECONDITION for a missing index) never reaches the client.
func (h *TaskHandler) writeInternal(w http.ResponseWriter, r *http.Request, err error) {
	h.logger.Error("request failed", "error", err, "method", r.Method, "path", r.URL.Path,
		"request_id", r.Header.Get("X-Request-Id"))
	httpx.WriteProblem(w, httpx.ProblemFor(http.StatusInternalServerError, "Internal error", "Unexpected server error", r.URL.Path))
}

// Stats handles GET /api/v1/tasks/stats: totals for the caller, not the loaded page.
func (h *TaskHandler) Stats(w http.ResponseWriter, r *http.Request) {
	identity, ok := middleware.FromContext(r.Context())
	if !ok {
		httpx.WriteProblem(w, httpx.ProblemFor(http.StatusUnauthorized, "Unauthorized", "Missing identity", r.URL.Path))
		return
	}
	stats, err := h.repo.Stats(r.Context(), identity.ID)
	if err != nil {
		h.writeInternal(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, stats)
}
