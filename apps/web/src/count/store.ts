import type { End, Visit } from "./visit";

const KEY = "brainy.visits";
/** Eight weeks, and never more than this many letters. What is older goes by itself. */
const DAYS = 56;
const MOST = 20_000;
const ends: readonly End[] = ["over", "hard", "peek", "easy", "some"];

/** Short lines, with what is missing at the end left out. */
const lineOf = (v: Visit) => {
  const line = [v.day, v.at, v.seconds, ends.indexOf(v.end), v.stage ?? 0, v.help ? 1 : 0, v.next ?? 0];
  while (line.length > 4 && !line.at(-1)) line.pop();
  return line;
};
const text = (v: unknown) => (typeof v === "string" && v ? v : undefined);
function visitFrom(line: unknown): Visit | null {
  if (!Array.isArray(line)) return null;
  const [day, at, seconds, end, stage, help, next] = line;
  const kind = ends[end];
  if (!Number.isInteger(day) || !text(at) || !(seconds >= 0) || !kind) return null;
  return { day, at, seconds, end: kind, stage: text(stage), help: help === 1 || undefined, next: text(next) };
}

/** What is still young enough and has room. The oldest go first. */
export function fresh(all: readonly Visit[], today: number): Visit[] {
  const out = all.filter((v) => v.day > today - DAYS && v.day <= today);
  let size = 2 + out.reduce((sum, v) => sum + JSON.stringify(lineOf(v)).length + 1, 0);
  while (size > MOST && out.length) size -= JSON.stringify(lineOf(out.shift() as Visit)).length + 1;
  return out;
}
/** What was played here, whatever is there: it may be from another version, or nothing may be kept on this device. */
export function read(today: number): Visit[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(all)
      ? fresh(
          all.map(visitFrom).filter((v) => v !== null),
          today,
        )
      : [];
  } catch {
    return [];
  }
}
export function write(all: readonly Visit[], today: number) {
  try {
    const out = fresh(all, today);
    if (out.length) localStorage.setItem(KEY, JSON.stringify(out.map(lineOf)));
    else localStorage.removeItem(KEY);
  } catch {
    // Nothing can be kept here. The game goes on, and the page has only what was played since the app opened.
  }
}
