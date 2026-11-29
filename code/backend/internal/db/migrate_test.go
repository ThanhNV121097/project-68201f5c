package db

import (
	"context"
	"database/sql"
	"os"
	"reflect"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/ThanhNV121097/project-68201f5c/backend/migrations"
)

func TestStatements(t *testing.T) {
	body := "-- a comment\nCREATE INDEX CONCURRENTLY a ON t (x);\n\n-- another\nCREATE INDEX CONCURRENTLY b ON t (y);\n"
	want := []string{"CREATE INDEX CONCURRENTLY a ON t (x)", "CREATE INDEX CONCURRENTLY b ON t (y)"}
	if got := statements(body); !reflect.DeepEqual(got, want) {
		t.Fatalf("statements = %q, want %q", got, want)
	}
}

// testPool connects to TEST_DATABASE_URL inside a private schema that is
// dropped afterwards, and skips when the variable is not set.
func testPool(t *testing.T) *sql.DB {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	admin, err := Open(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	const schema = "migrate_test"
	if _, err := admin.ExecContext(ctx, `DROP SCHEMA IF EXISTS `+schema+` CASCADE`); err != nil {
		t.Fatal(err)
	}
	if _, err := admin.ExecContext(ctx, `CREATE SCHEMA `+schema); err != nil {
		t.Fatal(err)
	}
	sep := "?"
	if strings.Contains(url, "?") {
		sep = "&"
	}
	pool, err := Open(ctx, url+sep+"search_path="+schema)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = pool.Close()
		_, _ = admin.ExecContext(ctx, `DROP SCHEMA IF EXISTS `+schema+` CASCADE`)
		_ = admin.Close()
	})
	return pool
}

func count(t *testing.T, d *sql.DB, query string) int {
	t.Helper()
	var n int
	if err := d.QueryRowContext(context.Background(), query).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func TestMigrateAppliesOnceInOrder(t *testing.T) {
	pool := testPool(t)
	files := fstest.MapFS{
		"20260101000000_a.up.sql": {Data: []byte("CREATE TABLE widgets (id int PRIMARY KEY, name text);")},
		"20260102000000_b.up.sql": {Data: []byte("INSERT INTO widgets VALUES (1, 'one');")},
		"20260103000000_c.up.sql": {Data: []byte("-- index on a table that already has rows\nCREATE INDEX CONCURRENTLY widgets_name ON widgets (name);")},
		"20260103000000_c.down.sql": {Data: []byte("DROP INDEX widgets_name;")},
	}
	ctx := context.Background()
	for i := 0; i < 2; i++ {
		if err := Migrate(ctx, pool, files); err != nil {
			t.Fatalf("run %d: %v", i+1, err)
		}
	}
	if n := count(t, pool, `SELECT count(*) FROM schema_migrations`); n != 3 {
		t.Fatalf("schema_migrations rows = %d, want 3", n)
	}
	if n := count(t, pool, `SELECT count(*) FROM widgets`); n != 1 {
		t.Fatalf("widgets rows = %d, want 1 (second run must be a no-op)", n)
	}
}

func TestMigrateRollsBackAFailedFile(t *testing.T) {
	pool := testPool(t)
	files := fstest.MapFS{
		"20260101000000_bad.up.sql": {Data: []byte("CREATE TABLE half (id int); SELECT * FROM missing_table;")},
	}
	if err := Migrate(context.Background(), pool, files); err == nil {
		t.Fatal("expected an error")
	}
	if n := count(t, pool, `SELECT count(*) FROM schema_migrations`); n != 0 {
		t.Fatalf("a failed file must not be recorded, got %d rows", n)
	}
	if n := count(t, pool, `SELECT count(*) FROM information_schema.tables WHERE table_schema = 'migrate_test' AND table_name = 'half'`); n != 0 {
		t.Fatal("a failed file must leave no partial table")
	}
}

func TestShippedMigrationsApply(t *testing.T) {
	pool := testPool(t)
	if err := Migrate(context.Background(), pool, migrations.FS); err != nil {
		t.Fatal(err)
	}
}
