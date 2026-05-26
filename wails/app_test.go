package main

import (
	"encoding/base64"
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/menu/keys"
)

func TestAPIPortFromEnv(t *testing.T) {
	t.Setenv("SPA_API_PORT", "41001")
	t.Setenv("POA_API_PORT", "41002")

	if got := apiPortFromEnv(); got != 41001 {
		t.Fatalf("expected SPA_API_PORT to win, got %d", got)
	}
}

func TestAPIPortFromEnvFallsBackToPOA(t *testing.T) {
	t.Setenv("SPA_API_PORT", "")
	t.Setenv("POA_API_PORT", "41002")

	if got := apiPortFromEnv(); got != 41002 {
		t.Fatalf("expected POA_API_PORT fallback, got %d", got)
	}
}

func TestSmokeAutoQuitDelay(t *testing.T) {
	t.Setenv("SPA_WAILS_SMOKE_AUTO_QUIT_MS", "1250")

	if got := smokeAutoQuitDelay(); got.String() != "1.25s" {
		t.Fatalf("expected 1.25s, got %s", got)
	}
}

func TestSmokeAutoQuitDelayIgnoresInvalidValues(t *testing.T) {
	t.Setenv("SPA_WAILS_SMOKE_AUTO_QUIT_MS", "nope")

	if got := smokeAutoQuitDelay(); got != 0 {
		t.Fatalf("expected no auto quit delay, got %s", got)
	}
}

func TestNormalizeClipboardFileReference(t *testing.T) {
	cases := []struct {
		name  string
		input string
		want  string
	}{
		{
			name:  "file URL",
			input: "file:///Users/example/My%20Doc.pdf",
			want:  "/Users/example/My Doc.pdf",
		},
		{
			name:  "uri list comment",
			input: "# ignored\nfile:///Users/example/report.md",
			want:  "/Users/example/report.md",
		},
		{
			name:  "absolute document path",
			input: "/Users/example/report.docx",
			want:  "/Users/example/report.docx",
		},
		{
			name:  "non document path ignored",
			input: "/Users/example/folder",
			want:  "",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := normalizeClipboardFileReference(tc.input); got != tc.want {
				t.Fatalf("expected %q, got %q", tc.want, got)
			}
		})
	}
}

func TestReadClipboardDocumentCandidate(t *testing.T) {
	got := readClipboardDocumentCandidate("file:///Users/example/My%20Deck.pptx")
	if got == nil {
		t.Fatal("expected document candidate")
	}
	if got.Kind != "document" {
		t.Fatalf("expected document kind, got %q", got.Kind)
	}
	if got.Filename != "My Deck.pptx" {
		t.Fatalf("expected decoded filename, got %q", got.Filename)
	}
	if got.Signature == "" {
		t.Fatal("expected signature")
	}
}

func TestFindRepoRootHonorsSPARoot(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, filepath.Join(root, "package.json"), "{}")
	mustWriteFile(t, filepath.Join(root, "src", "core", "server.ts"), "")

	t.Setenv("SPA_ROOT", root)

	if got := findRepoRoot(); got != root {
		t.Fatalf("expected SPA_ROOT repo root %q, got %q", root, got)
	}
}

func TestResolveNPMExecutableHonorsExplicitPathWithoutShellPATH(t *testing.T) {
	npmPath := fakeExecutable(t, "npm")

	t.Setenv("SPA_NPM_PATH", npmPath)
	t.Setenv("PATH", "")

	got, candidates := resolveNPMExecutable()
	if got != npmPath {
		t.Fatalf("expected explicit npm path %q, got %q from candidates %#v", npmPath, got, candidates)
	}
}

