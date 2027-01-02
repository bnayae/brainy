import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { describe, expect, test, vi } from "vitest";
import { readPlace } from "../../data";
import { placeById } from "../../places";
import { stand } from "../../walk";
import type { Task } from "../data";
import { placeOf, type Tile, tilesOf } from "../table";
import { atoms, formOf, goals, handsOf, readLike, readSteps, reads, rungs, tryOut } from "./goals";
import { APART, ring } from "./ice";
import { Joins } from "./index";
import { chain } from "./proteins";
import { bonds, slab } from "./slab";

const words = JSON.parse(readFileSync("packages/world/src/town/lab/table.json", "utf8")) as Record<
  string,
  [string, string]
>;
const tiles: Tile[] = tilesOf({
  spot: [-2.6, 0, -34.6, 0],
  words: Object.entries(words).map(([symbol, [name, where]]) => [symbol, name, where, "#8899aa"]),
});
/** Somebody walks from place to place, and presses. `up`: the picture is upright. */
const play = (up: boolean, calm = false, rung = 0) => {
  vi.stubGlobal("localStorage", { getItem: () => String(rung), setItem() {} });
  let task: Task | null = null;
  const heard: string[] = [];
  const joins = new Joins({
    behind: new T.Texture(),
    light: true,
    tiles,
    onTask: (t) => {
      task = t;
    },
    onSound: (name) => heard.push(name),
  });
  const cam = new T.PerspectiveCamera(60, up ? 0.46 : 2.16, 0.25, 900);
  const at = new T.Vector3(0, 0, 40);
  const wait = (seconds: number) => {
    let out = joins.step(0, at, cam, calm);
    for (let i = 0; i < Math.round(seconds * 30); i++) out = joins.step(1 / 30, at, cam, calm);
    return out;
  };
  return {
    joins,
    cam,
    heard,
    wait,
    go: (x: number, z: number, seconds = 1.5) => {
      at.set(x, 0, z);
      return wait(seconds);
    },
    get task() {
      return task as Task | null;
    },
  };
};
const H = { up: [-3.72, -23.625], wide: [-5.58, -23.625] } as const;
const O = [-1.86, -23.625] as const;
const C = { up: [0, -23.625], wide: [1.86, -23.625] } as const;

describe("building a molecule", () => {
  test("every atom of a goal finds as many hands as it holds with", () => {
    const hands = { H: 1, O: 2, C: 4 };
    for (const { middle, parts, id } of goals) {
      expect(
        parts.reduce((sum, p) => sum + p.hands, 0),
        id,
      ).toBe(hands[middle]);
      for (const p of parts) expect(p.hands, id).toBe(hands[p.atom]);
      const free = formOf(
        goals.find((g) => g.id === id) ?? goals[0],
        parts.map(() => false),
      );
      expect(free.atoms.filter(([k]) => k === "hand").length, id).toBe(hands[middle]);
    }
  });
  test("in water the hydrogens stand 104.5 degrees apart", () => {
    const [a, b] = goals[0].parts.map((p) => new T.Vector3().fromArray(p.at));
    expect(((a?.angleTo(b ?? a) ?? 0) * 180) / Math.PI).toBeCloseTo(104.5, 5);
  });
  for (const up of [true, false])
    test(`it is asked at once, and two hydrogens make water, ${up ? "upright" : "on its side"}`, () => {
      const p = play(up);
      const side = up ? "up" : "wide";
      p.go(-1.7, -20, 0.1);
      expect(p.task).toMatchObject({ name: "להרכיב מים", ready: false });
      // Nothing is sent from outside a stone.
      p.joins.act();
      p.wait(1.5);
      expect(p.heard).toEqual([]);
      p.go(H[side][0], H[side][1]);
      expect(p.task?.ready).toBe(true);
      p.joins.act();
      p.wait(1.4);
      expect(p.task?.name).toBe("נשארה יד אחת פנויה");
      p.joins.act();
      p.wait(1.4);
      expect(p.task?.name).toBe("H₂O");
      expect(p.heard).toEqual(["throw", "place", "throw", "right"]);
      expect(p.joins.made()[0]?.name).toBe("water");
      // A third one finds no hand, and nothing breaks.
      p.joins.act();
      p.wait(2.4);
      expect(p.task?.name).toBe("אין יד פנויה");
      p.wait(4);
      // Once one walks off the stone it is asked again, without the stones: from the wall.
      p.go(-1.7, -20, 5);
      expect(p.task).toMatchObject({ name: "להרכיב מים", act: "take" });
    });
  for (const up of [true, false])
    test(`two oxygens make carbon dioxide, ${up ? "upright" : "on its side"}`, () => {
      const p = play(up, false, 3);
      p.go(...O);
      expect(p.task?.name).toBe("להרכיב פחמן דו-חמצני");
      for (let i = 0; i < 2; i++) {
        p.joins.act();
        p.wait(1.4);
      }
      expect(p.task?.name).toBe("CO₂");
    });
  test("an atom that isn't missing goes back, and what is missing is said", () => {
    const p = play(true);
    p.go(...C.up);
    p.joins.act();
    p.wait(2.4);
    expect(p.task).toMatchObject({ name: "כאן חסר מימן", asks: { missed: true } });
    p.wait(4);
    expect(p.task?.name).toBe("להרכיב מים");
  });
  test("one can leave in the middle, and the camera comes back", () => {
    const p = play(true);
    p.go(...H.up);
    p.joins.act();
    p.wait(0.3);
    p.go(0, 10, 1.2);
    expect(p.task).toBeNull();
    expect(p.joins.on).toBe(false);
    expect(p.joins.look).toBe(0);
  });
});

