import * as streets from "@brainy/street-tasks";
import { expect, test } from "vitest";
import { named } from "../../../../games/street-tasks/src/logic";
import * as made from "../../../../games/street-tasks/src/logic/made";
import { chance } from "../../../../games/street-tasks/src/logic/made/seeds";
import { games, gateTo } from "../games";
import { ladders, taughtBy } from "./rules";
import all from "./skills.json" with { type: "json" };

/** The five heaps that a child knows, by what a game says it is about. */
const subjectOf = (about: readonly string[]) => {
  if (about.includes("גאומטריה")) return "geometry";
  if (about.includes("אנגלית")) return "english";
  if (about.some((s) => /^גי?אוגרפיה$/.test(s))) return "geography";
  return about.includes("חשבון") ? "math" : "science";
};
const defined = async () => {
  const some = Object.values(streets).map((s) => ({ ...s, place: s.place }));
  const more = await Promise.all(
    games.map(async (g) => ({ place: gateTo(g.id) ?? g.id, ...(await g.game()).default })),
  );
  return [...some, ...more].map(({ place, subjects, skills, packs }) => ({ place, subjects, skills, packs }));
};

test("the list of the skills is what the games say (npx vitest -u writes it again)", async () => {
  const seen = new Map<string, object>();
  for (const { place, subjects, skills } of await defined())
    for (const { id, name, needs } of skills)
      if (!seen.has(id)) seen.set(id, { id, name, needs, place, subject: subjectOf(subjects) });
  // As the formatter writes it: a list of names stays in one line.
  const text = JSON.stringify([...seen.values()], null, 2).replace(
    /\[\s+("[^\]]+")\s+\]/g,
    (_, names) => `[${names.replace(/\s+/g, " ")}]`,
  );
  await expect(`${text}\n`).toMatchFileSnapshot("./skills.json");
});

/** What is made up while one plays: in which place, and at which station. Without one a task is heard of by its own name. */
const makers: Readonly<Record<keyof typeof made, readonly [place: string, station?: string]>> = {
  experiments: ["chemistry"],
  ferries: ["harbour", "ferry"],
  fractions: ["fractions", "at"],
  gates: ["geometry", "doors"],
  heights: ["countries", "heights"],
  hours: ["countries", "hours"],
  ladders: ["biology"],
  nights: ["biology", "nights"],
  plates: ["countries", "plates"],
  rows: ["square", "jets"],
  shares: ["harbour"],
  sizes: ["countries", "sizes"],
  troves: ["countries", "trove"],
  windows: ["times"],
};
/** These two go on at the station of another one. */
const beside: Readonly<Record<string, string>> = { mixed: "pies", rest: "boards" };
const names = () =>
  Object.entries(makers).flatMap(([maker, [place, station]]) =>
    made[maker as keyof typeof made](chance(1)).map((t) => {
      const at = ("at" in t && typeof t.at === "string" && t.at) || "fountain";
      const by = station === "at" ? (beside[at] ?? at) : station;
      return { place, at: by ? named(by, t.id) : t.id };
    }),
  );

interface Task {
  id?: string;
  use?: string;
  stage?: string;
  orders?: Task[];
}
test("what the forge makes up teaches the same as its own plates", () => {
  for (const [kind, skill] of [
    ["base", "ratio-bigger"],
    ["extra", "ratio-bigger"],
    ["total", "ratio-whole"],
  ])
    expect(taughtBy("forge", `made-${kind}-36`)?.skills).toEqual([skill]);
});
test("what is made up at the vans with fruit teaches what its level is about", () => {
  for (const [at, skill] of [
    ["fruit-10-5-4-3", "fruit-rows"],
    ["fruit-30-6-7-8", "fruit-rows"],
    ["fruit-32-8-7-6", "fruit-large"],
    ["fruit-81-9-8-7", "fruit-large"],
    ["berries-ten-9-4", "berries-ten"],
    ["berries-tens-27-15", "berries-tens"],
  ] as const)
    expect(taughtBy("times", at)?.skills, at).toEqual([skill]);
});
test("every task that has a name teaches something that is known here", async () => {
  const known = new Set(all.map((s) => s.id));
  const taught = new Set<string>();
  const lost: string[] = [];
  // At the forge one item is a whole script, and its orders are what one does.
  for (const { place, packs } of await defined())
    for (const pack of packs)
      for (const item of (pack.items as Task[]).flatMap((i) => i.orders ?? [i])) {
        const at = item.id ?? item.use ?? item.stage ?? "";
        // A test is told by one name for all of it.
        const to = taughtBy(place, at.startsWith("test") ? "test" : at);
        if (!to) lost.push(`${place} ${at}`);
        for (const s of to?.skills ?? []) {
          expect(known, `${place} ${at}`).toContain(s);
          taught.add(s);
        }
      }
  // Also what nobody wrote down ahead.
  for (const { place, at } of names()) {
    const to = taughtBy(place, at);
    if (!to) lost.push(`${place} ${at}`);
    for (const s of to?.skills ?? []) taught.add(s);
  }
  expect(lost).toEqual([]);
  expect(all.map((s) => s.id).filter((s) => !taught.has(s))).toEqual([]);
});

test("what was learned before there were lanterns is known by the same names", () => {
  const known = new Set(all.map((s) => s.id));
  for (const [, , levels] of ladders) for (const s of levels) if (s) expect(known).toContain(s);
});
