package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

const defaultAPIPort = 37621
const finderSafePath = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
const petWindowWidth = 360
const petWindowHeight = 140

type App struct {
	ctx          context.Context
	apiPort      int
	apiBase      string
	profile      RuntimeProfile
	repoRoot     string
	runID        string
	logger       *diagnosticLogger
	coreMu       sync.Mutex
	coreProcess  *exec.Cmd
	shellSurface string
	petMu        sync.Mutex
	petProcess   *exec.Cmd
	monitorStop  chan struct{}
	monitorOnce  sync.Once
	shutdownOnce sync.Once
}

type ClipboardCaptureCandidate struct {
	Kind      string `json:"kind"`
	Signature string `json:"signature"`
	Preview   string `json:"preview"`
	Text      string `json:"text,omitempty"`
	Filename  string `json:"filename,omitempty"`
	Path      string `json:"path,omitempty"`
}

func NewApp() *App {
	port := apiPortFromEnv()
	runID := newDiagnosticRunID()
	profile := resolveRuntimeProfile()
	return &App{
		apiPort:      port,
		apiBase:      fmt.Sprintf("http://127.0.0.1:%d", port),
		profile:      profile,
		repoRoot:     profile.RepoRoot,
		runID:        runID,
		logger:       newDiagnosticLogger("shell", runID),
		shellSurface: shellSurfaceFromEnv(),
		monitorStop:  make(chan struct{}),
	}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.logger.Info("shell", "app.start", map[string]interface{}{
		"api_port": a.apiPort,
		"api_base": a.apiBase,
		"profile":  a.profile.Name,
	})
	if a.shellSurface == "pet-companion" {
		a.positionPetWindow(ctx)
	}
	if a.shellSurface != "pet-companion" {
		if err := a.startCoreService(); err != nil {
			fmt.Printf("[wails-shell] failed to start SPA core: %v\n", err)
			a.logger.Error("shell", "core.start_failed", err, map[string]interface{}{"api_port": a.apiPort})
		}
		go a.monitorCoreService()
	}
	if delay := smokeAutoQuitDelay(); delay > 0 {
		a.logger.Info("shell", "smoke.auto_quit_scheduled", map[string]interface{}{"delay_ms": int(delay / time.Millisecond)})
		go func() {
			time.Sleep(delay)
			runtime.Quit(ctx)
		}()
	}
}

func (a *App) shutdown(ctx context.Context) {
	a.shutdownOnce.Do(func() {
		a.logger.Info("shell", "app.shutdown", map[string]interface{}{"api_port": a.apiPort})
		a.monitorOnce.Do(func() {
			close(a.monitorStop)
		})

		a.coreMu.Lock()
		cmd := a.coreProcess
		a.coreProcess = nil
		a.coreMu.Unlock()

		if cmd != nil {
			a.logger.Info("shell", "core.terminate", map[string]interface{}{"core_pid": cmd.Process.Pid})
			terminateCoreProcess(cmd)
		}

		a.petMu.Lock()
		pet := a.petProcess
		a.petProcess = nil
		a.petMu.Unlock()
		if pet != nil {
			a.logger.Info("shell", "pet.terminate", map[string]interface{}{"pet_pid": pet.Process.Pid})
			terminateCoreProcess(pet)
		}
	})
}

func (a *App) GetApiBase() string {
	return a.apiBase
}

func (a *App) EnsureCoreReady() (string, error) {
	a.logger.Info("shell", "core.ensure_ready", map[string]interface{}{"api_port": a.apiPort})
	if a.shellSurface == "pet-companion" {
		return a.apiBase, nil
	}
	if err := a.startCoreService(); err != nil {
		a.logger.Error("shell", "core.ensure_ready_failed", err, map[string]interface{}{"api_port": a.apiPort})
		return a.apiBase, err
	}
	return a.apiBase, nil
}

func (a *App) GetShellSurface() string {
	return a.shellSurface
}

