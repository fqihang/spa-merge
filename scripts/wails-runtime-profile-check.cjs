const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..");

const checks = [
  {
    name: "runtime profiles are declared in Wails shell",
    file: "wails/runtime_profile.go",
    patterns: ["local-dev", "dogfood-dmg", "release-dmg", "buildRepoRootB64", "SPA_DATA_DIR", "SPA_RESOURCE_DIR"]
  },
  {
    name: "Wails build injects runtime profile ldflags",
    file: "scripts/run-wails.cjs",
    patterns: ["main.buildProfile", "main.buildRepoRootB64", "main.buildProductVersion", "SPA_WAILS_PROFILE"]
  },
  {
    name: "DMG packaging uses dogfood profile by default and blocks unbundled release",
    file: "scripts/package-macos-dmg.cjs",
    patterns: ["dogfood-dmg", "release-dmg packaging requires a bundled core runtime", "Runtime profile:"]
  },
  {
    name: "core data path honors SPA_DATA_DIR macro",
    file: "src/core/db.ts",
    patterns: ["SPA_DATA_DIR", "memory.sqlite", "SPA_REPO_ROOT"]
  },
  {
    name: "profile behavior is covered by Go tests",
    file: "wails/app_test.go",
    patterns: [
      "TestReleaseProfileDoesNotRequireRepoRoot",
      "TestNewCoreCommandRejectsBundledCoreUntilRuntimeIsPackaged",
      "TestFindRepoRootUsesBuildMacro"
    ]
  },
  {
    name: "release script labels current DMG as dogfood",
    file: "package.json",
    patterns: ["SPA_WAILS_PROFILE=dogfood-dmg npm run wails:build", "SPA_WAILS_PROFILE=dogfood-dmg node scripts/package-macos-dmg.cjs"]
  }
];

const failures = [];
for (const check of checks) {
  const absolute = path.join(repoRoot, check.file);
  if (!fs.existsSync(absolute)) {
    failures.push(`${check.name}: missing ${check.file}`);
    continue;
  }
  const contents = fs.readFileSync(absolute, "utf8");
  for (const pattern of check.patterns) {
    if (!contents.includes(pattern)) {
      failures.push(`${check.name}: ${check.file} missing ${JSON.stringify(pattern)}`);
    }
  }
}

if (failures.length > 0) {
  console.error("[wails-profile-check] failed");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("[wails-profile-check] passed");
