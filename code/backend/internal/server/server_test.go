package server

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func get(t *testing.T, check Check) int {
	t.Helper()
	rec := httptest.NewRecorder()
	New(check).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	return rec.Code
}

func TestHealthzOK(t *testing.T) {
	if code := get(t, func(context.Context) error { return nil }); code != http.StatusOK {
		t.Fatalf("status = %d, want 200", code)
	}
}

func TestHealthzDatabaseDown(t *testing.T) {
	if code := get(t, func(context.Context) error { return errors.New("down") }); code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", code)
	}
}
