const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..");
const sourceDir = path.join(repoRoot, "dist", "renderer");
const targetDir = path.join(repoRoot, "wails", "frontend", "dist");
const sourceIndex = path.join(sourceDir, "index.html");

if (!fs.existsSync(sourceIndex)) {
  throw new Error("Missing dist/renderer/index.html. Run `npm run build` before preparing Wails assets.");
}

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });
fs.cpSync(sourceDir, targetDir, { recursive: true });
fs.writeFileSync(path.join(targetDir, ".gitkeep"), "");

console.log(`Prepared Wails assets from ${sourceDir} -> ${targetDir}`);
