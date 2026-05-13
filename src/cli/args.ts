export interface ParsedArgs {
  options: Record<string, string[]>;
  positionals: string[];
}

export function parseArgs(argv: string[]): ParsedArgs {
  const options: Record<string, string[]> = {};
  const positionals: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      positionals.push(token);
      continue;
    }

    const key = token.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      options[key] = [...(options[key] ?? []), "true"];
      continue;
    }

    options[key] = [...(options[key] ?? []), next];
    index += 1;
  }

  return { options, positionals };
}

export function option(args: ParsedArgs, key: string): string | undefined {
  return args.options[key]?.at(-1);
}

export function optionList(args: ParsedArgs, key: string): string[] {
  return (args.options[key] ?? [])
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);
}