func TestNewCoreCommandUsesResolvedNPM(t *testing.T) {
	npmPath := fakeExecutable(t, "npm")

	t.Setenv("SPA_NPM_PATH", npmPath)
	t.Setenv("PATH", "")

	cmd, _, err := newCoreCommand(RuntimeProfile{CoreMode: coreModeRepoNPM}, 41033)
	if err != nil {
		t.Fatal(err)
	}
	if cmd.Path != npmPath {
		t.Fatalf("expected command path %q, got %q", npmPath, cmd.Path)
	}
	if got := strings.Join(cmd.Args, " "); !strings.Contains(got, "run core -- --port 41033") {
		t.Fatalf("expected npm core args, got %#v", cmd.Args)
	}
}

func TestCoreProcessPathAddsExecutableDirAndFinderSafePaths(t *testing.T) {
	npmPath := filepath.Join(t.TempDir(), "bin", "npm")
	t.Setenv("PATH", "/usr/bin:/bin")

	pathValue := coreProcessPath(npmPath)
	for _, expected := range []string{filepath.Dir(npmPath), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"} {
		if !pathListContains(pathValue, expected) {
			t.Fatalf("expected PATH %q to contain %q", pathValue, expected)
		}
	}
}

func TestReleaseProfileDoesNotRequireRepoRoot(t *testing.T) {
	t.Setenv("SPA_RUNTIME_PROFILE", runtimeProfileReleaseDMG)
	t.Setenv("SPA_ROOT", "")

	profile := resolveRuntimeProfile()
	if profile.Name != runtimeProfileReleaseDMG {
		t.Fatalf("expected release profile, got %q", profile.Name)
	}
	if profile.CoreMode != coreModeBundledCore {
		t.Fatalf("expected bundled core mode, got %q", profile.CoreMode)
	}
	if profile.RequiresRepoRoot {
		t.Fatal("expected release profile not to require a repo root")
	}
}

func TestNewCoreCommandRejectsBundledCoreUntilRuntimeIsPackaged(t *testing.T) {
	_, _, err := newCoreCommand(RuntimeProfile{CoreMode: coreModeBundledCore}, 41034)
	if err == nil || !strings.Contains(err.Error(), "bundled core") {
		t.Fatalf("expected bundled core error, got %v", err)
	}
}

func TestFindRepoRootUsesBuildMacro(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, filepath.Join(root, "package.json"), "{}")
	mustWriteFile(t, filepath.Join(root, "src", "core", "server.ts"), "")

	previous := buildRepoRootB64
	buildRepoRootB64 = base64Encode(root)
	t.Cleanup(func() {
		buildRepoRootB64 = previous
	})
	t.Setenv("SPA_ROOT", "")

	if got := findRepoRoot(); got != root {
		t.Fatalf("expected build macro repo root %q, got %q", root, got)
	}
}

func TestEnsureCoreReadyReturnsApiBaseWhenPortIsOpen(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()

	port := listener.Addr().(*net.TCPAddr).Port
	app := NewApp()
	app.apiPort = port
	app.apiBase = "http://127.0.0.1:12345"

	got, err := app.EnsureCoreReady()
	if err != nil {
		t.Fatalf("expected open port to be treated as ready, got %v", err)
	}
	if got != app.apiBase {
		t.Fatalf("expected api base %q, got %q", app.apiBase, got)
	}
}

func TestTruncate(t *testing.T) {
	if got := truncate("abcdef", 4); got != "a..." {
		t.Fatalf("expected ellipsis truncation, got %q", got)
	}
	if got := truncate("abc", 4); got != "abc" {
		t.Fatalf("expected short value unchanged, got %q", got)
	}
}

