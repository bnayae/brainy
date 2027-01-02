import { answer } from "./answer";
import { FULL } from "./heat";
import type { Asks, Round } from "./round";

/** Numbers that look random, and are the same for the same seed: whoever comes back finds the same exercise. */
function dice(seed: number) {
  let a = seed >>> 0;
  return (below: number) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * below);
  };
}
/** Every snow that still leaves something in the lantern for the way: how much it holds, and how high the wall is. */
const SNOWS = [2, 3, 4]
  .flatMap((holds) => [5, 6, 7].map((top) => ({ holds, top })))
  .filter(({ holds, top }) => holds + top < FULL - 1);
const LOADS = [40, 50, 60, 70];
/**
 * How thick the ice is on the three ways, in marks. Mostly the clear one carries, though others are thicker. And sometimes
 * it is too thin, and the white one is so thick that it carries in spite of its air. The slush is the thickest of all, always.
 */
const WAYS = [4, 5, 6]
  .flatMap((clear) => [1, 2].map((more) => ({ clear, white: clear + more })))
  .filter((w) => w.white < 8)
  .concat([2, 3].flatMap((clear) => [8, 9].map((white) => ({ clear, white }))));

/**
 * The same way with other numbers and another order, made anew every time. What is asked comes out of the physics, so its
 * answer does too. With 0 it is as it was written.
 */
export function vary(rounds: readonly Round[], seed: number): Round[] {
  const roll = dice(seed);
  const snow = SNOWS[roll(SNOWS.length)] as (typeof SNOWS)[number];
  const has = 2 + roll(5);
  const ways = { ...(WAYS[roll(WAYS.length)] as (typeof WAYS)[number]), slush: 11 + roll(4) };
  const load = LOADS[roll(LOADS.length)] as number;
  const made = (asks: Asks): Asks => {
    if (!seed) return asks;
    if (asks.what === "sees") return { ...asks, ...snow, heat: snow.holds };
    if (asks.what === "heat") return { ...asks, ...snow, keep: asks.has - snow.holds - snow.top };
    if (asks.what === "fill") return { ...asks, has };
    if (asks.what === "way") return { ...asks, ways: asks.ways.map((w) => ({ ...w, marks: ways[w.ice] })) };
    return asks.what === "litres" ? { ...asks, load } : asks;
  };
  return rounds.map((r) => {
    const choices = [...r.choices];
    // The three ways over the lake lie where they lie.
    for (let i = choices.length - 1; seed && r.asks.what !== "way" && i > 0; i--) {
      const j = roll(i + 1);
      [choices[i], choices[j]] = [
        choices[j] as (typeof choices)[number],
        choices[i] as (typeof choices)[number],
      ];
    }
    const round = { ...r, asks: made(r.asks), choices };
    // The words name the numbers by what they are, and not by how much.
    const right = answer(round);
    const thick = round.asks.what === "way" ? round.asks.ways.map((w) => [w.ice, w.marks]) : [];
    const known: Record<string, unknown> = { ...round.asks, ...Object.fromEntries(thick), answer: right };
    const told = r.scripts?.[String(right)] ?? r;
    const say = (words: string) => words.replace(/\{(\w+)\}/g, (_, name) => String(known[name]));
    return {
      ...round,
      title: say(r.title),
      ...(r.more && { more: say(r.more) }),
      choices: choices.map((c) => ({ ...c, word: say(c.word) })),
      done: say(told.done),
      why: say(told.why),
      tells: Object.fromEntries(Object.entries(told.tells).map(([k, v]) => [k, say(v)])),
      points: r.points.map((p) => ({ ...p, text: say(p.text) })),
    };
  });
}