/** Where one stands to point at an element, and the stone on which the atoms meet. */
const before = (symbol: string): [number, number] => {
  const [column, row] = placeOf(tiles.find((t) => t.symbol === symbol)?.number ?? 1);
  return [0.4 + (column - 9.5) * 0.5, -23.2 + (row - 1) * 0.5];
};
const MEET = [-0.93, -26.3099] as const;
describe("the laboratory: the elements are looked for on the wall", () => {
  test("the rungs lead to goals that are there, and begin with the stones", () => {
    expect(rungs[0].from).toBe("stones");
    for (const r of rungs) expect(goals.some((g) => g.id === r.goal)).toBe(true);
    // Whoever looks for it alone has built it from the stones before.
    rungs.forEach((r, i) => {
      if (r.goal === "water" && r.from === "wall")
        expect(rungs.slice(0, i)).toContainEqual({ goal: r.goal, from: "stones" });
      // What goes along was built right before, and the water that changes too.
      const built = rungs.slice(0, i).map((q) => q.goal);
      for (const id of r.has ?? []) expect(built.slice(-2), id).toContain(id);
      if (r.from === "change") expect(rungs[i - 1]).toMatchObject({ goal: r.goal, from: "wall" });
    });
  });
  test("what was taken is checked by its hands, in any order", () => {
    const [water] = goals;
    expect(tryOut(water, ["H", "O", "H"])).toMatchObject({ whole: true, extra: [], free: 0, middle: 1 });
    expect(tryOut(water, ["O", "H"])).toMatchObject({ whole: false, free: 1 });
    expect(tryOut(water, ["H", "H"])).toMatchObject({ whole: false, middle: -1 });
    expect(tryOut(water, ["O", "C", "H", "H", "H"])).toMatchObject({ whole: true, extra: [1, 4] });
    expect(handsOf(1)).toBe("יד אחת");
  });
  test("each of the 118 elements can be pointed at, and taken", () => {
    const p = play(true, true, 1);
    p.go(0.4, -21, 1.5);
    for (const { symbol } of tiles) {
      const [x, z] = before(symbol);
      // The two long rows stand half a tile to the side.
      const long = placeOf(tiles.find((t) => t.symbol === symbol)?.number ?? 1)[1] > 7;
      p.go(long ? x - 0.25 : x, z, 0.2);
      expect(p.joins.pointsAt, symbol).toBe(symbol);
    }
  });
  for (const up of [true, false])
    test(`water is built from the wall, and then falls, ${up ? "upright" : "on its side"}`, async () => {
      const p = play(up, false, 1);
      p.go(0.4, -21);
      expect(p.task).toMatchObject({ name: "להרכיב מים", act: "take", ready: true });
      // Nothing is said about what water is made of.
      expect(p.task?.text).not.toMatch(/חמצן|מימן/);
      expect(p.joins.lit).toEqual([]);
      p.go(...before("O"));
      p.joins.act();
      p.go(...before("H"));
      p.joins.act();
      p.wait(1.2);
      p.joins.act();
      p.wait(1.2);
      // Only what was taken is lit, and no carbon.
      expect(p.joins.lit).toEqual(["O", "H"]);
      p.go(...MEET);
      expect(p.task).toMatchObject({ act: "bond", ready: true });
      p.joins.act();
      p.wait(1.4);
      expect(p.task?.name).toBe("H₂O");
      expect(p.joins.made()).toMatchObject([{ name: "water" }]);
      await vi.waitFor(() => expect(p.joins.over.getObjectByName("fall")).toBeDefined());
      p.wait(5);
      expect(p.task?.name).toBe("מים!");
      // It is over by itself, and the next one comes.
      p.wait(12);
      expect(p.task?.name).toBe("להפוך את המים לקרח");
    });
  test("a hand that is still free is seen and said, and nothing is lost", () => {
    const p = play(true, false, 1);
    p.go(...before("O"));
    p.joins.act();
    p.go(...MEET);
    p.joins.act();
    p.wait(1.5);
    expect(p.task).toMatchObject({ name: "עוד לא מים", ready: false, asks: { missed: true } });
    expect(p.task?.text).toContain("לחמצן נשארו שתי ידיים פנויות");
    p.wait(5);
    expect(p.joins.lit).toEqual(["O"]);
    for (let i = 0; i < 2; i++) {
      p.go(...before("H"));
      p.joins.act();
    }
    p.go(...MEET);
    p.joins.act();
    p.wait(1.5);
    expect(p.task?.name).toBe("H₂O");
  });
  test("what doesn't fit goes back to the wall, and the rest stays", () => {
    const p = play(true, false, 1);
    for (const k of ["Au", "H"]) {
      p.go(...before(k));
      p.joins.act();
    }
    p.go(...MEET);
    p.joins.act();
    p.wait(1.5);
    expect(p.task?.name).toBe("אין יד פנויה לזהב");
    p.wait(5);
    expect(p.joins.lit).toEqual(["H"]);
  });
  test("one can leave in every state, and comes back to what was taken", () => {
    const p = play(true, false, 1);
    p.go(...before("O"));
    p.joins.act();
    p.go(0, 10, 1.2);
    expect(p.task).toBeNull();
    expect(p.joins.look).toBe(0);
    p.go(...MEET);
    expect(p.joins.lit).toEqual(["O"]);
    p.joins.act();
    p.wait(0.4);
    p.go(0, 10, 1.2);
    expect(p.task).toBeNull();
    p.go(...MEET);
    expect(p.task).toMatchObject({ act: "bond", ready: true });
  });
  test("the help says how one reads the formula, and never what is missing", () => {
    const p = play(true, false, 1);
    p.go(0.4, -21);
    p.joins.hint();
    p.wait(0.1);
    expect(p.task?.text).toContain("H₂O");
    p.joins.hint();
    p.joins.hint();
    p.wait(0.1);
    expect(p.task).toMatchObject({ asks: { hints: 2, more: false, example: true } });
    for (const said of ["חמצן", "מימן", "שני", "2"]) expect(p.task?.text).not.toContain(said);
    // Another molecule is read instead, and what was taken is still there after it.
    p.go(...before("O"));
    p.joins.act();
    p.joins.example("open");
    for (let step = 0; step < 3; step++) {
      p.wait(0.1);
      expect(p.task?.example).toEqual({ step, of: 3 });
      p.joins.act();
    }
    p.wait(0.1);
    expect(p.task?.example).toBeUndefined();
    expect(p.joins.lit).toEqual(["O"]);
  });
  test("an example is another molecule, and its numbers aren't those of one's own", () => {
    for (const goal of goals)
      for (let turn = 0; turn < 5; turn++) {
        const like = readLike(goal, turn);
        expect(like.formula).not.toBe(goal.name);
        const own = [goal.middle, ...goal.parts.map((p) => p.atom)];
        for (const { name, many } of like.of)
          expect(own.filter((a) => atoms[a].name === name).length, `${goal.id} ${like.name}`).not.toBe(many);
        expect(readSteps(like)).toHaveLength(3);
        for (const text of reads(goal)) for (const a of own) expect(text).not.toContain(atoms[a].name);
      }
  });
  test("whoever asked for less motion gets the same steps", () => {
    const p = play(true, true, 1);
    for (const k of ["H", "O", "H"]) {
      p.go(...before(k));
      p.joins.act();
    }
    p.go(...MEET);
    p.joins.act();
    p.wait(0.2);
    expect(p.task?.name).toBe("H₂O");
  });
});