func TestBuildAppMenuContract(t *testing.T) {
	app := NewApp()
	menu := buildAppMenu(app)

	if len(menu.Items) != 3 {
		t.Fatalf("expected SPA, Edit, and Window menus, got %d items", len(menu.Items))
	}

	spaMenuItem := menu.Items[0]
	if spaMenuItem.Label != "SPA" {
		t.Fatalf("expected first menu to be SPA, got %q", spaMenuItem.Label)
	}
	if spaMenuItem.SubMenu == nil {
		t.Fatal("expected SPA submenu")
	}

	items := spaMenuItem.SubMenu.Items
	if len(items) != 4 {
		t.Fatalf("expected Quick Capture, Open SPA, separator, Quit SPA, got %d items", len(items))
	}
	if items[0].Label != "Quick Capture" {
		t.Fatalf("expected first SPA menu item to be Quick Capture, got %q", items[0].Label)
	}
	if items[1].Label != "Open SPA" {
		t.Fatalf("expected second SPA menu item to be Open SPA, got %q", items[1].Label)
	}
	if !items[2].IsSeparator() {
		t.Fatal("expected third SPA menu item to be a separator")
	}
	if items[3].Label != "Quit SPA" {
		t.Fatalf("expected fourth SPA menu item to be Quit SPA, got %q", items[3].Label)
	}

	accelerator := items[0].Accelerator
	if accelerator == nil {
		t.Fatal("expected Quick Capture accelerator")
	}
	if accelerator.Key != "space" {
		t.Fatalf("expected Quick Capture key to be space, got %q", accelerator.Key)
	}
	if !hasModifier(accelerator.Modifiers, keys.CmdOrCtrlKey) || !hasModifier(accelerator.Modifiers, keys.ShiftKey) {
		t.Fatalf("expected Quick Capture modifiers to include CmdOrCtrl and Shift, got %#v", accelerator.Modifiers)
	}
}

func TestBuildAppOptionsEnablesMacZoom(t *testing.T) {
	app := NewApp()
	options := buildAppOptions(app)

	if options.DisableResize {
		t.Fatal("expected Wails window resizing to be enabled")
	}
	if options.Mac == nil {
		t.Fatal("expected Mac options so Wails enables the native zoom button")
	}
	if options.Mac.DisableZoom {
		t.Fatal("expected native Mac zoom button to be enabled")
	}
	if options.Mac.TitleBar == nil {
		t.Fatal("expected default Mac titlebar options")
	}
	if options.Mac.Preferences == nil || !options.Mac.Preferences.FullscreenEnabled.Get() {
		t.Fatal("expected Mac fullscreen preference to be enabled")
	}
}

func TestShellModeFromEnv(t *testing.T) {
	t.Setenv("SPA_SHELL_SURFACE", "pet-companion")
	if got := shellSurfaceFromEnv(); got != "pet-companion" {
		t.Fatalf("expected pet-companion shell surface, got %q", got)
	}
}

func TestNewPetCompanionCommandUsesCurrentExecutable(t *testing.T) {
	app := NewApp()
	cmd, err := app.newPetCompanionCommand()
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(strings.Join(cmd.Args, " "), "--pet-companion") {
		t.Fatalf("expected pet companion flag in args, got %#v", cmd.Args)
	}
	if !containsEnv(cmd.Env, "SPA_SHELL_SURFACE=pet-companion") {
		t.Fatalf("expected pet companion env, got %#v", cmd.Env)
	}
}

func containsEnv(values []string, target string) bool {
	for _, value := range values {
		if value == target {
			return true
		}
	}
	return false
}

func hasModifier(modifiers []keys.Modifier, target keys.Modifier) bool {
	for _, modifier := range modifiers {
		if modifier == target {
			return true
		}
	}
	return false
}

func mustWriteFile(t *testing.T, path string, contents string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(contents), 0o644); err != nil {
		t.Fatal(err)
	}
}

func fakeExecutable(t *testing.T, name string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "bin", name)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("#!/bin/sh\nexit 0\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	return path
}

func base64Encode(value string) string {
	return base64.StdEncoding.EncodeToString([]byte(value))
}

func pathListContains(pathValue string, expected string) bool {
	for _, part := range strings.Split(pathValue, string(os.PathListSeparator)) {
		if part == expected {
			return true
		}
	}
	return false
}