func (a *App) ReadClipboardCandidate() (*ClipboardCaptureCandidate, error) {
	if a.ctx == nil {
		return nil, nil
	}

	text, err := runtime.ClipboardGetText(a.ctx)
	if err != nil {
		return nil, err
	}
	text = strings.TrimSpace(text)

	if document := readClipboardDocumentCandidate(text); document != nil {
		return document, nil
	}

	if len(text) < 3 {
		return nil, nil
	}

	kind := "text"
	if isLikelyURL(text) {
		kind = "link"
	}

	return &ClipboardCaptureCandidate{
		Kind:      kind,
		Signature: hashClipboardValue(fmt.Sprintf("%s:%s", kind, text)),
		Text:      text,
		Preview:   truncate(text, 500),
	}, nil
}

func (a *App) SelectArchiveVaultDirectory() (string, error) {
	if a.ctx == nil {
		return "", nil
	}

	selection, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select SPA Archive Vault",
	})
	if err != nil {
		a.logger.Error("shell", "archive.select_vault_failed", err, nil)
		return "", err
	}
	if strings.TrimSpace(selection) == "" {
		return "", nil
	}
	a.logger.Info("shell", "archive.select_vault", map[string]interface{}{"path": selection})
	return selection, nil
}

func (a *App) FocusCapture() {
	a.logger.Info("shell", "window.focus_capture", nil)
	a.ShowWindow()
	if a.ctx != nil {
		runtime.EventsEmit(a.ctx, "focus-capture")
	}
}

func (a *App) ShowWindow() {
	if a.ctx == nil {
		return
	}
	a.logger.Info("shell", "window.show", nil)
	if runtime.WindowIsMinimised(a.ctx) {
		runtime.WindowUnminimise(a.ctx)
	}
	runtime.WindowShow(a.ctx)
}

func (a *App) Quit() {
	a.logger.Info("shell", "app.quit_requested", nil)
	if a.ctx != nil {
		runtime.Quit(a.ctx)
	}
}

func (a *App) positionPetWindow(ctx context.Context) {
	screens, err := runtime.ScreenGetAll(ctx)
	if err != nil || len(screens) == 0 {
		a.logger.Warn("shell", "pet.position_screen_unavailable", map[string]interface{}{"error": fmt.Sprint(err)})
		return
	}
	screen := screens[0]
	for _, candidate := range screens {
		if candidate.IsCurrent || candidate.IsPrimary {
			screen = candidate
			break
		}
	}
	x := screen.Size.Width - petWindowWidth - 24
	y := screen.Size.Height - petWindowHeight - 56
	if x < 0 {
		x = 0
	}
	if y < 0 {
		y = 0
	}
	runtime.WindowSetPosition(ctx, x, y)
	a.logger.Info("shell", "pet.positioned", map[string]interface{}{"x": x, "y": y})
}

func (a *App) ShowPet() error {
	if a.shellSurface == "pet-companion" {
		return nil
	}
	a.petMu.Lock()
	defer a.petMu.Unlock()

	if a.petProcess != nil && a.petProcess.Process != nil {
		return nil
	}

	cmd, err := a.newPetCompanionCommand()
	if err != nil {
		a.logger.Error("shell", "pet.command_failed", err, nil)
		return err
	}
	if err := cmd.Start(); err != nil {
		a.logger.Error("shell", "pet.start_failed", err, nil)
		return err
	}

	a.petProcess = cmd
	a.logger.Info("shell", "pet.started", map[string]interface{}{"pet_pid": cmd.Process.Pid})
	go func() {
		err := cmd.Wait()
		a.petMu.Lock()
		if a.petProcess == cmd {
			a.petProcess = nil
		}
		a.petMu.Unlock()
		if err != nil {
			a.logger.Warn("shell", "pet.exited_with_error", map[string]interface{}{"error": err.Error()})
		} else {
			a.logger.Info("shell", "pet.exited", nil)
		}
	}()
	return nil
}

func (a *App) HidePet() {
	a.petMu.Lock()
	cmd := a.petProcess
	a.petProcess = nil
	a.petMu.Unlock()
	if cmd == nil {
		return
	}
	a.logger.Info("shell", "pet.hide", map[string]interface{}{"pet_pid": cmd.Process.Pid})
	terminateCoreProcess(cmd)
}