const COLD = [-3.72, -26.8469] as const;
const WARM = [-0.93, -26.3099] as const;
describe("the same water, colder and warmer", () => {
  test("a slice of ice: every two neighbours share one hydrogen, and stand as far apart as in truth", () => {
    expect(slab).toHaveLength(13);
    expect(bonds).toHaveLength(15);
    const at = slab.map((p) => new T.Vector3(...p.at));
    const given = slab.map(() => 0);
    for (const [i, j] of bonds) {
      const [a, b] = [at[i] as T.Vector3, at[j] as T.Vector3];
      expect(a.distanceTo(b)).toBeCloseTo(APART, 6);
      const looks = (from: number, to: T.Vector3) =>
        slab[from]?.hands.filter((h) => new T.Vector3(...h).angleTo(to) < 0.01).length ?? 0;
      const there = looks(i, b.clone().sub(a));
      const back = looks(j, a.clone().sub(b));
      expect(there + back, `${i}-${j}`).toBe(1);
      given[there ? j : i] = (given[there ? j : i] ?? 0) + 1;
    }
    expect(Math.max(...given)).toBeLessThanOrEqual(2);
    for (const { hands } of slab) {
      const [a, b] = hands.map((h) => new T.Vector3(...h));
      expect(((a?.angleTo(b ?? a) ?? 0) * 180) / Math.PI).toBeCloseTo(109.47, 1);
    }
  });
  for (const up of [true, false])
    test(`cold makes ice of it, and heat makes vapour, ${up ? "upright" : "on its side"}`, () => {
      const p = play(up, false, 2);
      p.go(0.4, -21);
      expect(p.task).toMatchObject({ name: "להפוך את המים לקרח", act: "cold", ready: false });
      p.go(...COLD);
      expect(p.task?.ready).toBe(true);
      p.joins.act();
      // No more balls than the glass draws in one go.
      let most = 0;
      for (let i = 0; i < 45; i++) {
        const { list, dots } = p.wait(0.1);
        most = Math.max(most, list.length * 3 + dots.length);
      }
      expect(most).toBeLessThanOrEqual(110);
      expect(p.task).toMatchObject({ name: "קרח!", ready: false });
      p.wait(6);
      expect(p.task).toMatchObject({ name: "להפוך את הקרח לאדים", ready: false });
      p.go(...WARM);
      expect(p.task).toMatchObject({ act: "heat", ready: true });
      p.joins.act();
      p.wait(3);
      expect(p.task).toMatchObject({ text: "שוב מים. עוד קצת חום.", ready: true });
      p.joins.act();
      p.wait(4.5);
      expect(p.task?.name).toBe("אדים!");
      expect(p.heard).toEqual(["throw", "right", "throw", "throw", "right"]);
      // Whoever has seen it walks off, and the next one waits.
      p.go(0, 10, 1.5);
      p.go(-1.7, -20);
      expect(p.task?.name).toBe("להרכיב פחמן דו-חמצני");
    });
  test("whoever sends heat first sees vapour, and the cold brings it back", () => {
    const p = play(true, false, 2);
    p.go(...WARM);
    p.joins.act();
    p.wait(4.5);
    expect(p.task).toMatchObject({ name: "להפוך את המים לקרח", text: "נוצרו אדים. הקור מחזיר אותם למים." });
    p.go(...COLD);
    p.joins.act();
    p.wait(3);
    p.joins.act();
    p.wait(4.5);
    expect(p.task?.name).toBe("קרח!");
  });
  test("the help says what cold does and where one stands, and one can leave in the middle", () => {
    const p = play(true, false, 2);
    p.go(0.4, -21);
    p.joins.hint();
    p.wait(0.1);
    expect(p.task).toMatchObject({
      text: "קור מאט את המולקולות. נעמדים על האבן הכחולה.",
      asks: { hints: 1 },
    });
    p.go(...COLD);
    p.joins.act();
    p.wait(1.5);
    p.go(0, 10, 1.2);
    expect(p.task).toBeNull();
    expect(p.joins.look).toBe(0);
    p.go(...COLD);
    expect(p.task).toMatchObject({ name: "להפוך את המים לקרח", ready: true });
  });
  test("whoever asked for less motion sees the same", () => {
    const p = play(true, true, 2);
    p.go(...COLD);
    p.joins.act();
    p.wait(0.2);
    expect(p.task?.name).toBe("קרח!");
    p.go(...WARM, 6.5);
    p.joins.act();
    p.wait(0.2);
    p.joins.act();
    p.wait(0.2);
    expect(p.task?.name).toBe("אדים!");
  });
});

