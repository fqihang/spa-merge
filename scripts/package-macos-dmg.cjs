const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const repoRoot = path.join(__dirname, "..");
const packageJson = require(path.join(repoRoot, "package.json"));

const productName = process.env.SPA_PRODUCT_NAME || packageJson.productName || "SPA";
const version = process.env.SPA_DMG_VERSION || packageJson.version || "0.0.0";
const arch = process.env.SPA_DMG_ARCH || (process.arch === "arm64" ? "arm64" : process.arch);
const sourceAppPath = path.resolve(process.env.SPA_APP_PATH || path.join(repoRoot, "wails", "build", "bin", "spa-wails.app"));
const outputDir = path.resolve(process.env.SPA_DMG_OUTPUT_DIR || path.join(repoRoot, ".tmp", "release"));
const stageRoot = path.resolve(process.env.SPA_DMG_STAGE_DIR || path.join(repoRoot, ".tmp", "dmg-stage"));
const stageDir = path.join(stageRoot, `${productName}-${version}`);
const stagedAppPath = path.join(stageDir, `${productName}.app`);
const dmgFilename = process.env.SPA_DMG_FILENAME || `${productName}-${version}-mac-${arch}.dmg`;
const dmgPath = path.join(outputDir, dmgFilename);
const volumeName = process.env.SPA_DMG_VOLUME_NAME || `${productName} ${version}`;
const codesignIdentity = process.env.SPA_CODESIGN_IDENTITY || "";
const runtimeProfile = process.env.SPA_WAILS_PROFILE || "dogfood-dmg";

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: options.stdio || "pipe",
    ...options
  });

  if (result.status !== 0) {
    const stderr = result.stderr?.trim();
    const stdout = result.stdout?.trim();
    throw new Error([`Command failed: ${command} ${args.join(" ")}`, stdout, stderr].filter(Boolean).join("\n"));
  }

  return result;
}

function assertMacos() {
  if (process.platform !== "darwin") {
    throw new Error("DMG packaging requires macOS and hdiutil.");
  }
}

function assertRuntimeProfile() {
  if (runtimeProfile === "release-dmg") {
    throw new Error(
      "release-dmg packaging requires a bundled core runtime. Use dogfood-dmg for local iteration until bundled-core packaging is implemented."
    );
  }
}

function assertSourceApp() {
  if (!fs.existsSync(sourceAppPath)) {
    throw new Error(`Wails app not found: ${sourceAppPath}. Run npm run wails:build first.`);
  }

  const stat = fs.statSync(sourceAppPath);
  if (!stat.isDirectory() || !sourceAppPath.endsWith(".app")) {
    throw new Error(`SPA_APP_PATH must point to a .app bundle: ${sourceAppPath}`);
  }
}

function prepareStage() {
  fs.rmSync(stageRoot, { recursive: true, force: true });
  fs.rmSync(dmgPath, { force: true });
  fs.mkdirSync(stageDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  fs.cpSync(sourceAppPath, stagedAppPath, {
    recursive: true,
    dereference: false,
    preserveTimestamps: true
  });

  fs.symlinkSync("/Applications", path.join(stageDir, "Applications"));
  fs.writeFileSync(
    path.join(stageDir, "README.txt"),
    [
      `${productName} ${version}`,
      "",
      `Built from: ${path.relative(repoRoot, sourceAppPath)}`,
      `Runtime profile: ${runtimeProfile}`,
      `Packaged at: ${new Date().toISOString()}`,
      "",
      "Install: drag SPA.app into Applications.",
      "Note: dogfood-dmg builds are for local iteration and may depend on the developer machine repo/runtime. Public release builds must use a standalone bundled-core profile and notarization."
    ].join(os.EOL)
  );
}

function createDmg() {
  run("hdiutil", ["create", "-volname", volumeName, "-srcfolder", stageDir, "-ov", "-format", "UDZO", dmgPath], {
    stdio: "inherit"
  });
}

function signDmgIfRequested() {
  if (!codesignIdentity.trim()) return;
  run("codesign", ["--force", "--timestamp", "--sign", codesignIdentity, dmgPath], {
    stdio: "inherit"
  });
}

function verifyDmg() {
  run("hdiutil", ["verify", dmgPath], {
    stdio: "inherit"
  });
  const info = run("hdiutil", ["imageinfo", dmgPath], { stdio: "pipe" });
  const sizeBytes = fs.statSync(dmgPath).size;
  console.log("");
  console.log(`DMG ready: ${dmgPath}`);
  console.log(`Size: ${(sizeBytes / 1024 / 1024).toFixed(1)} MB`);
  if (info.stdout) {
    const formatLine = info.stdout
      .split(/\r?\n/)
      .find((line) => line.includes("Format:") || line.includes("Format Description:"));
    if (formatLine) console.log(formatLine.trim());
  }
}

try {
  assertMacos();
  assertRuntimeProfile();
  assertSourceApp();
  prepareStage();
  createDmg();
  signDmgIfRequested();
  verifyDmg();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