func (a *App) newPetCompanionCommand() (*exec.Cmd, error) {
	executable, err := os.Executable()
	if err != nil {
		return nil, err
	}
	cmd := exec.Command(executable, "--pet-companion")
	cmd.Env = append(os.Environ(),
		"SPA_SHELL_SURFACE=pet-companion",
		"SPA_API_PORT="+strconv.Itoa(a.apiPort),
		"POA_API_PORT="+strconv.Itoa(a.apiPort),
		"SPA_RUN_ID="+a.runID,
		"SPA_LOG_DIR="+diagnosticLogDir(),
	)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	configureCoreCommand(cmd)
	return cmd, nil
}

func (a *App) startCoreService() error {
	if awaitPortOpen(a.apiPort, 250*time.Millisecond) {
		a.logger.Info("shell", "core.already_ready", map[string]interface{}{"api_port": a.apiPort})
		return nil
	}
	a.coreMu.Lock()
	defer a.coreMu.Unlock()

	if awaitPortOpen(a.apiPort, 250*time.Millisecond) {
		a.logger.Info("shell", "core.already_ready", map[string]interface{}{"api_port": a.apiPort})
		return nil
	}

	if a.profile.CoreMode == coreModeBundledCore {
		return errors.New("release-dmg profile requires a bundled core runtime; current build only supports repo-npm core")
	}

	if a.profile.RequiresRepoRoot && a.repoRoot == "" {
		return errors.New("SPA repo root not found; set SPA_ROOT to the repository path")
	}

	if a.coreProcess != nil {
		a.logger.Warn("shell", "core.replace_existing_process", map[string]interface{}{"core_pid": a.coreProcess.Process.Pid})
		terminateCoreProcess(a.coreProcess)
		a.coreProcess = nil
	}

	startedAt := time.Now()
	cmd, npmCandidates, err := newCoreCommand(a.profile, a.apiPort)
	if err != nil {
		a.logger.Error("shell", "core.command_resolve_failed", err, map[string]interface{}{
			"api_port":       a.apiPort,
			"repo_root":      a.repoRoot,
			"npm_candidates": npmCandidates,
		})
		return err
	}
	cmd.Dir = a.repoRoot
	cmd.Env = append(os.Environ(),
		"PATH="+coreProcessPath(cmd.Path),
		"SPA_RUNTIME_PROFILE="+a.profile.Name,
		"SPA_REPO_ROOT="+a.profile.RepoRoot,
		"SPA_RESOURCE_DIR="+a.profile.ResourceDir,
		"SPA_DATA_DIR="+a.profile.UserDataDir,
		"SPA_API_PORT="+strconv.Itoa(a.apiPort),
		"POA_API_PORT="+strconv.Itoa(a.apiPort),
		"SPA_RUN_ID="+a.runID,
		"SPA_LOG_DIR="+diagnosticLogDir(),
	)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	configureCoreCommand(cmd)

	if err := cmd.Start(); err != nil {
		a.logger.Error("shell", "core.spawn_failed", err, map[string]interface{}{
			"api_port":  a.apiPort,
			"repo_root": a.repoRoot,
			"npm_path":  cmd.Path,
		})
		return err
	}
	a.coreProcess = cmd
	a.logger.Info("shell", "core.spawned", map[string]interface{}{
		"api_port":  a.apiPort,
		"core_pid":  cmd.Process.Pid,
		"repo_root": a.repoRoot,
		"npm_path":  cmd.Path,
	})

	go func() {
		err := cmd.Wait()
		if err != nil {
			fmt.Printf("[wails-shell] SPA core exited: %v\n", err)
			a.logger.Error("shell", "core.exit", err, map[string]interface{}{"core_pid": cmd.Process.Pid})
		} else {
			a.logger.Info("shell", "core.exit", map[string]interface{}{"core_pid": cmd.Process.Pid})
		}
		a.coreMu.Lock()
		if a.coreProcess == cmd {
			a.coreProcess = nil
		}
		a.coreMu.Unlock()
	}()

	if !awaitPortOpen(a.apiPort, 10*time.Second) {
		err := fmt.Errorf("SPA core did not become ready on port %d", a.apiPort)
		a.logger.Error("shell", "core.ready_timeout", err, map[string]interface{}{
			"api_port":    a.apiPort,
			"core_pid":    cmd.Process.Pid,
			"duration_ms": time.Since(startedAt).Milliseconds(),
		})
		return err
	}
	a.logger.Info("shell", "core.ready", map[string]interface{}{
		"api_port":    a.apiPort,
		"core_pid":    cmd.Process.Pid,
		"duration_ms": time.Since(startedAt).Milliseconds(),
	})
	return nil
}