const GATE = [9.3, 18.256] as const;
/** What goes along with somebody. The atoms on the stones are forms of their own. */
const along = (list: readonly { shape: unknown }[]) =>
  list.map((m) => m.shape).filter((s) => s === "oxygen" || s === "water");
describe("oxygen and water are brought to the iron", () => {
  test("oxygen is built and kept, then water, and one hears where to go with them", () => {
    const p = play(true, false, 4);
    for (const what of ["O₂", "H₂O"]) {
      for (const k of what === "O₂" ? ["O", "O"] : ["O", "H", "H"]) {
        p.go(...before(k));
        p.joins.act();
      }
      // The oxygen goes along while the water is built.
      expect(along(p.wait(0.1).list)).toEqual(what === "O₂" ? [] : ["oxygen"]);
      p.go(...MEET);
      p.joins.act();
      p.wait(1.5);
      expect(p.task?.name).toBe(what);
      p.wait(2);
      p.go(0.4, -21);
    }
    expect(p.task).toMatchObject({ name: "להחליד את הברזל", ready: false });
    expect(p.task?.text).toContain("ליד הבריכה");
    // Both of them go along, all over the street.
    const { list, tags } = p.go(0, 0);
    expect(along(list)).toEqual(["oxygen", "water"]);
    expect(tags.filter((t) => t.show > 0.01).map((t) => t.name)).toEqual(["oxygen", "water"]);
    expect(p.task).toBeNull();
    expect(p.joins.gate).toBeNull();
  });
  for (const calm of [false, true])
    test(`at the gate all three meet, and it stays until one goes${calm ? ", with less motion" : ""}`, () => {
      const p = play(true, calm, 6);
      p.go(8.4, 11);
      expect(p.task).toMatchObject({ name: "להחליד את הברזל", act: "bring", ready: false });
      p.go(...GATE);
      expect(p.task?.ready).toBe(true);
      expect(p.joins.gate).toBe(1.7);
      p.joins.act();
      p.wait(calm ? 0.2 : 7.5);
      expect(p.task).toMatchObject({ name: "חלודה!", ready: false });
      expect(p.heard).toEqual(["throw", "right"]);
      p.wait(6);
      // The words make room for the explanation of the street, and the gate stays as it is.
      expect(p.task).toBeNull();
      expect(p.joins.gate).toBe(14.9);
      p.go(0, 0);
      expect(p.joins.gate).toBeNull();
      // It went on to the next one, and nothing goes along any more.
      expect(along(p.wait(0.1).list)).toEqual([]);
    });
  test("whoever leaves before the press still has them", () => {
    const p = play(true, false, 6);
    p.go(...GATE);
    expect(along(p.go(0, 0).list)).toHaveLength(2);
    expect(p.joins.look).toBe(0);
  });
});

