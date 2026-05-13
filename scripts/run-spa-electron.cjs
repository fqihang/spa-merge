const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const productName = "SPA";
const bundleIdentifier = "com.s.personal-assistance.spa.dev";
const appRoot = path.join(__dirname, "..");
const electronExecutable = require("electron");
const sourceApp = electronExecutable.slice(0, electronExecutable.indexOf(".app/") + 4);
const wrappedApp = path.join(appRoot, ".tmp", `${productName}.app`);
const wrappedExecutable = path.join(wrappedApp, "Contents", "MacOS", "Electron");
const plistPath = path.join(wrappedApp, "Contents", "Info.plist");
const markerPath = path.join(wrappedApp, "Contents", ".spa-wrapper-version");
const wrapperVersion = `v2-${require("electron/package.json").version}`;
const sourceIconPath = path.join(appRoot, "src", "assets", "spa-doctor-icon.icns");
const wrappedIconPath = path.join(wrappedApp, "Contents", "Resources", "SPA.icns");

if (!sourceApp.endsWith(".app")) {
  throw new Error(`Unable to locate Electron.app from ${electronExecutable}`);
}

prepareWrappedApp();
const child = spawn(wrappedExecutable, [appRoot], {
  cwd: appRoot,
  env: {
    ...process.env,
    SPA_DEV_WRAPPER: "1"
  },
  stdio: "inherit"
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});

function prepareWrappedApp() {
  fs.mkdirSync(path.dirname(wrappedApp), { recursive: true });

  const currentVersion = fs.existsSync(markerPath) ? fs.readFileSync(markerPath, "utf8") : "";
  if (currentVersion !== wrapperVersion) {
    fs.rmSync(wrappedApp, { recursive: true, force: true });
    const copyResult = spawnSync("/usr/bin/ditto", [sourceApp, wrappedApp], {
      stdio: "inherit"
    });

    if (copyResult.status !== 0) {
      throw new Error(`Unable to prepare ${wrappedApp}`);
    }
    fs.writeFileSync(markerPath, wrapperVersion);
  }

  setPlistValue("CFBundleName", productName);
  setPlistValue("CFBundleDisplayName", productName);
  setPlistValue("CFBundleIdentifier", bundleIdentifier);
  setPlistValue("CFBundleIconFile", "SPA.icns");
  fs.copyFileSync(sourceIconPath, wrappedIconPath);
}

function setPlistValue(key, value) {
  const setResult = spawnSync("/usr/libexec/PlistBuddy", ["-c", `Set :${key} ${value}`, plistPath], {
    stdio: "ignore"
  });

  if (setResult.status === 0) return;

  const addResult = spawnSync("/usr/libexec/PlistBuddy", ["-c", `Add :${key} string ${value}`, plistPath], {
    stdio: "inherit"
  });

  if (addResult.status !== 0) {
    throw new Error(`Unable to set ${key} in ${plistPath}`);
  }
}