func newCoreCommand(profile RuntimeProfile, apiPort int) (*exec.Cmd, []string, error) {
	if profile.CoreMode == coreModeBundledCore {
		return nil, nil, errors.New("bundled core command is not configured")
	}
	npmPath, candidates := resolveNPMExecutable()
	if npmPath == "" {
		return nil, candidates, fmt.Errorf("npm executable not found; checked %s", strings.Join(candidates, ", "))
	}
	return exec.Command(npmPath, "run", "core", "--", "--port", strconv.Itoa(apiPort)), candidates, nil
}

func resolveNPMExecutable() (string, []string) {
	candidates := npmExecutableCandidates()
	for _, candidate := range candidates {
		if candidate == "" {
			continue
		}
		candidate = expandHome(candidate)
		if filepath.IsAbs(candidate) {
			if isExecutableFile(candidate) {
				return candidate, candidates
			}
			continue
		}
		if resolved, err := exec.LookPath(candidate); err == nil && isExecutableFile(resolved) {
			return resolved, candidates
		}
	}
	return "", candidates
}

func npmExecutableCandidates() []string {
	candidates := []string{}
	if value := strings.TrimSpace(os.Getenv("SPA_NPM_PATH")); value != "" {
		candidates = append(candidates, value)
	}
	if resolved, err := exec.LookPath("npm"); err == nil && resolved != "" {
		candidates = append(candidates, resolved)
	}
	candidates = append(candidates,
		"/opt/homebrew/bin/npm",
		"/usr/local/bin/npm",
		"/opt/homebrew/opt/node/bin/npm",
		"/usr/local/opt/node/bin/npm",
		"~/.volta/bin/npm",
		"~/.asdf/shims/npm",
	)
	if home, err := os.UserHomeDir(); err == nil {
		matches, _ := filepath.Glob(filepath.Join(home, ".nvm", "versions", "node", "*", "bin", "npm"))
		candidates = append(candidates, matches...)
	}
	return uniqueStrings(candidates)
}

func coreProcessPath(executablePath string) string {
	parts := []string{}
	if executablePath != "" {
		parts = append(parts, filepath.Dir(executablePath))
	}
	if current := strings.TrimSpace(os.Getenv("PATH")); current != "" {
		parts = append(parts, strings.Split(current, string(os.PathListSeparator))...)
	}
	parts = append(parts, strings.Split(finderSafePath, ":")...)
	return strings.Join(uniqueStrings(parts), string(os.PathListSeparator))
}

func isExecutableFile(path string) bool {
	stat, err := os.Stat(path)
	if err != nil || stat.IsDir() {
		return false
	}
	return stat.Mode()&0o111 != 0
}

func uniqueStrings(values []string) []string {
	seen := map[string]bool{}
	result := []string{}
	for _, value := range values {
		value = strings.TrimSpace(value)
		if value == "" || seen[value] {
			continue
		}
		seen[value] = true
		result = append(result, value)
	}
	return result
}

func (a *App) monitorCoreService() {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			if awaitPortOpen(a.apiPort, 250*time.Millisecond) {
				continue
			}
			a.logger.Warn("shell", "core.port_missing", map[string]interface{}{"api_port": a.apiPort})
			if err := a.startCoreService(); err != nil {
				fmt.Printf("[wails-shell] failed to recover SPA core: %v\n", err)
				a.logger.Error("shell", "core.recover_failed", err, map[string]interface{}{"api_port": a.apiPort})
			}
		case <-a.monitorStop:
			return
		}
	}
}

func apiPortFromEnv() int {
	for _, key := range []string{"SPA_API_PORT", "POA_API_PORT"} {
		if value := strings.TrimSpace(os.Getenv(key)); value != "" {
			port, err := strconv.Atoi(value)
			if err == nil && port > 0 {
				return port
			}
		}
	}
	return defaultAPIPort
}

func shellSurfaceFromEnv() string {
	if os.Getenv("SPA_SHELL_SURFACE") == "pet-companion" {
		return "pet-companion"
	}
	for _, arg := range os.Args[1:] {
		if arg == "--pet-companion" {
			return "pet-companion"
		}
	}
	return "main"
}

