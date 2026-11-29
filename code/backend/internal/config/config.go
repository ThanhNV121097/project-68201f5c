// Package config reads the process environment once, at start.
package config

import (
	"errors"
	"strings"
)

// Config is everything the server needs from its environment.
type Config struct {
	Port        string
	DatabaseURL string
}

// Load reads the configuration through getenv (os.Getenv in production).
// The port is PORT, then APP_PORT, then 8080.
func Load(getenv func(string) string) (Config, error) {
	cfg := Config{
		Port:        firstSet(getenv("PORT"), getenv("APP_PORT"), "8080"),
		DatabaseURL: strings.TrimSpace(getenv("DATABASE_URL")),
	}
	if cfg.DatabaseURL == "" {
		return Config{}, errors.New("DATABASE_URL is not set")
	}
	return cfg, nil
}

func firstSet(values ...string) string {
	for _, v := range values {
		if v = strings.TrimSpace(v); v != "" {
			return v
		}
	}
	return ""
}
