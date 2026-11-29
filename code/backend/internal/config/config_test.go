package config

import "testing"

func env(m map[string]string) func(string) string {
	return func(k string) string { return m[k] }
}

func TestLoadPortPrecedence(t *testing.T) {
	cases := []struct {
		name string
		env  map[string]string
		want string
	}{
		{"PORT wins", map[string]string{"PORT": "9000", "APP_PORT": "9001", "DATABASE_URL": "x"}, "9000"},
		{"APP_PORT next", map[string]string{"APP_PORT": "9001", "DATABASE_URL": "x"}, "9001"},
		{"default", map[string]string{"DATABASE_URL": "x"}, "8080"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			cfg, err := Load(env(c.env))
			if err != nil {
				t.Fatal(err)
			}
			if cfg.Port != c.want {
				t.Fatalf("port = %q, want %q", cfg.Port, c.want)
			}
		})
	}
}

func TestLoadRequiresDatabaseURL(t *testing.T) {
	if _, err := Load(env(map[string]string{"PORT": "8080"})); err == nil {
		t.Fatal("expected an error when DATABASE_URL is missing")
	}
}
