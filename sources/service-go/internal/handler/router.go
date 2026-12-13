package handler

import (
	"log/slog"
	"net/http"

	"github.com/dmjacas/task-manager/service-go/internal/middleware"
	"github.com/dmjacas/task-manager/service-go/internal/repository"
	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
)

// NewRouter assembles the middleware chain and routes.
// PATTERN: Chain of Responsibility — requestId → log → recover → internal auth → identity.
func NewRouter(repo repository.TaskRepository, logger *slog.Logger, internalAuth middleware.InternalAuthConfig) http.Handler {
	h := NewTaskHandler(repo)
	h.logger = logger
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(chimw.RealIP)
	r.Use(middleware.AccessLog(logger))
	r.Use(middleware.Recover(logger))

	r.Get("/healthz", Health)

	r.Route("/api/v1", func(r chi.Router) {
		// Order matters: identity headers are only trusted after InternalAuth.
		r.Use(middleware.InternalAuth(internalAuth))
		r.Use(middleware.IdentityMiddleware)
		r.Get("/me", h.Me)
		r.Get("/tasks", h.List)
		r.Post("/tasks", h.Create)
		r.Get("/tasks/stats", h.Stats)
		r.Get("/tasks/{id}", h.Get)
		r.Patch("/tasks/{id}", h.Patch)
		r.Post("/tasks/{id}/complete", h.Complete)
		r.Delete("/tasks/{id}", h.Delete)
	})
	return r
}
