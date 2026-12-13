package config_test

import (
	"strings"
	"testing"

	"github.com/dmjacas/task-manager/service-go/internal/config"
)

func TestValidateRequiresServiceAuthInProduction(t *testing.T) {
	const aud = "https://task-manager-go.a.run.app"
	const sa = "task-manager-gateway@p.iam.gserviceaccount.com"
	cases := []struct {
		name    string
		env     map[string]string
		wantErr string
	}{
		{"local without audience", map[string]string{}, ""},
		{"cloud run without audience", map[string]string{"K_SERVICE": "task-manager-go"}, "INTERNAL_AUTH_AUDIENCE"},
		{"APP_ENV without audience", map[string]string{"APP_ENV": "production", "INTERNAL_AUTH_ALLOWED_EMAILS": sa}, "INTERNAL_AUTH_AUDIENCE"},
		{"cloud run without emails", map[string]string{"K_SERVICE": "x", "INTERNAL_AUTH_AUDIENCE": aud}, "INTERNAL_AUTH_ALLOWED_EMAILS"},
		{"cloud run complete", map[string]string{"K_SERVICE": "x", "INTERNAL_AUTH_AUDIENCE": aud, "INTERNAL_AUTH_ALLOWED_EMAILS": " " + sa + " ,"}, ""},
		{"APP_ENV=staging is not production", map[string]string{"APP_ENV": "staging"}, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			for _, k := range []string{"K_SERVICE", "APP_ENV", "INTERNAL_AUTH_AUDIENCE", "INTERNAL_AUTH_ALLOWED_EMAILS"} {
				t.Setenv(k, tc.env[k])
			}
			cfg := config.Load()
			err := cfg.Validate()
			if tc.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), tc.wantErr) {
				t.Fatalf("expected error containing %q, got %v", tc.wantErr, err)
			}
		})
	}

	t.Setenv("K_SERVICE", "x")
	t.Setenv("INTERNAL_AUTH_ALLOWED_EMAILS", " a@x.com , b@x.com,")
	if got := config.Load().InternalAllowedEmails; len(got) != 2 || got[0] != "a@x.com" || got[1] != "b@x.com" {
		t.Fatalf("unexpected email list %q", got)
	}
}
