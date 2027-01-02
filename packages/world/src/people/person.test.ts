import * as T from "three";
import { describe, expect, it } from "vitest";
import { blowsAt, Life } from "./life";
import { bodyAt, Person, type Pose, partAt } from "./person";
import { type At, type Joint, type Rig, rigs, type Who } from "./rigs";

const still: Pose = { turn: 0, nod: 0, lean: 0, lid: 0, look: [0, 0], breath: 0, weight: 0, joints: {} };
const most: Pose = {
  turn: 1,
  nod: -1,
  lean: 0.05,
  lid: 1,
  look: [1, -1],
  breath: 1,
  weight: 1.1,
  joints: { shoulder: -0.9, elbow: -1.6, wrist: 0.9, other: -0.2, chisel: 0.05 },
};
const all = Object.entries(rigs) as [Who, Rig][];
const far = (a: readonly number[], b: readonly number[]) =>
  Math.hypot((a[0] as number) - (b[0] as number), (a[1] as number) - (b[1] as number));

describe.each(all)("the %s", (who, rig) => {
  const [wide, high] = rig.size;
  it("stands as they were painted, when nothing moves", () => {
    for (let y = 0; y <= high; y += 40)
      for (let x = 0; x <= wide; x += 40) expect(far(bodyAt(rig, still, [x, y]), [x, y])).toBeLessThan(1e-9);
  });
  it("keeps the feet where they are", () => {
    for (let x = 0; x <= wide; x += 20)
      expect(far(bodyAt(rig, most, [x, high - 4]), [x, high - 4])).toBeLessThan(1);
  });
  it("turns the head with a face that has depth: its middle goes further than its edge", () => {
    const { at, half } = rig.head;
    const goes = (x: number) => bodyAt(rig, { ...still, turn: 1 }, [x, at[1]])[0] - x;
    expect(goes(at[0])).toBeGreaterThan(goes(at[0] + half[0] * 0.95) + 3);
  });
  it("tears nowhere", () => {
    const near = (f: (p: At) => readonly number[], x: number, y: number) => {
      const a = f([x, y]);
      expect(far(a, f([x + 4, y]))).toBeLessThan(10);
      expect(far(a, f([x, y + 4]))).toBeLessThan(10);
    };
    for (let y = 0; y < high; y += 8)
      for (let x = 0; x < wide; x += 8) near((p) => bodyAt(rig, most, p), x, y);
    // An arm bends softly too, also over its joints.
    for (const part of rig.parts) {
      if (part.joints.length < 2) continue;
      const [x0, y0, x1, y1] = part.from;
      const { at, along } = part.joints.at(-1) as Joint;
      for (let y = y0; y < y1; y += 8)
        for (let x = x0; x < x1; x += 8) {
          // Only where there is an arm: no more than half of its width from the line through the joint.
          const across = (x - at[0]) * along[1] - (y - at[1]) * along[0];
          if (Math.abs(across) < 40) near((p) => partAt(rig, most, part, p), x, y);
        }
    }
  });
  it("has all its parts on the sheet", () => {
    for (const { from, at } of rig.parts) {
      expect(at[0] + from[2] - from[0]).toBeLessThanOrEqual(rig.sheet[0]);
      expect(at[1] + from[3] - from[1]).toBeLessThanOrEqual(rig.sheet[1]);
    }
  });
  it("lives: breathes, blinks, and nothing of it jumps", () => {
    const p = new Person(who, new T.Texture(), new T.Color(1, 1, 1));
    const life = new Life(who, p);
    const at = p.mesh.geometry.getAttribute("position") as T.BufferAttribute;
    let was: Float32Array | null = null;
    let [shut, breath, most] = [0, 0, 0];
    for (let i = 0; i < 60 * 24; i++) {
      life.step(1 / 60, i / 60, { child: [1.2, 1.6], works: i < 900 || i > 1100, to: "child" }, false);
      const now = Float32Array.from(at.array);
      if (was) for (let k = 0; k < now.length; k++) most = Math.max(most, Math.abs((now[k] as number) - (was[k] as number))); // biome-ignore format: one line
      was = now;
      shut = Math.max(shut, p.pose.lid);
      breath = Math.max(breath, p.pose.breath);
    }
    expect(shut).toBeGreaterThan(0.95);
    expect(breath).toBeGreaterThan(0.95);
    // The mallet is the quickest: it comes down in a seventh of a second, a few centimetres in each picture.
    expect(most).toBeLessThan(0.08);
    p.dispose();
  });
  it("stands still for whoever asked for less", () => {
    const p = new Person(who, new T.Texture(), new T.Color(1, 1, 1));
    const life = new Life(who, p);
    const around = { child: [1, 1] as const, works: true, to: "child" as const };
    life.step(1 / 60, 3, around, true);
    const before = JSON.stringify(p.pose);
    life.step(1 / 60, 7.7, around, true);
    expect(JSON.stringify(p.pose)).toBe(before);
    p.dispose();
  });
});

describe("the man who cuts paper", () => {
  it("strikes two to four times, and the mallet then lies on his chisel", () => {
    for (let r = 0; r < 30; r++) {
      const many = blowsAt(r).length;
      expect(many).toBeGreaterThanOrEqual(2);
      expect(many).toBeLessThanOrEqual(4);
    }
    const p = new Person("craftsman", new T.Texture(), new T.Color(1, 1, 1));
    const life = new Life("craftsman", p);
    const rig = rigs.craftsman;
    const hand = rig.parts.find((q) => q.joints.some((j) => j.name === "wrist")) as Rig["parts"][number];
    const face: At = [135, 660];
    const top: At = [432, 292];
    let [hits, was] = [0, 99];
    for (let i = 0; i < 60 * 12; i++) {
      life.step(1 / 60, i / 60, { child: [1.2, 1.6], works: true, to: "child" }, false);
      const { since } = life.work;
      if (since < was && since < 0.02) {
        hits++;
        const [x, y] = partAt(rig, p.pose, hand, face);
        const [a, b] = bodyAt(rig, p.pose, top);
        expect(Math.hypot(x - a, y - b)).toBeLessThan(22);
      }
      was = since;
    }
    expect(hits).toBeGreaterThanOrEqual(4);
    p.dispose();
  });
});
