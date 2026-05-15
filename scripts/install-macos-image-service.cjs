#!/usr/bin/env node
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const repoDir = path.resolve(__dirname, "..");
const servicesDir = path.join(os.homedir(), "Library", "Services");
const workflows = [
  {
    name: "Send Image URL to SPA",
    inputType: "com.apple.Automator.text.url",
    acceptsTypes: ["com.apple.cocoa.string"],
    nsSendTypes: ["public.url", "public.utf8-plain-text"]
  },
  {
    name: "Send Image File to SPA",
    inputType: "com.apple.Automator.fileSystemObject.image",
    acceptsTypes: ["com.apple.cocoa.path"],
    nsSendFileTypes: ["public.image"]
  }
];

for (const workflow of workflows) {
  const workflowDir = path.join(servicesDir, `${workflow.name}.workflow`);
  const contentsDir = path.join(workflowDir, "Contents");
  const resourcesDir = path.join(contentsDir, "Resources");
  fs.mkdirSync(resourcesDir, { recursive: true });
  fs.writeFileSync(path.join(contentsDir, "Info.plist"), buildInfoPlist(workflow));
  fs.writeFileSync(path.join(resourcesDir, "document.wflow"), buildWorkflowDocument(workflow));
  fs.writeFileSync(path.join(contentsDir, "version.plist"), buildVersionPlist());
  console.log(`Installed ${workflow.name}: ${workflowDir}`);
}

console.log("If the Services menu does not refresh immediately, reopen the browser or log out and back in.");

function buildWorkflowDocument(workflow) {
  const command = buildCommandString();
  const actionUuid = randomUUID().toUpperCase();
  const inputUuid = randomUUID().toUpperCase();
  const outputUuid = randomUUID().toUpperCase();

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>actions</key>
  <array>
    <dict>
      <key>action</key>
      <dict>
        <key>ActionBundlePath</key>
        <string>/System/Library/Automator/Run Shell Script.action</string>
        <key>ActionName</key>
        <string>Run Shell Script</string>
        <key>ActionParameters</key>
        <dict>
          <key>CheckedForUserDefaultShell</key>
          <integer>1</integer>
          <key>COMMAND_STRING</key>
          <string>${escapeXml(command)}</string>
          <key>inputMethod</key>
          <integer>0</integer>
          <key>shell</key>
          <string>/bin/zsh</string>
          <key>source</key>
          <string></string>
        </dict>
        <key>AMAccepts</key>
        <dict>
          <key>Container</key>
          <string>List</string>
          <key>Optional</key>
          <true/>
          <key>Types</key>
          <array>
${workflow.acceptsTypes.map((type) => `            <string>${escapeXml(type)}</string>`).join("\n")}
          </array>
        </dict>
        <key>AMActionVersion</key>
        <string>2.0.3</string>
        <key>AMApplication</key>
        <array>
          <string>Automator</string>
        </array>
        <key>AMParameterProperties</key>
        <dict>
          <key>CheckedForUserDefaultShell</key>
          <dict/>
          <key>COMMAND_STRING</key>
          <dict/>
          <key>inputMethod</key>
          <dict/>
          <key>shell</key>
          <dict/>
          <key>source</key>
          <dict/>
        </dict>
        <key>AMProvides</key>
        <dict>
          <key>Container</key>
          <string>List</string>
          <key>Types</key>
          <array>
            <string>com.apple.cocoa.string</string>
          </array>
        </dict>
        <key>BundleIdentifier</key>
        <string>com.apple.RunShellScript</string>
        <key>CanShowSelectedItemsWhenRun</key>
        <false/>
        <key>CanShowWhenRun</key>
        <true/>
        <key>Category</key>
        <array>
          <string>AMCategoryUtilities</string>
        </array>
        <key>CFBundleVersion</key>
        <string>2.0.3</string>
        <key>Class Name</key>
        <string>RunShellScriptAction</string>
        <key>InputUUID</key>
        <string>${inputUuid}</string>
        <key>Keywords</key>
        <array>
          <string>Shell</string>
          <string>Script</string>
          <string>SPA</string>
          <string>Image</string>
        </array>
        <key>OutputUUID</key>
        <string>${outputUuid}</string>
        <key>UUID</key>
        <string>${actionUuid}</string>
      </dict>
    </dict>
  </array>
  <key>AMApplicationBuild</key>
  <string>521</string>
  <key>AMApplicationVersion</key>
  <string>2.10</string>
  <key>AMDocumentVersion</key>
  <string>2</string>
  <key>connectors</key>
  <dict/>
  <key>state</key>
  <dict/>
  <key>workflowMetaData</key>
  <dict>
    <key>serviceApplicationBundleID</key>
    <string></string>
    <key>serviceApplicationPath</key>
    <string></string>
    <key>serviceInputTypeIdentifier</key>
    <string>${escapeXml(workflow.inputType)}</string>
    <key>serviceOutputTypeIdentifier</key>
    <string>com.apple.Automator.nothing</string>
    <key>serviceProcessesInput</key>
    <integer>1</integer>
    <key>workflowTypeIdentifier</key>
    <string>com.apple.Automator.servicesMenu</string>
  </dict>
</dict>
</plist>
`;
}

function buildInfoPlist(workflow) {
  const sendTypes = workflow.nsSendTypes
    ? `      <key>NSSendTypes</key>
      <array>
${workflow.nsSendTypes.map((type) => `        <string>${escapeXml(type)}</string>`).join("\n")}
      </array>`
    : "";
  const sendFileTypes = workflow.nsSendFileTypes
    ? `      <key>NSSendFileTypes</key>
      <array>
${workflow.nsSendFileTypes.map((type) => `        <string>${escapeXml(type)}</string>`).join("\n")}
      </array>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en_US</string>
  <key>CFBundleIdentifier</key>
  <string>com.s.personal-assistance.${workflow.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}</string>
  <key>CFBundleName</key>
  <string>${escapeXml(workflow.name)}</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>NSServices</key>
  <array>
    <dict>
      <key>NSMenuItem</key>
      <dict>
        <key>default</key>
        <string>${escapeXml(workflow.name)}</string>
      </dict>
      <key>NSMessage</key>
      <string>runWorkflowAsService</string>
${sendTypes}
${sendFileTypes}
    </dict>
  </array>
</dict>
</plist>
`;
}

function buildVersionPlist() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>BuildVersion</key>
  <string>1</string>
  <key>ProjectName</key>
  <string>SPA Image Services</string>
  <key>SourceVersion</key>
  <string>1</string>
</dict>
</plist>
`;
}

function buildCommandString() {
  const quotedRepo = shellQuote(repoDir);
  return `LOG_DIR="$HOME/Library/Application Support/SPA"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/macos-image-service.log"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"
if [ -f "$HOME/.zprofile" ]; then . "$HOME/.zprofile" >/dev/null 2>&1; fi
if [ -f "$HOME/.zshrc" ]; then . "$HOME/.zshrc" >/dev/null 2>&1; fi
cd ${quotedRepo} || exit 1
while IFS= read -r item; do
  [ -n "$item" ] || continue
  npm run -s capture:image -- --source macos-service:image "$item" >> "$LOG_FILE" 2>&1
done
osascript -e 'tell application "SPA" to activate' >> "$LOG_FILE" 2>&1 || true`;
}

function shellQuote(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
