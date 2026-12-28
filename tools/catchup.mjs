// Prints where the project stands. Runs by itself when a Claude Code or Codex session starts, and by hand: npm run catchup
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { records, title } from "./records.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const ideas = records("ideas", root);
const specs = records("specs", root);
const log = records("log", root);
const line = (r) => `- ${r.path} [${r.fields.status}] ${title(r)}`;

console.log("brainy: where the work stands. The rules are in AGENTS.md and are binding.\n");
console.log("Open specs, oldest first:");
console.log(
  specs
    .filter((s) => ["draft", "building"].includes(s.fields.status))
    .map(line)
    .join("\n") || "- none",
);
console.log("\nLast finished specs:");
console.log(
  specs
    .filter((s) => s.fields.status === "done")
    .slice(-5)
    .map(line)
    .join("\n") || "- none",
);
console.log("\nIdeas, not approved for building:");
console.log(ideas.map((i) => `- ${i.path} ${title(i)}`).join("\n") || "- none");
console.log("\nLast log entries, newest first (read the ones that touch your task):\n");
for (const entry of log.slice(-3).reverse()) console.log(`## ${entry.path}\n${entry.body.trim()}\n`);