func smokeAutoQuitDelay() time.Duration {
	value := strings.TrimSpace(os.Getenv("SPA_WAILS_SMOKE_AUTO_QUIT_MS"))
	if value == "" {
		return 0
	}
	ms, err := strconv.Atoi(value)
	if err != nil || ms <= 0 {
		return 0
	}
	return time.Duration(ms) * time.Millisecond
}

func awaitPortOpen(port int, timeout time.Duration) bool {
	deadline := time.Now().Add(timeout)
	for {
		conn, err := net.DialTimeout("tcp", fmt.Sprintf("127.0.0.1:%d", port), 250*time.Millisecond)
		if err == nil {
			_ = conn.Close()
			return true
		}
		if time.Now().After(deadline) {
			return false
		}
		time.Sleep(250 * time.Millisecond)
	}
}

func findRepoRoot() string {
	if root := strings.TrimSpace(os.Getenv("SPA_ROOT")); root != "" && isRepoRoot(root) {
		return root
	}
	if root := decodedBuildRepoRoot(); root != "" && isRepoRoot(root) {
		return root
	}

	var starts []string
	if wd, err := os.Getwd(); err == nil {
		starts = append(starts, wd)
	}
	if executable, err := os.Executable(); err == nil {
		starts = append(starts, filepath.Dir(executable))
	}

	for _, start := range starts {
		if root := walkUpForRepoRoot(start); root != "" {
			return root
		}
	}
	return ""
}

func walkUpForRepoRoot(start string) string {
	dir, err := filepath.Abs(start)
	if err != nil {
		return ""
	}
	for {
		if isRepoRoot(dir) {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return ""
		}
		dir = parent
	}
}

func isRepoRoot(dir string) bool {
	packageJSON := filepath.Join(dir, "package.json")
	coreServer := filepath.Join(dir, "src", "core", "server.ts")
	if _, err := os.Stat(packageJSON); err != nil {
		return false
	}
	if _, err := os.Stat(coreServer); err != nil {
		return false
	}
	return true
}

func readClipboardDocumentCandidate(value string) *ClipboardCaptureCandidate {
	fileReference := normalizeClipboardFileReference(value)
	if fileReference == "" {
		return nil
	}
	filename := filepath.Base(fileReference)
	return &ClipboardCaptureCandidate{
		Kind:      "document",
		Signature: hashClipboardValue("document:" + fileReference),
		Text:      fmt.Sprintf("Local document reference\nName: %s\nPath: %s", filename, fileReference),
		Filename:  filename,
		Path:      fileReference,
		Preview:   firstNonEmpty(filename, fileReference),
	}
}

func normalizeClipboardFileReference(value string) string {
	for _, line := range strings.Split(value, "\n") {
		candidate := strings.TrimSpace(strings.TrimSuffix(line, "\r"))
		if candidate == "" || strings.HasPrefix(candidate, "#") {
			continue
		}
		if strings.HasPrefix(candidate, "file://") {
			parsed, err := url.Parse(candidate)
			if err != nil {
				return ""
			}
			path, err := url.PathUnescape(parsed.Path)
			if err != nil {
				return ""
			}
			if isLikelyDocumentPath(path) {
				return path
			}
			return ""
		}
		if filepath.IsAbs(candidate) && isLikelyDocumentPath(candidate) {
			return candidate
		}
	}
	return ""
}

func isLikelyDocumentPath(value string) bool {
	matches, _ := regexp.MatchString(`(?i)\.(pdf|docx?|pptx?|xlsx?|csv|tsv|txt|md|rtf|pages|numbers|key|json|html?|png|jpe?g|webp)$`, value)
	return matches
}

func isLikelyURL(value string) bool {
	parsed, err := url.Parse(value)
	if err != nil {
		return false
	}
	return parsed.Scheme == "http" || parsed.Scheme == "https" || parsed.Scheme == "file"
}

func hashClipboardValue(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])[:24]
}

func truncate(value string, maxLength int) string {
	if len(value) <= maxLength {
		return value
	}
	if maxLength <= 3 {
		return value[:maxLength]
	}
	return value[:maxLength-3] + "..."
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if value != "" {
			return value
		}
	}
	return ""
}
