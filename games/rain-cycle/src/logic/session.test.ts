import { describe, expect, test } from "vitest";
import game from "../index";
import guide from "../packs/guide.json";
import { type Act, happens, type Round, Session, soFar, still } from "./index";

const begin = (saved?: unknown) => {
  const seen = { moments: [] as string[], results: [] as unknown[] };
  const s = new Session({
    rounds: game.packs[0]?.items ?? [],
    saved,
    onMoment: (m) => seen.moments.push(m),
    onFinish: (r) => seen.results.push(r),
    now: () => 0,
  });
  const play = (...all: Act[]) => {
    for (const a of all) {
      s.act(a);
      s.shown();
    }
  };
  return { s, seen, play };
};

describe("rain for the field", () => {
  test("water goes up, gets cold, and the wind brings it", () => {
    const { s, play, seen } = begin();
    play("heat", "lift");
    expect(s.state.air).toEqual({ vapour: false, cloud: true });
    expect(s.state.done).toBe(false);
    s.act("wind");
    expect(s.state.show).toEqual({ what: "wind", cloud: true });
    // That it rained is told only after one saw it.
    expect(s.told).toBe("הרוח לוקחת את הענן אל ההר.");
    expect(seen.moments).toEqual([]);
    s.shown();
    expect(s.state.done).toBe(true);
    expect(s.told).toBe("והמים חזרו לים");
    expect(seen.moments).toEqual(["bring"]);
  });
  test("any other order shows why it doesn't rain yet, and nothing is lost by it", () => {
    const { s, play } = begin();
    play("wind");
    expect([s.state.came, s.state.missed]).toEqual(["grass", true]);
    play("lift");
    expect(s.state.came).toBe("thin");
    play("heat", "wind");
    expect(s.state.came).toBe("grass");
    expect(s.state.air.vapour).toBe(true);
    play("heat");
    expect(s.state.came).toBe("warm");
    play("lift", "lift");
    expect(s.state.came).toBe("up");
    play("wind");
    expect(s.state.done).toBe(true);
  });
  test("every way of doing it, up to five steps, is told and leads on", () => {
    const acts = ["heat", "lift", "wind"] as const;
    const walk = (way: Act[]) => {
      const { s, play } = begin();
      play(...way);
      expect(s.told, way.join()).toBeTruthy();
      // From anywhere the three in their order bring the rain.
      if (!s.state.done) play("heat", "lift", "wind");
      expect(s.state.done, way.join()).toBe(true);
      if (way.length < 5) for (const a of acts) walk([...way, a]);
    };
    for (const a of acts) walk([a]);
  });
  test("while something is shown another one waits", () => {
    const { s } = begin();
    s.act("heat");
    s.act("lift");
    expect(s.state.show).toEqual({ what: "heat" });
    expect(s.state.air.cloud).toBe(false);
  });
});

describe("showing that one understood", () => {
  const second = () => {
    const all = begin();
    all.play("heat", "lift", "wind");
    all.s.next();
    return all;
  };
  test("only the wind brings a cloud from the sea, and the others show what they do", () => {
    const { s, play, seen } = second();
    expect(s.state.round.id).toBe("missing");
    play("heat", "cold");
    expect(s.state.wrong).toEqual(["heat", "cold"]);
    expect(s.state.air.cloud).toBe(true);
    play("wind");
    expect(s.state.done).toBe(true);
    s.next();
    s.shown();
    play("river", "river", "plant");
    expect(s.state.done).toBe(false);
    play("ground");
    expect(s.state.done).toBe(true);
    expect(seen.moments).toEqual(["bring", "missing", "where"]);
    expect(seen.results).toEqual([{ correct: 1, total: 2, durationMs: 0 }]);
    s.next();
    expect(s.state.round.id).toBe("bring");
  });
  test("whoever knew at once gets both points", () => {
    const { s, play, seen } = second();
    play("wind");
    s.next();
    s.shown();
    play("plant", "ground", "river");
    expect(seen.results).toEqual([{ correct: 2, total: 2, durationMs: 0 }]);
  });
  test("a hint is about what is missing, and goes away with the next step", () => {
    const { s, play } = begin();
    s.hint();
    expect(s.state.hint).toBe("heat");
    expect(s.hints).toBe(false);
    play("heat");
    expect(s.state.hint).toBeNull();
    s.hint();
    expect(s.state.hint).toBe("lift");
  });
});

describe("coming back", () => {
  test("what was reached stays", () => {
    const { s, play } = begin();
    expect(s.begun).toBeNull();
    play("heat", "lift");
    const again = begin(JSON.parse(JSON.stringify(s.begun)));
    expect(again.s.told).toBe("יש ענן, והוא מעל הים.");
    again.play("wind");
    expect(again.s.state.done).toBe(true);
    // A round that is solved leads to the next one.
    expect(begin(again.s.begun).s.state.round.id).toBe("missing");
    const where = begin({ round: "where", air: still, found: ["plant"] });
    where.play("river", "ground");
    expect(where.s.state.done).toBe(true);
    expect(where.s.begun).toBeNull();
  });
  test.each([
    null,
    7,
    "x",
    {},
    { round: "no" },
    { round: "where", found: "plant" },
    { round: "bring", air: 3 },
  ])("and %j is no problem", (saved) => {
    expect(begin(saved).s.ready).toBe(true);
  });
});

