package main

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

const (
	runtimeProfileLocalDev   = "local-dev"
	runtimeProfileDogfoodDMG = "dogfood-dmg"
	runtimeProfileReleaseDMG = "release-dmg"

	coreModeRepoNPM     = "repo-npm"
	coreModeBundledCore = "bundled-core"
)

var buildProfile = runtimeProfileLocalDev
var buildRepoRootB64 = ""
var buildProductVersion = "dev"

type RuntimeProfile struct {
	Name             string
	CoreMode         string
	RepoRoot         string
	ResourceDir      string
	UserDataDir      string
	LogDir           string
	BuildVersion     string
	Packaged         bool
	RequiresRepoRoot bool
}

func resolveRuntimeProfile() RuntimeProfile {
	name := normalizeRuntimeProfile(firstNonEmpty(os.Getenv("SPA_RUNTIME_PROFILE"), buildProfile))
	repoRoot := findRepoRoot()
	coreMode := coreModeRepoNPM
	requiresRepoRoot := true
	if name == runtimeProfileReleaseDMG {
		coreMode = coreModeBundledCore
		requiresRepoRoot = false
	}

	return RuntimeProfile{
		Name:             name,
		CoreMode:         coreMode,
		RepoRoot:         repoRoot,
		ResourceDir:      resolveResourceDir(repoRoot),
		UserDataDir:      resolveUserDataDir(),
		LogDir:           diagnosticLogDir(),
		BuildVersion:     firstNonEmpty(buildProductVersion, "dev"),
		Packaged:         isPackagedApp(),
		RequiresRepoRoot: requiresRepoRoot,
	}
}

func normalizeRuntimeProfile(value string) string {
	switch strings.TrimSpace(value) {
	case runtimeProfileLocalDev, runtimeProfileDogfoodDMG, runtimeProfileReleaseDMG:
		return strings.TrimSpace(value)
	default:
		return runtimeProfileLocalDev
	}
}

func runtimeProfileFields(profile RuntimeProfile) map[string]interface{} {
	return map[string]interface{}{
		"runtime_profile":    profile.Name,
		"core_mode":          profile.CoreMode,
		"repo_root":          profile.RepoRoot,
		"resource_dir":       profile.ResourceDir,
		"user_data_dir":      profile.UserDataDir,
		"log_dir":            profile.LogDir,
		"build_version":      profile.BuildVersion,
		"packaged":           profile.Packaged,
		"requires_repo_root": profile.RequiresRepoRoot,
	}
}

func resolveResourceDir(repoRoot string) string {
	if value := strings.TrimSpace(os.Getenv("SPA_RESOURCE_DIR")); value != "" {
		return expandHome(value)
	}
	if executable, err := os.Executable(); err == nil {
		dir := filepath.Dir(executable)
		if strings.HasSuffix(dir, filepath.Join("Contents", "MacOS")) {
			return filepath.Clean(filepath.Join(dir, "..", "Resources"))
		}
	}
	return repoRoot
}

func resolveUserDataDir() string {
	if value := strings.TrimSpace(os.Getenv("SPA_DATA_DIR")); value != "" {
		return expandHome(value)
	}
	if runtime.GOOS == "darwin" {
		if home, err := os.UserHomeDir(); err == nil {
			return filepath.Join(home, "Library", "Application Support", "SPA")
		}
	}
	if dir, err := os.UserConfigDir(); err == nil {
		return filepath.Join(dir, "SPA")
	}
	return filepath.Join(os.TempDir(), "SPA")
}

func decodedBuildRepoRoot() string {
	if strings.TrimSpace(buildRepoRootB64) == "" {
		return ""
	}
	decoded, err := base64.StdEncoding.DecodeString(buildRepoRootB64)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(decoded))
}

func isPackagedApp() bool {
	executable, err := os.Executable()
	if err != nil {
		return false
	}
	return strings.Contains(executable, ".app/Contents/MacOS/")
}
