// Package config centralises environment configuration.
package config

import (
	"errors"
	"os"
	"strconv"
	"strings"
)

// Config holds the service configuration.
type Config struct {
	Port             string
	ProjectID        string
	InternalAudience string
	// InternalAllowedEmails lists the service accounts allowed to call the
	// service (INTERNAL_AUTH_ALLOWED_EMAILS, comma separated).
	InternalAllowedEmails []string
	// Production is true on Cloud Run (K_SERVICE) or with APP_ENV=production.
	Production    bool
	UseMemoryRepo bool
	LogLevel      string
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
		Port:                  port,
		ProjectID:             projectID,
		InternalAudience:      strings.TrimSpace(os.Getenv("INTERNAL_AUTH_AUDIENCE")),
		InternalAllowedEmails: splitList(os.Getenv("INTERNAL_AUTH_ALLOWED_EMAILS")),
		Production:            os.Getenv("K_SERVICE") != "" || os.Getenv("APP_ENV") == "production",
		UseMemoryRepo:         memory,
		LogLevel:              logLevel,
	}
}

// Validate refuses configurations that would leave the service open in
// production: the gateway's service token must be required there.
func (c Config) Validate() error {
	if !c.Production {
		return nil
	}
	var errs []error
	if c.InternalAudience == "" {
		errs = append(errs, errors.New("INTERNAL_AUTH_AUDIENCE is required in production"))
	}
	if len(c.InternalAllowedEmails) == 0 {
		errs = append(errs, errors.New("INTERNAL_AUTH_ALLOWED_EMAILS is required in production"))
	}
	return errors.Join(errs...)
}

func splitList(raw string) []string {
	var out []string
	for _, item := range strings.Split(raw, ",") {
		if item = strings.TrimSpace(item); item != "" {
			out = append(out, item)
		}
	}
	return out
}
