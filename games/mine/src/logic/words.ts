import { blows, other } from "./air";
import { type Random, seeded, shuffled } from "./chance";
import { type Plan, planOf, type Seed } from "./plan";
import type { Choice, Round, Script } from "./round";
import { doorsOf, solves } from "./shows";
import { type Tunnel, tunnels } from "./song";

const dots = (t: Tunnel) => "●".repeat(t + 1);
const shaft = { near: "הקרוב", far: "הרחוק" };
const parts: Record<number, string> = { 2: "חצי", 3: "שליש", 4: "רבע" };

/** Everything that is told differently in each mine. */
function wordsOf(plan: Plan): Record<string, string | number> {
  const { fire, whole, each, step, songs, at } = plan;
  const [full, some, few] = songs;
  const { short, crews } = blows({ fire }, plan);
  const many = whole / each;
  const less = step.by === "less" ? step.less : 0;
  return {
    fire: shaft[fire],
    other: shaft[other(fire)],
    whole,
    short,
    long: crews,
    each,
    many,
    sum: Array(many).fill(each).join(" ועוד "),
    part: parts[many] ?? "חלק",
    good: dots(at[0]),
    some: dots(at[1]),
    gas: dots(at[2]),
    full,
    fewer: some,
    few,
    rule: less
      ? `בכל פעם היא שרה ${less === 1 ? "צליל אחד" : `${less} צלילים`} פחות.`
      : "בכל פעם היא שרה רק חצי.",
    try: less
      ? `סופרים ${less === 1 ? "צעד אחד" : `${less} צעדים`} אחורה מ-${some}.`
      : `מחלקים את ${some} לשתי קבוצות שוות. כמה יש בכל אחת?`,
  };
}
const fill = (say: string, words: Record<string, string | number>) =>
  say.replace(/\{(\w+)\}/g, (all, name: string) => `${words[name] ?? all}`);

/** The right one and two others, each from a mistake that one really makes. The first of them is the likeliest. */
function numbers(right: number, mistakes: readonly number[], random: Random) {
  const [first, ...rest] = [...new Set(mistakes)].filter((n) => n >= 0 && n !== right);
  return shuffled([right, first as number, ...shuffled(rest, random).slice(0, 1)], random);
}
function choicesOf(
  { id, choices, tells }: Script,
  plan: Plan,
  words: Record<string, string | number>,
  random: Random,
): Choice[] {
  // biome-ignore format: in a line
  const say = (kind: string, more: Record<string, string | number> = {}) =>
    tells[kind] && fill(tells[kind], { ...words, ...more });
  const { whole, each, songs, step, at } = plan;
  switch (id) {
    case "crews": {
      const many = whole / each;
      // All the parts as if each were a crew, one too many or too few, and taking away instead of sharing out.
      return numbers(many, [whole, many + 1, many - 1, whole - each], random).map((n) => ({
        act: `${n}`,
        word: `${n}`,
        tells: n === many ? undefined : say(n < many ? "few" : "many", { left: whole - n * each }),
      }));
    }
    case "listen":
      // Both are heard, and they stand as the tunnels do.
      return ([at[0], at[1]] as Tunnel[])
        .sort((a, b) => b - a)
        .map((t) => ({
          act: `${t}`,
          word: dots(t),
          tells: say("heard", { this: dots(t), notes: songs[at.indexOf(t) as 0 | 1], that: dots(t === at[0] ? at[1] : at[0]) }), // biome-ignore format: in a line
        }));
    case "half": {
      const [full, some, few] = songs;
      // The same difference again where it is a share, and a half where it is so many less.
      const first = step.by === "less" ? Math.floor(some / 2) : some - (full - some);
      return numbers(few, [first, some, few + 1, few - 1], random).map((n) => ({
        act: `${n}`,
        word: `${n}`,
        tells: n === few ? undefined : say("notes"),
      }));
    }
    case "wash": {
      const [, a, b] = [at[2], ...tunnels.filter((t) => t !== at[2])] as [Tunnel, Tunnel, Tunnel];
      const one = random() < 0.5 ? a : b;
      const others = [[], [at[2]], [one], [one, at[2]].sort()] as Tunnel[][];
      return shuffled([[a, b], ...shuffled(others, random).slice(0, 2)], random).map((shut) => {
        const act = doorsOf(shut);
        const kind = shut.includes(at[2]) ? "shut" : shut.length ? "two" : "none";
        return {
          act,
          word: shut.length ? shut.map(dots).join(" ו-") : "אף אחת",
          tells: solves(plan, id, act) ? undefined : say(kind),
        };
      });
    }
  }
  const all = choices.map(({ act, word }) => ({ act, word: fill(word, words), tells: say(act) }));
  // The two ways stand as they do in the hall.
  if (id === "turns" || all.length < 2) return all;
  const right = all.filter((c) => solves(plan, id, c.act));
  return shuffled([...right, ...shuffled(all.filter((c) => !right.includes(c)), random).slice(0, 2)], random); // biome-ignore format: in a line
}

/** All the rounds of one mine, as one plays them. */
export function roundsOf(scripts: readonly Script[], seed: Seed): Round[] {
  const plan = planOf(seed);
  const words = wordsOf(plan);
  return scripts.map((s, i) => {
    const say = (it: string) => fill(it, words);
    const { title, more, done, why, hint, points, opens, id, goal } = s;
    return {
      id,
      goal,
      title: say(title),
      more: say(more),
      opens,
      choices: choicesOf(s, plan, words, seeded(seed.seed + 7919 * (i + 1))),
      done: say(done),
      why: say(why),
      hint: hint && say(hint),
      points: points?.map((p) => ({ ...p, more: say(p.more) })),
    };
  });
}