describe("ice", () => {
  test("the ring is a slice of true ice", () => {
    const at = ring.map((r) => new T.Vector3(...r.at));
    at.forEach((p, i) => {
      const [a, b] = [at[(i + 1) % 6] ?? p, at[(i + 5) % 6] ?? p];
      // 2.76 ångström from oxygen to oxygen, in bonds of 0.957.
      expect(p.distanceTo(a) * 0.957).toBeCloseTo(2.76, 6);
      const angle = (q: T.Vector3, r: T.Vector3) => (q.angleTo(r) * 180) / Math.PI;
      expect(angle(a.clone().sub(p), b.clone().sub(p))).toBeCloseTo(109.47, 1);
      expect(angle(a.clone().sub(p), new T.Vector3().fromArray(ring[i]?.out ?? []))).toBeCloseTo(109.47, 1);
    });
  });
  for (const [up, x, z] of [
    [true, 0.93, 4.8325],
    [false, -0.93, 5.9063],
  ] as const)
    test(`cold makes ice, and it thaws again, ${up ? "upright" : "on its side"}`, () => {
      const p = play(up);
      p.go(1.6, 5.2, 0.5);
      expect(p.task).toMatchObject({ name: "להקפיא מים", act: "cold" });
      p.go(x, z);
      p.joins.act();
      p.wait(4.6);
      expect(p.task).toMatchObject({ name: "קרח", act: "thaw", ready: true });
      p.joins.act();
      p.wait(2.4);
      expect(p.task).toMatchObject({ name: "להקפיא מים", act: "cold", ready: true });
    });
});

