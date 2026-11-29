// Package migrations holds the SQL files the server applies on boot.
//
// The embed directive lives here, beside the files, because a pattern is
// resolved relative to the file that declares it.
package migrations

import "embed"

// FS contains every *.up.sql and *.down.sql file in this directory.
//
//go:embed *.sql
var FS embed.FS
