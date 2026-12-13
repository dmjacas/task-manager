// Package config centralises environment configuration.
package config

import (
	"os"
	"strconv"
)

// Config holds the service configuration.
type Config struct {
	Port             string
	ProjectID        string
	InternalAudience string
	UseMemoryRepo    bool
	LogLevel         string
}

// Load reads configuration from the environment with safe defaults.
func Load() Config {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	projectID := os.Getenv("FIRESTORE_PROJECT_ID")
	if projectID == "" {
		projectID = os.Getenv("GOOGLE_CLOUD_PROJECT")
	}
	memory, _ := strconv.ParseBool(os.Getenv("USE_MEMORY_REPO"))
	logLevel := os.Getenv("LOG_LEVEL")
	if logLevel == "" {
		logLevel = "info"
	}
	return Config{
		Port:             port,
		ProjectID:        projectID,
		InternalAudience: os.Getenv("INTERNAL_AUTH_AUDIENCE"),
		UseMemoryRepo:    memory,
		LogLevel:         logLevel,
	}
}
