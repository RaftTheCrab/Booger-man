# Go

**Pick when:** `.go`, `go.mod`, `go.sum`, gofmt, goroutine, channel, gin, echo, fiber, chi, `go test`, "golang".

## Check tools
`go version` · `golangci-lint --version` (optional) · `staticcheck` (optional)

## Shape
- Existing module: follow the `go.mod` module path, packages and layout. Never add a second module inside it without reason.
- New module inside a repo: `go mod init <module-path>`; binaries in `cmd/<app>/main.go`; private packages in `internal/`; `pkg/` only if outside code imports it.
- stdlib first: `net/http` (Go 1.22+ patterns: `mux.HandleFunc("GET /items/{id}", h)`), `encoding/json`, `database/sql`, `log/slog`. Add deps only when they earn it: `go get`, then `go mod tidy`.

## Commands
`go build ./...` · `go run ./cmd/app` · `go test ./...` · `go test -race ./...` · `go test -run TestX -v ./pkg/...` · `go test -cover ./...`
Format: `gofmt -l .` (must print nothing) · `go vet ./...` · `golangci-lint run` (if installed)
Deps: `go get example.com/pkg@v1.2.3` · `go mod tidy` · `go mod why example.com/pkg`
Debug: `dlv debug ./cmd/app` (if installed); `go test -v -run X -count=1`; `GODEBUG=gctrace=1`.

## Rules that prevent bugs
- Errors are values: `if err != nil { return fmt.Errorf("load config: %w", err) }`. Wrap with `%w`; compare with `errors.Is` / `errors.As`.
- Never drop errors silently (`_ = f()` only where documented). Handle close errors where they matter.
- `context.Context` is the first param of anything doing IO/network/DB. Never store a context in a struct.
- Goroutines: every one has an owner and an exit (ctx cancel, `close(ch)`, `WaitGroup`, or `errgroup`). Never start one you cannot stop.
- Channels: sender closes; receiver never closes. Prefer plain functions + `errgroup` over channel spaghetti.
- Slices: `append` may share the backing array; copy a sub-slice before mutating it.
- Maps are not safe for concurrent writes: guard with `sync.Mutex` / `sync.RWMutex`, or isolate per goroutine.
- Interfaces: define at the consumer, keep them small (1-3 methods). Accept interfaces, return structs.
- SQL: `defer rows.Close()`, check `rows.Err()` after the loop, parameters `$1` / `?`, never string-built SQL from user input.
- Zero values should be useful; add `NewX` constructors when they cannot be.
- No `init()` side effects; wire dependencies in `main`.

## Patterns
```go
func load(path string) ([]byte, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", path, err)
	}
	return data, nil
}
```
```go
func (s *Server) handleGet(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	item, err := s.store.Get(r.Context(), id)
	if errors.Is(err, ErrNotFound) {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	if err != nil {
		slog.Error("get item", "id", id, "err", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(item)
}
```
```go
func TestParse(t *testing.T) {
	tests := []struct {
		name string
		in   string
		want int
	}{
		{"empty", "", 0},
		{"two words", "a b", 2},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := parse(tt.in); got != tt.want {
				t.Fatalf("parse(%q) = %d, want %d", tt.in, got, tt.want)
			}
		})
	}
}
```

## Gotchas
- Range loop variable capture was fixed in Go 1.22, but only when `go.mod` declares `go 1.22`+. On older modules: `v := v` inside the loop.
- Nil interface vs nil pointer: an interface holding a typed nil is not `== nil`. Return untyped `nil`.
- `defer` inside a loop runs at function end, not iteration end — extract a function or close explicitly.
- JSON: unexported fields are skipped; `[]byte` encodes as base64; unknown fields are ignored unless `DisallowUnknownFields`.
- `time.Now()` carries a local zone: store `time.Now().UTC()`, send RFC 3339.
- Integer division truncates; money in integer cents.
- Map iteration order is random — sort keys when output order matters.
- `os.Exit` skips defers.
- Skipping `-race` on concurrent code hides real bugs.

## Done means
- `gofmt -l .` prints nothing
- `go vet ./...` clean
- `go test -race ./...` passes
- binary built and ran, or handler hit with a real request; report command + output
