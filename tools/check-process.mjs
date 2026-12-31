// Keeps the way of working true (AGENTS.md). Runs in `npm run check`, in CI and before the site goes live.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { checkCredits } from "./credits.mjs";
import { NAME, records } from "./records.mjs";
import { checkSides } from "./sides.mjs";

const STATUS = ["draft", "building", "done", "replaced"];
const SPEC_PARTS = ["## מה ולמה", "## הגדרת סיום", "## החלטות", "## פתוח", "## היסטוריה"];
const LOG_PARTS = ["## מה קרה", "## למה", "## מה הלאה"];
/** Changes here need a spec and a log entry. */
const CODE =
  /^(apps|games|packages|supabase|ci|tools|\.github|\.claude|\.codex)\/|^(package|vercel|biome|tsconfig)\.json$|^(AGENTS|CLAUDE)\.md$/;
const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\bsb_secret_[A-Za-z0-9_-]{10,}/, "a Supabase secret key"],
  [/\beyJ[\w-]{10,}\.eyJ[\w-]{20,}\.[\w-]{20,}/, "a signed token"],
  [/\b(ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{20,}/, "a GitHub token"],
  [/\bAIza[\w-]{30,}/, "a Google API key"],
  [/\bsk-[A-Za-z0-9_-]{20,}/, "an API key"],
];
const MAIL = /[\w.+-]+@(?!users\.noreply\.github\.com|noreply\.|anthropic\.com|example\.)[\w-]+\.[a-z]{2,}/i;

export function checkRecord(kind, { path, file, fields, body }) {
  const problems = [];
  const say = (text) => problems.push(`${path}: ${text}`);
  if (!NAME.test(file)) say("the name must be YYYY-MM-DD-HHMM-short-name.md");
  const stamp = file.slice(0, 15).replace(/-(\d\d)(\d\d)$/, " $1:$2");
  if (fields.date !== stamp) say(`"date" must be ${stamp}, like the file name`);
  for (const field of ["asked-by", "tool"]) if (!fields[field]) say(`"${field}" is missing`);
  if (!/^# .+/m.test(body)) say("a title is missing");
  for (const part of kind === "spec" ? SPEC_PARTS : LOG_PARTS)
    if (!body.includes(`${part}\n`)) say(`the part "${part}" is missing`);
  if (MAIL.test(body)) say("holds a mail address; the repository is public");
  if (kind === "spec") {
    if (!STATUS.includes(fields.status)) say(`"status" must be one of ${STATUS.join(", ")}`);
    const done = body.split("## הגדרת סיום")[1]?.split("\n## ")[0] ?? "";
    if (!/^- \[[ x]\]/m.test(done)) say("the definition of done has no lines to check");
    if (fields.status === "done" && /^- \[ \]/m.test(done)) say("is marked done with unchecked lines");
    if (fields.status === "replaced" && !fields["replaced-by"]) say(`"replaced-by" is missing`);
    if (fields["replaced-by"] && !existsSync(fields["replaced-by"]))
      say(`${fields["replaced-by"]} doesn't exist`);
  } else if (!fields.specs) say(`"specs" is missing (write "none" when no spec is touched)`);
  return problems;
}

export function checkChange(files) {
  if (!files.some((f) => CODE.test(f))) return [];
  const problems = [];
  if (!files.some((f) => /^specs\/\d.*\.md$/.test(f)))
    problems.push("Code changed, but no spec in specs/ was added or updated.");
  if (!files.some((f) => /^log\/\d.*\.md$/.test(f)))
    problems.push("Code changed, but log/ has no new entry.");
  return problems;
}

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const lines = (text) => text.split("\n").filter(Boolean);

/** Files this branch changes compared with main, or null when there is nothing to compare with. */
function changedFiles() {
  try {
    const base = git("merge-base", "origin/main", "HEAD");
    // On main itself: all that the last push brought, which may be several commits. CI says where main stood before it.
    const from = base === git("rev-parse", "HEAD") ? process.env.MAIN_BEFORE || "HEAD^" : base;
    return lines(git("diff", "--name-only", "--diff-filter=d", from));
  } catch {
    return null;
  }
}

async function main() {
  const problems = [
    ...records("specs").flatMap((r) => checkRecord("spec", r)),
    ...records("log").flatMap((r) => checkRecord("log", r)),
  ];
  // Every tool reads the same rules: Codex reads AGENTS.md by itself, Claude reads it through CLAUDE.md.
  if (readFileSync("CLAUDE.md", "utf8").split("\n")[0] !== "@AGENTS.md")
    problems.push("CLAUDE.md must begin with @AGENTS.md");
  if (statSync("AGENTS.md").size > 24_000) problems.push("AGENTS.md is over 24 KB; Codex cuts it at 32 KB");
  let tracked = [];
  try {
    tracked = lines(
      git("-c", "core.quotepath=off", "ls-files", "--cached", "--others", "--exclude-standard"),
    );
  } catch {
    // Not a git checkout.
  }
  for (const f of tracked) {
    if (/(^|\/)(AGENTS|AGENTS\.override|CLAUDE)\.md$/.test(f) && !["AGENTS.md", "CLAUDE.md"].includes(f))
      problems.push(`${f}: rules live only in the root AGENTS.md, or one of the tools would miss them`);
    if (!existsSync(f) || statSync(f).size > 1_000_000 || f === "tools/check-process.test.mjs") continue;
    const text = readFileSync(f, "utf8");
    for (const [pattern, what] of SECRETS) if (pattern.test(text)) problems.push(`${f}: holds ${what}`);
  }
  problems.push(
    ...checkSides(
      tracked.filter((f) => existsSync(f)),
      (f) => readFileSync(f, "utf8"),
    ),
  );
  const [{ credits }, { ours }] = await Promise.all(
    ["credits", "ours"].map((name) => import(`../apps/web/src/about/${name}.ts`)),
  );
  const gradle = tracked
    .filter((f) => f.endsWith(".gradle") && existsSync(f))
    .map((f) => readFileSync(f, "utf8"));
  problems.push(
    ...checkCredits(
      tracked.filter((f) => existsSync(f)),
      credits,
      ours,
      gradle.join("\n"),
    ),
  );
  const changed = changedFiles();
  if (changed) problems.push(...checkChange(changed));
  else console.log("No main branch to compare with, so the spec-and-log check on this change was skipped.");

  for (const p of problems) console.error(process.env.CI ? `::error::${p}` : `✗ ${p}`);
  if (problems.length) process.exit(1);
  console.log(
    "The way of working is kept: specs, log and rules are in order, logic and looks are apart, and nobody is missing a credit.",
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
