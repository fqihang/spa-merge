import { MemoryStore } from "../core/db";
import { parseArgs, option, optionList } from "./args";
import type { EntryStatus, EntryType } from "../shared/types";

const args = parseArgs(process.argv.slice(2));
const content = args.positionals.join(" ").trim();

if (!content) {
  console.error('Usage: npm run capture -- --project "Project A" --type progress "content to remember"');
  process.exit(1);
}

const store = new MemoryStore();

try {
  const entry = store.capture({
    content,
    source: option(args, "source") ?? "cli",
    project: option(args, "project"),
    topics: optionList(args, "topic"),
    type: option(args, "type") as EntryType | undefined,
    status: option(args, "status") as EntryStatus | undefined
  });

  console.log(JSON.stringify(entry, null, 2));
} finally {
  store.close();
}
