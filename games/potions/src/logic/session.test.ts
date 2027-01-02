import { expect, test } from "vitest";
import { ASKS, answerOf, keyOf, POTIONS } from "./item";
import { another, type Options, type Result, Session, SHELF } from "./session";

const chance = (seed: number) => {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const recipes = POTIONS.map((id) => ({ id, asks: ASKS[id] }));
const begin = (more: Partial<Options> = {}, seed = 5) => {
  const results: Result[] = [];
  const moments: string[] = [];
  const session = new Session({
    recipes,
    onFinish: (r) => results.push(r),
    onMoment: (m) => moments.push(m),
    random: chance(seed),
    ...more,
  });
  return { session, results, moments };
};
const right = (s: Session) => s.order.indexOf(s.state.why ? 0 : answerOf(s.state.task));
/** One potion from the guess to the shelf. */
function brew(s: Session, wrong = 0) {
  if (s.state.phase === "opens") s.next();
  for (let i = 0; i < wrong; i++) {
    s.choose([0, 1, 2].find((p) => p !== right(s) && s.open(p)) as number);
    s.over();
    expect(s.state.phase).toBe("off");
    // All of it was seen, so the next one is another.
    if (s.told) s.next();
  }
  s.choose(right(s));
  expect(s.state.phase).toBe("runs");
  s.over();
  if (s.state.phase === "why") s.choose(right(s));
  expect(s.state.phase).toBe("fill");
  s.fill();
  expect(s.state.phase).toBe("done");
}

test("one guesses first, and only then sees what happens", () => {
  const { session } = begin();
  expect(session.state.phase).toBe("opens");
  session.begin("light");
  const wrong = [0, 1, 2].find((p) => p !== right(session)) as number;
  session.choose(wrong);
  expect(session.state).toMatchObject({ phase: "runs", tried: [] });
  // Nothing else can be chosen meanwhile, and nothing is lost.
  expect(session.choose(right(session))).toBe(false);
  session.over();
  expect(session.state).toMatchObject({ phase: "off", misses: 1 });
  expect(session.open(wrong)).toBe(false);
  expect(session.open(right(session))).toBe(true);
});

test("where one saw all of it, another one of the kind comes, and no bottle", () => {
  const { session } = begin();
  session.begin("ice");
  const { task } = session.state;
  session.choose([0, 1, 2].find((p) => p !== right(session)) as number);
  session.over();
  expect([session.told, session.ready]).toEqual([true, false]);
  session.next();
  expect(session.state).toMatchObject({ phase: "ask", tried: [], shelf: [] });
  expect(session.state.task.ask).toBe(task.ask);
  expect(keyOf(session.state.task)).not.toBe(keyOf(task));
});

test("six bottles fill the shelf, and then there is a new one", () => {
  const { session, results } = begin();
  for (let i = 0; i < SHELF; i++) {
    brew(session, i === 2 ? 1 : 0);
    expect(session.state.shelf).toHaveLength(i + 1);
    if (i < SHELF - 1) session.next();
  }
  expect(results).toMatchObject([{ correct: SHELF - 1, total: SHELF }]);
  session.next();
  expect(session.state.shelf).toHaveLength(0);
});

test("the potions take turns, by chance, and every kind is there in the end", () => {
  const orders = new Set<string>();
  for (let seed = 1; seed < 30; seed++) {
    const { session } = begin({}, seed);
    const potions: string[] = [];
    const asks = new Set<string>();
    for (let i = 0; i < 70; i++) {
      potions.push(session.state.potion);
      asks.add(session.state.task.ask);
      brew(session);
      session.next();
    }
    for (const [i, p] of potions.entries()) expect(p).not.toBe(potions[i - 1]);
    orders.add(potions.slice(0, 3).join());
    expect(asks.size).toBe(9);
  }
  expect(orders.size).toBeGreaterThan(3);
});

test("whoever finds it hard gets what is easier, and nobody is asked too much at once", () => {
  const { session } = begin();
  session.next();
  expect(ASKS[session.state.potion][0]).toBe(session.state.task.ask);
  session.begin("ice");
  for (let i = 0; i < 20; i++) {
    brew(session, 2);
    session.next();
    expect(session.state.task.ask).toBe("last");
  }
});

test("how it is so is asked until one knows it, and a wrong answer stays open to another one", () => {
  const { session, moments } = begin();
  session.begin("light");
  session.choose(right(session));
  session.over();
  expect(session.state.phase).toBe("why");
  const wrong = [0, 1, 2].find((p) => p !== right(session)) as number;
  session.choose(wrong);
  expect(session.state.phase).toBe("why");
  expect(session.open(wrong)).toBe(false);
  session.choose(right(session));
  expect(session.state.phase).toBe("fill");
  expect(moments).toContain(session.state.why?.of);
});

test("whoever told how all three work, and made them alone, has the badge, once and for good", () => {
  const { session } = begin();
  let at = 0;
  for (let i = 0; i < 80 && !session.state.badge; i++) {
    if (i) session.next();
    brew(session);
    at = i;
  }
  expect(session.state.badge).toBe("now");
  expect(session.kept.known).toHaveLength(6);
  expect(Object.values(session.kept.rungs).every((r) => r.at > 1)).toBe(true);
  expect(at).toBeGreaterThan(10);
  session.next();
  brew(session);
  expect(session.state.badge).toBe("had");
  expect(begin({ saved: JSON.parse(JSON.stringify(session.kept)) }).session.state.badge).toBe("had");
});

test("whoever goes away finds the same one again, and something else that was kept does no harm", () => {
  const { session } = begin();
  brew(session);
  session.begin("light");
  const wrong = [0, 1, 2].find((p) => p !== right(session)) as number;
  session.choose(wrong);
  session.over();
  const again = begin({ saved: JSON.parse(JSON.stringify(session.kept)) }, 99).session;
  expect(again.state).toMatchObject({ phase: "ask", task: session.state.task, tried: session.state.tried });
  expect(again.state.shelf).toHaveLength(1);
  for (const saved of [
    null,
    4,
    "x",
    [],
    { task: { ask: "last" }, rungs: 3, shelf: [1, {}], lately: { last: 7 } },
  ])
    expect(begin({ saved }).session.state.phase).toBe("opens");
});

test("a point at the side opens and closes at any time, and changes nothing else", () => {
  const { session } = begin();
  session.next();
  session.point("meet");
  expect(session.state).toMatchObject({ point: "meet", seen: ["meet"], phase: "ask" });
  session.point("meet");
  expect(session.state).toMatchObject({ point: null, seen: ["meet"] });
});

test("the example is another one, and never has the same answer", () => {
  for (let seed = 1; seed < 60; seed++) {
    const { session } = begin({}, seed);
    for (let i = 0; i < 12; i++) {
      const t = session.state.task;
      const e = another(t, chance(seed * 31 + i));
      expect(e.ask).toBe(t.ask);
      expect(keyOf(e)).not.toBe(keyOf(t));
      const told = (x: typeof t) => ("of" in x ? x.of[answerOf(x)] : answerOf(x));
      expect(told(e)).not.toBe(told(t));
      brew(session);
      session.next();
    }
  }
});
