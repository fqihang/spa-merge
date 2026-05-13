import { MemoryStore } from "../core/db";
import { startOfLocalWeek, toDateInputValue } from "../core/date";
import { option, optionList, parseArgs } from "./args";

const args = parseArgs(process.argv.slice(2));
const store = new MemoryStore();

try {
  const draft = store.createWeeklyDraft({
    weekStart: option(args, "week") ?? toDateInputValue(startOfLocalWeek()),
    projects: optionList(args, "project"),
    topics: optionList(args, "topic")
  });

  console.log(draft.draft_markdown);
} finally {
  store.close();
}
