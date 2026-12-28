// Makes a dated record from its template: npm run new <idea|spec|log> <name>
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [kind, slug] = process.argv.slice(2);
const folder = { idea: "ideas", spec: "specs", log: "log" }[kind];
if (!folder || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug ?? "")) {
  console.error("Usage: npm run new <idea|spec|log> <short-english-name-with-dashes>");
  process.exit(1);
}
const now = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jerusalem" }).slice(0, 16);
const path = `${folder}/${now.replace(" ", "-").replace(":", "")}-${slug}.md`;
if (existsSync(path)) throw new Error(`${path} already exists`);
const template = readFileSync(`${folder}/README.md`, "utf8").match(/```markdown\n([\s\S]*?)```/)[1];
writeFileSync(path, template.replaceAll("YYYY-MM-DD HH:MM", now));
console.log(path);
