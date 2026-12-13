// Command server starts the Task Manager Go microservice.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/dmjacas/task-manager/service-go/internal/config"
	"github.com/dmjacas/task-manager/service-go/internal/handler"
	"github.com/dmjacas/task-manager/service-go/internal/middleware"
	"github.com/dmjacas/task-manager/service-go/internal/repository"
)

func main() {
	cfg := config.Load()
	logger := newLogger(cfg.LogLevel)
	slog.SetDefault(logger)

	// Fail fast: in production the gateway's service token is mandatory.
	if err := cfg.Validate(); err != nil {
		logger.Error("invalid configuration, refusing to start", "error", err, "production", cfg.Production)
		os.Exit(1)
	}
	if cfg.InternalAudience == "" {
		logger.Warn("internal auth disabled: INTERNAL_AUTH_AUDIENCE is empty (local development only)")
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var repo repository.TaskRepository
	if cfg.UseMemoryRepo {
		logger.Warn("using in-memory task repository (non persistent)")
		repo = repository.NewMemory()
	} else {
		projectID := cfg.ProjectID
		if projectID == "" {
			projectID = firestore.DetectProjectID
		}
		client, err := firestore.NewClient(ctx, projectID)
		if err != nil {
			logger.Error("cannot create Firestore client", "error", err)
			os.Exit(1)
		}
		defer func() {
			if err := client.Close(); err != nil {
				logger.Error("cannot close Firestore client", "error", err)
			}
		}()
		logger.Info("connected to Firestore", "project", projectID)
		repo = repository.NewFirestore(client)
	}

	router := handler.NewRouter(repo, logger, middleware.InternalAuthConfig{
		Audience:      cfg.InternalAudience,
		AllowedEmails: cfg.InternalAllowedEmails,
	})
	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		logger.Info("task service listening", "port", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server failed", "error", err)
			stop()
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("graceful shutdown failed", "error", err)
	}
	logger.Info("task service stopped")
}

func newLogger(level string) *slog.Logger {
	var lvl slog.Level
	if err := lvl.UnmarshalText([]byte(level)); err != nil {
		lvl = slog.LevelInfo
	}
	handler := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: lvl})
	return slog.New(handler)
}
