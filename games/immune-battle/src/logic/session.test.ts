import { describe, expect, test } from "vitest";
import pack from "../packs/rounds.json";
import { asks, Battle, MOST, type Place, type Round, round, Session } from "./index";

const rounds = pack.items.map((r) => round.parse(r)) as Round[];
const begin = (saved?: unknown) => {
  const seen = { moments: [] as string[], results: [] as unknown[] };
  const s = new Session({
    rounds,
    saved,
    onMoment: (m) => seen.moments.push(m),
    onFinish: (r) => seen.results.push(r),
    now: () => 0,
  });
  /** Lets so many seconds go by, and does something after each tenth of one. */
  const wait = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds; t += 0.1) {
      s.step(0.1);
      each?.();
    }
  };
  const worst = () =>
    (["left", "middle", "right"] as Place[]).sort(
      (a, b) => s.battle.at(b).length - s.battle.at(a).length,
    )[0] as Place;
  return { s, seen, wait, worst };
};

describe("the battle", () => {
  test("one that isn't swallowed becomes two, up to what a phone can draw", () => {
    const b = new Battle();
    b.begin({ germs: { left: 3 }, splits: { left: 5 } });
    for (let i = 0; i < 65; i++) b.step(0.1);
    expect(b.at("left").length).toBe(6);
    for (let i = 0; i < 400; i++) b.step(0.1);
    expect(b.at("left").length).toBe(MOST);
    expect(b.light).toBeLessThan(1);
  });
  test("a neutrophil swallows until it is full, and is finished", () => {
    const b = new Battle();
    b.begin({ germs: { middle: 14 }, splits: {} });
    b.call();
    for (let i = 0; i < 60; i++) b.step(0.1);
    expect(b.send("neutrophil", "middle")).not.toBeNull();
    let spent = false;
    for (let i = 0; i < 100; i++) {
      b.step(0.1);
      spent ||= b.eaters.some((e) => e.phase === "spent");
    }
    expect(spent).toBe(true);
    expect(b.at("middle").length).toBe(4);
  });
  test("the macrophage stays, however much it swallowed", () => {
    const b = new Battle();
    b.begin({ germs: { right: 16 }, splits: {} });
    b.send("macrophage", "right");
    for (let i = 0; i < 200; i++) b.step(0.1);
    expect(b.left).toBe(0);
    expect(b.macrophage.phase).toBe("waits");
  });
});

describe("the rounds", () => {
  test("the circle that lights up leads through the first two", () => {
    const { s, seen, wait } = begin();
    wait(40, () => s.state.next && s.act(s.state.next));
    expect(s.state.done).toBe(true);
    expect(seen.moments).toEqual(["guard"]);
    s.next();
    expect(s.state.next).toBe("vessel");
    s.act("vessel");
    expect(s.state.told).toContain("כלי הדם");
    wait(4);
    expect(s.state.done).toBe(true);
    expect(s.battle.wide).toBe(true);
  });
  test("whoever sends to the largest group wins the hunt", () => {
    const { s, wait, worst } = begin({ round: "hunt" });
    wait(0.5);
    expect(s.state.next).toBeNull();
    let n = 0;
    wait(120, () => ++n % 15 === 0 && !s.state.done && s.act(worst()));
    expect([s.state.lost, s.state.done]).toEqual([false, true]);
  });
  test("whoever does nothing sees a way, and then tries again without a loss of anything else", () => {
    const { s, wait } = begin({ round: "hunt" });
    wait(9);
    expect(s.state.next).not.toBeNull();
    wait(200);
    expect(s.state.lost).toBe(true);
    expect(s.state.told).toContain("מנסים שוב");
    s.next();
    expect([s.state.lost, s.state.round.id, s.battle.light]).toEqual([false, "hunt", 1]);
  });
  test("a wrong answer is told kindly and stays open, and only the first one counts", () => {
    const { s, seen } = begin({ round: "ask-first" });
    s.act("middle");
    expect([s.state.missed, s.state.done, s.state.wrong]).toEqual([true, false, ["middle"]]);
    s.act("left");
    expect(s.state.done).toBe(true);
    expect(seen.results).toEqual([{ correct: 0, total: 1, durationMs: 0 }]);
  });
  test("one comes back to where one was", () => {
    const { s } = begin({ round: "call" });
    expect(s.begun).toEqual({ round: "call" });
    expect(begin({ round: "gone" }).s.state.at).toBe(0);
  });
  test("every round has a hint, and it shows the way", () => {
    for (const r of rounds) {
      const { s, wait } = begin({ round: r.id });
      if (!asks(r)) wait(1.5);
      s.hint();
      expect(s.state.told).toBe(r.hint);
      expect(s.state.next).not.toBeNull();
    }
  });
});