describe("two proteins", () => {
  test("the chains are there whole", () => {
    for (const which of [0, 1] as const) {
      const g = chain(which, true);
      const p = g.getAttribute("position").array;
      expect(p.length / 3).toBeGreaterThan(4000);
      expect([...p].every(Number.isFinite)).toBe(true);
      expect(Math.max(...(g.index?.array ?? [0]))).toBeLessThan(p.length / 3);
      // A phone draws both of them in one picture.
      expect((g.index?.count ?? 0) / 3).toBeLessThan(26_000);
    }
  });
  test("they come together and apart", () => {
    const p = play(true);
    p.go(-0.93, -11.2757);
    expect(p.task).toMatchObject({ name: "לחבר שני חלבונים", ready: true });
    p.joins.act();
    p.wait(3);
    expect(p.task).toMatchObject({ name: "הם נכנסים זה לזה", act: "part" });
    p.joins.act();
    p.wait(2.2);
    expect(p.task).toMatchObject({ act: "join", ready: true });
  });
});

test("whoever runs down the street past the ice and the proteins keeps their camera, and who stops there gets it", () => {
  const p = play(true);
  for (let z = 12; z > -18; z -= 5.6 / 30) p.go(0.6, z, 1 / 30);
  expect(p.task).toBeNull();
  expect(p.joins.look).toBe(0);
  p.go(0.6, 4.6, 1);
  expect(p.task?.name).toBe("להקפיא מים");
});
test("whoever asked for less motion gets the same steps", () => {
  const p = play(true, true);
  p.go(0.93, 4.8325);
  p.joins.act();
  p.wait(1.2);
  expect(p.task?.name).toBe("קרח");
});
test("every stone is one of the street's own, and one can stand on it", async () => {
  const file = placeById("chemistry")?.file ?? "";
  vi.stubGlobal(
    "fetch",
    async (url: string) => new Response(await readFile(new URL(url, "file:///").pathname.slice(1))),
  );
  const { place } = await readPlace(file, () => {}, new AbortController().signal);
  vi.unstubAllGlobals();
  for (const [x, z] of [
    H.up,
    H.wide,
    O,
    C.up,
    C.wide,
    MEET,
    [0.93, 4.8325],
    [-0.93, 5.9063],
    [-0.93, -11.2757],
    [-1.86, -9.6648],
  ] as [number, number][]) {
    const [a, b] = stand(place.walk, x, z);
    expect(Math.hypot(a - x, b - z), `${x}, ${z}`).toBeLessThan(0.01);
    const o = Math.abs(x / 1.86 - Math.round(x / 1.86)) < 0.01 ? 0 : 0.5;
    const n = -z / (0.62 * Math.sqrt(3)) - o;
    expect(Math.abs(n - Math.round(n)), `${x}, ${z}`).toBeLessThan(0.01);
  }
});
