import { expect, test } from "vitest";
import { checkChange, checkRecord } from "./check-process.mjs";
import { parse } from "./records.mjs";

const spec = (status, box = "[x]") => ({
  path: "specs/2026-12-28-1529-demo.md",
  file: "2026-12-28-1529-demo.md",
  ...parse(
    `---\ndate: 2026-12-28 15:29\nstatus: ${status}\nasked-by: owner\ntool: codex\n---\n# שם\n\n## מה ולמה\n\n## הגדרת סיום\n- ${box} שורה\n\n## החלטות\n\n## פתוח\n- [ ] שאלה\n\n## היסטוריה\n`,
  ),
});

test("a good spec passes", () => {
  expect(checkRecord("spec", spec("done"))).toEqual([]);
  expect(checkRecord("spec", spec("building", "[ ]"))).toEqual([]);
});

test("a spec can't be done while a line is unchecked", () => {
  expect(checkRecord("spec", spec("done", "[ ]")).join()).toContain("unchecked");
});

test("a wrong name, date, status or a mail address is caught", () => {
  expect(checkRecord("spec", { ...spec("done"), file: "demo.md" }).join()).toContain("YYYY-MM-DD-HHMM");
  expect(checkRecord("spec", { ...spec("done"), file: "2026-12-29-1529-demo.md" }).join()).toContain(
    "2026-12-29 15:29",
  );
  expect(checkRecord("spec", spec("finished")).join()).toContain("status");
  const s = spec("done");
  expect(checkRecord("spec", { ...s, body: `${s.body}\nsomeone@gmail.com` }).join()).toContain(
    "mail address",
  );
});

test("code can't change without a spec and a log entry", () => {
  expect(checkChange(["games/x/src/index.ts"])).toHaveLength(2);
  expect(checkChange(["AGENTS.md", "log/2026-12-28-1529-a.md"])).toHaveLength(1);
  expect(
    checkChange(["games/x/src/index.ts", "specs/2026-12-28-1529-a.md", "log/2026-12-28-1529-a.md"]),
  ).toEqual([]);
  expect(checkChange(["docs/setup.md"])).toEqual([]);
});
