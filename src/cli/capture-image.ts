import { captureImageLead } from "../core/lead-assets";
import { MemoryStore } from "../core/db";
import { option, optionList, parseArgs } from "./args";

const args = parseArgs(process.argv.slice(2));

async function main() {
  const targets = args.positionals.length > 0 ? args.positionals : await readTargetsFromStdin();

  if (targets.length === 0) {
    console.error('Usage: npm run capture:image -- [--caption "..."] [--project "Project"] <image-url-or-file-path>');
    process.exit(1);
  }

  const store = new MemoryStore();
  try {
    const leads = [];
    for (const target of targets) {
      const lead = await captureImageLead(store, {
        ...inputForTarget(target),
        source: option(args, "source") ?? "macos-service:image",
        caption: option(args, "caption"),
        project: option(args, "project"),
        topics: optionList(args, "topic"),
        filename: option(args, "filename")
      });
      leads.push(lead);
    }

    console.log(JSON.stringify(leads.length === 1 ? leads[0] : leads, null, 2));
  } finally {
    store.close();
  }
}

function inputForTarget(target: string): { image_url?: string; file_path?: string } {
  const trimmed = target.trim();
  if (/^(https?:|data:image\/|file:)/i.test(trimmed)) {
    return { image_url: trimmed };
  }
  return { file_path: trimmed };
}

async function readTargetsFromStdin(): Promise<string[]> {
  if (process.stdin.isTTY) return [];

  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks)
    .toString("utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
