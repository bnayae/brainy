// Reads the dated records of the project: ideas/ (not decided yet), specs/ (what we decided to build) and log/ (what happened and why).
import { readdirSync, readFileSync } from "node:fs";

export const NAME =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])-([01]\d|2[0-3])[0-5]\d-[a-z0-9]+(-[a-z0-9]+)*\.md$/;

export function parse(text) {
  const front = text.match(/^---\n([\s\S]*?)\n---\n/);
  const fields = {};
  for (const line of front?.[1].split("\n") ?? []) {
    const at = line.indexOf(":");
    if (at > 0) fields[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return { fields, body: front ? text.slice(front[0].length) : text };
}

/** Oldest first: the file names start with the date and time. */
export function records(folder, root = ".") {
  return readdirSync(`${root}/${folder}`)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .sort()
    .map((file) => ({
      path: `${folder}/${file}`,
      file,
      ...parse(readFileSync(`${root}/${folder}/${file}`, "utf8")),
    }));
}

export const title = (record) => record.body.match(/^# (.+)$/m)?.[1] ?? record.file;
