// Package server builds the HTTP handler. Routes are registered here and
// implemented in their own packages as the stories land.
package server

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"time"
)

// Check reports whether a dependency is usable; nil means healthy.
type Check func(ctx context.Context) error

// New returns the root handler. dbCheck proves the database answers.
func New(dbCheck Check) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", healthz(dbCheck))
	return mux
}

// healthz answers 200 only while the database answers SELECT 1. The server
// does not listen before its migrations have run, so a 200 also means the
// schema is in place.
func healthz(dbCheck Check) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		status, body := http.StatusOK, map[string]string{"status": "ok"}
		if err := dbCheck(ctx); err != nil {
			slog.Error("health check failed", "err", err)
			status, body = http.StatusServiceUnavailable, map[string]string{"status": "unavailable"}
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(body)
	}
}
