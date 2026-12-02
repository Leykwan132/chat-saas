import { readFileSync as readSourceFile } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const extractedModule =
  /^(inbox(Ai|Human|Meta|Reactions|Lead|Escalation|Delivery|Persistence|Media|Message|Reply)|conversation(InboxLists|ReadState|Assignment|EscalationResolution)|customerRecords\/)/;

export function readModuleSource(path: string | URL, encoding: "utf8") {
  const seen = new Set<string>();
  function load(filename: string): string {
    if (seen.has(filename)) return "";
    seen.add(filename);
    const source = readSourceFile(filename, encoding);
    const related = [
      ...source.matchAll(
        /(?:import|export)\s+[\s\S]*?\sfrom\s+["'](\.\/[^"']+)["'];/g,
      ),
    ]
      .filter(
        (match) =>
          match[0].startsWith("export") ||
          extractedModule.test(match[1]!.slice(2)),
      )
      .map((match) => load(resolve(dirname(filename), `${match[1]}.ts`)));
    return [source, ...related].join("\n");
  }
  return load(typeof path === "string" ? resolve(path) : fileURLToPath(path));
}
