package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

type diagnosticLogger struct {
	mu     sync.Mutex
	runID  string
	source string
	path   string
}

func newDiagnosticLogger(source string, runID string) *diagnosticLogger {
	return &diagnosticLogger{
		runID:  runID,
		source: source,
		path:   filepath.Join(diagnosticLogDir(), "spa-shell.jsonl"),
	}
}

func newDiagnosticRunID() string {
	if value := strings.TrimSpace(os.Getenv("SPA_RUN_ID")); value != "" {
		return value
	}
	random := make([]byte, 4)
	_, _ = rand.Read(random)
	return time.Now().UTC().Format("20060102T150405Z") + "-" + hex.EncodeToString(random)
}

func diagnosticLogDir() string {
	if value := strings.TrimSpace(os.Getenv("SPA_LOG_DIR")); value != "" {
		return expandHome(value)
	}
	if runtime.GOOS == "darwin" {
		if home, err := os.UserHomeDir(); err == nil {
			return filepath.Join(home, "Library", "Logs", "SPA")
		}
	}
	if dir, err := os.UserCacheDir(); err == nil {
		return filepath.Join(dir, "SPA", "logs")
	}
	return filepath.Join(os.TempDir(), "SPA", "logs")
}

func expandHome(value string) string {
	if value == "~" {
		if home, err := os.UserHomeDir(); err == nil {
			return home
		}
	}
	if strings.HasPrefix(value, "~/") {
		if home, err := os.UserHomeDir(); err == nil {
			return filepath.Join(home, strings.TrimPrefix(value, "~/"))
		}
	}
	return value
}

func (l *diagnosticLogger) Info(module string, event string, fields map[string]interface{}) {
	l.write("info", module, event, fields)
}

func (l *diagnosticLogger) Warn(module string, event string, fields map[string]interface{}) {
	l.write("warn", module, event, fields)
}

func (l *diagnosticLogger) Error(module string, event string, err error, fields map[string]interface{}) {
	if fields == nil {
		fields = map[string]interface{}{}
	}
	if err != nil {
		fields["error_message"] = err.Error()
	}
	l.write("error", module, event, fields)
}

func (l *diagnosticLogger) write(level string, module string, event string, fields map[string]interface{}) {
	if l == nil {
		return
	}
	record := map[string]interface{}{
		"ts":     time.Now().UTC().Format(time.RFC3339Nano),
		"level":  level,
		"source": l.source,
		"module": module,
		"event":  event,
		"run_id": l.runID,
		"pid":    os.Getpid(),
	}
	if len(fields) > 0 {
		record["fields"] = sanitizeDiagnosticFields(fields)
	}
	line, err := json.Marshal(record)
	if err != nil {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if err := os.MkdirAll(filepath.Dir(l.path), 0o755); err != nil {
		return
	}
	file, err := os.OpenFile(l.path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer file.Close()
	_, _ = file.Write(append(line, '\n'))
}

func sanitizeDiagnosticFields(fields map[string]interface{}) map[string]interface{} {
	safe := map[string]interface{}{}
	for key, value := range fields {
		lower := strings.ToLower(key)
		if strings.Contains(lower, "token") ||
			strings.Contains(lower, "secret") ||
			strings.Contains(lower, "password") ||
			strings.Contains(lower, "api_key") ||
			strings.Contains(lower, "apikey") ||
			strings.Contains(lower, "authorization") ||
			strings.Contains(lower, "raw") ||
			strings.Contains(lower, "content") ||
			strings.Contains(lower, "body") ||
			strings.Contains(lower, "prompt") {
			safe[key] = "[redacted]"
			continue
		}
		safe[key] = value
	}
	return safe
}