test("what isn't a choice of a round does nothing", () => {
  expect(happens({ kind: "bring" }, still, "cold")).toBeNull();
  expect(happens({ kind: "where" }, still, "wind")).toBeNull();
  const { s } = begin();
  s.act("plant");
  expect(s.state.came).toBeNull();
});
test("the guide is short enough to read", () => {
  for (const { say } of guide) expect(say.length).toBeLessThan(110);
});

test("whoever listens hears how it goes: what brought one closer, what didn't, and that a round is over", () => {
  const { s, play } = begin();
  expect(soFar(s.state)).toEqual({ wrong: 0, right: 0, over: false, at: "bring" });
  play("wind", "wind");
  expect(soFar(s.state)).toMatchObject({ wrong: 2, right: 0 });
  play("heat", "lift", "wind");
  expect(soFar(s.state)).toMatchObject({ wrong: 2, right: 3, over: true });
  s.next();
  expect(soFar(s.state)).toMatchObject({ wrong: 0, right: 0, over: false });
});

describe("another visit", () => {
  const rounds = (game.packs[0]?.items ?? []) as Round[];
  const dice = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const visits = (seed: number) => {
    const box = { kept: undefined as unknown };
    const random = dice(seed * 7919);
    const open = () =>
      new Session({
        rounds,
        onFinish: () => {},
        onMoment: () => {},
        random,
        keep: {
          read: () => box.kept,
          write: (v) => {
            box.kept = JSON.parse(JSON.stringify(v));
          },
        },
      });
    return { open, random };
  };
  /** Whoever does what a hint says gets to the end. `random`: and tries something else before. */
  const solve = (s: Session, random: () => number) => {
    const { round } = s.state;
    s.shown();
    for (let i = 0; i < 40 && !s.state.done; i++) {
      if (random() < 0.5) {
        const { act } = round.choices[Math.floor(random() * 3)] as Round["choices"][number];
        s.act(act);
        expect(s.told, `${round.id} ${act}`).toBeTruthy();
        s.shown();
        if (s.state.done) break;
      }
      s.hint();
      const { hint } = s.state;
      expect(s.told, `${round.id} ${hint}`).toBe(hint && round.hints[hint]);
      // Where the circle says "cold" the first round says "up".
      if (hint) s.act(hint);
      s.shown();
    }
    expect([round.id, s.state.done]).toEqual([round.id, true]);
    expect(s.told).toBeTruthy();
  };
  test("the first time it goes as it was made, and then other scripts come, never the last one again", () => {
    const seen = new Set<string>();
    const orders = new Set<string>();
    const begins = new Set<boolean>();
    for (let seed = 1; seed <= 60; seed++) {
      const { open, random } = visits(seed);
      const last: Record<string, string> = {};
      let s = open();
      for (let visit = 0; visit < 6; visit++) {
        const ids: string[] = [];
        for (let i = 0; i < 3; i++) {
          const { round, air } = s.state;
          ids.push(round.id);
          if (round.kind === "bring") begins.add(air.vapour);
          else {
            expect(round.id).not.toBe(last[round.kind]);
            orders.add(round.choices.map((c) => c.act).join());
          }
          last[round.kind] = round.id;
          seen.add(round.id);
          solve(s, random);
          s.next();
        }
        if (!visit) expect(ids).toEqual(["bring", "missing", "where"]);
        if (visit % 2) s = open();
      }
    }
    expect([...seen].sort()).toEqual(rounds.map((r) => r.id).sort());
    expect(orders.size).toBe(12);
    expect([...begins].sort()).toEqual([false, true]);
  });
  test("in each of them only the one that is missing brings the rain, and only one way is the right one", () => {
    for (const round of rounds.filter((r) => r.needs)) {
      const right = round.choices.filter(({ act }) => {
        const s = new Session({
          rounds,
          onFinish: () => {},
          onMoment: () => {},
          saved: { round: round.id },
        });
        s.shown();
        s.act(act);
        return s.state.done;
      });
      expect(right.map((c) => c.act)).toEqual([round.needs]);
    }
  });
  test("what comes by itself is shown one after the other: up, into the cold, and along with the wind", () => {
    const s = new Session({
      rounds,
      onFinish: () => {},
      onMoment: () => {},
      saved: { round: "missing-heat" },
    });
    s.act("heat");
    const { show } = s.state;
    expect([show?.what, ...(show?.after ?? []).map((o) => o.what)]).toEqual(["heat", "lift", "wind"]);
  });
  test("whoever left after a round finds the very one that was to come", () => {
    const { s, play } = begin({ round: "missing-cold" });
    play("cold");
    const next = s.begun?.round;
    expect(begin(s.begun).s.state.round.id).toBe(next);
    s.next();
    expect(s.state.round.id).toBe(next);
  });
});
