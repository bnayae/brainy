import { existsSync, readFileSync, statSync } from "node:fs";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { movedBy, type Ready, readyWays } from "../ways";
import { COMES } from "../ways/way";
import { type Crossing, farFrom, REACH, seenFrom, wayInto } from "./crossings";
import { type GateSpot, type PlaceData, readPlace } from "./data";
import { BEFORE, crossingsOf } from "./gates";
import { places, secrets, titles, views, waysFrom } from "./places";
import {
  BODY,
  camera,
  clear,
  type Eye,
  eyeAt,
  follow,
  height,
  hides,
  round,
  stand,
  steer,
  type Walk,
} from "./walk";
import { OnFoot, wayTo } from "./way";

const path = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
// A whole place is walked, metre by metre, and a busy machine takes its time.
vi.setConfig({ testTimeout: 40_000 });
const G = 0.2;
const QUARTERS = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2);

/** What one doesn't get to from every side, because it stands at a wall. */
const walls: string[] = [];
describe.each([...places, ...secrets].map((p) => [p.id, p] as const))("%s", (id, place) => {
  let data: PlaceData;
  let sheets: Set<string>;
  let walk: Walk;
  /** The gates that are something else than a ring: one waits before them, and nobody runs into them. */
  let ways: Ready[];
  const wayOf = (g: GateSpot) => ways.find((w) => w.to === g.to);
  /** Where one stands before a gate. */
  const before = (g: GateSpot): [number, number] => {
    const [s, c] = [Math.sin(g.turn), Math.cos(g.turn)];
    const [aside, ahead] = wayOf(g)?.kind.stand ?? [0, BEFORE];
    return [g.x + s * ahead + c * aside, g.z + c * ahead - s * aside];
  };
  const crossings = (): Crossing[] => crossingsOf(data.gates, place.lying, ways);
  /** Every spot on the ground that can be reached on foot from where the player starts. */
  let seen: [number, number][];
  const free = (x: number, z: number) => {
    const [a, b] = stand(walk, x, z);
    return Math.hypot(a - x, b - z) < 1e-6;
  };
  // A large place is looked at in as many spots as a small one, further apart.
  const some = (n: number) => {
    const step = Math.max(n, Math.floor(seen.length / 400));
    return seen.filter((_, i) => i % step === 0);
  };
  beforeAll(async () => {
    vi.stubGlobal("fetch", async () => new Response(readFileSync(path(place.file))));
    ways = readyWays(id);
    const read = await readPlace(place.file, () => {}, new AbortController().signal, [], movedBy(ways));
    vi.unstubAllGlobals();
    data = read.place;
    sheets = new Set(read.parts.map((p) => p.sheet));
    walk = data.walk;
    const found = new Map<string, [number, number]>();
    const todo: [number, number][] = [[Math.round(data.start[0] / G), Math.round(data.start[1] / G)]];
    for (let at = todo.pop(); at; at = todo.pop()) {
      const [i, j] = at;
      const key = `${i},${j}`;
      if (found.has(key) || !free(i * G, j * G)) continue;
      found.set(key, [i * G, j * G]);
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    seen = [...found.values()];
  });

  test("everything it is made of is there, and as heavy as it says", () => {
    const files = [place.file, ...(place.body ? [place.body] : []), ...Object.values(place.pictures)].map(
      path,
    );
    for (const f of files) expect(existsSync(f), f).toBe(true);
    const all = files.reduce((n, f) => n + statSync(f).size, 0);
    expect(Math.abs(all - place.size) / all).toBeLessThan(0.08);
    expect(all).toBeLessThan(3_300_000);
    for (const s of sheets) expect(Object.keys(place.pictures)).toContain(s);
  });
  test("who comes out of a gate has room, and so has the camera behind", () => {
    for (const g of data.gates) {
      const [s, c] = [Math.sin(g.turn), Math.cos(g.turn)];
      const way = wayOf(g);
      const [out, back] = way ? [way.kind.out ?? COMES, 6] : [4.7, 4.4];
      const [x, z] = [g.x + s * out, g.z + c * out];
      const [a, b] = stand(walk, x, z);
      expect(Math.hypot(a - x, b - z), g.to).toBeLessThan(0.01);
      const y = height(walk, x, z);
      for (let d = 0; d < back; d += 0.1)
        expect(clear(walk, x - s * d, y + 1.7 + d * 0.16, z - c * d), g.to).toBe(true);
    }
  });
  test("a gate that leads to something that isn't ready doesn't stand there at all", async () => {
    vi.stubGlobal("fetch", async () => new Response(readFileSync(path(place.file))));
    const read = await readPlace(place.file, () => {}, new AbortController().signal, waysFrom(id));
    vi.unstubAllGlobals();
    expect(read.place.gates).toEqual([]);
    for (const p of read.parts)
      if (p.name === "gate" || p.name.startsWith("sign-to-")) expect(p.spots).toEqual([]);
    for (const g of data.gates.filter((g) => !wayOf(g)))
      expect(stand(read.place.walk, g.x, g.z)).toEqual([g.x, g.z]);
  });
  test("the sign of a ring hangs on both of its faces, and the ring hides none of it", async () => {
    vi.stubGlobal("fetch", async () => new Response(readFileSync(path(place.file))));
    const { place: read, parts } = await readPlace(place.file, () => {}, new AbortController().signal);
    vi.unstubAllGlobals();
    const deepest = (xyz: Float32Array) => xyz.reduce((d, v, i) => (i % 3 === 2 ? Math.max(d, v) : d), 0);
    const ring = parts.find((p) => p.name === "gate");
    const deep = ring ? deepest(ring.xyz) : 0;
    for (const g of read.gates) {
      const signs = parts.filter((p) => p.name === `sign-to-${g.to}`);
      // What lies on the ground has no sign.
      if (!signs.length) continue;
      const out = signs.map(({ spots, xyz }) => {
        const [x = 0, , z = 0] = spots[0] ?? [];
        const far = (x - g.x) * Math.sin(g.turn) + (z - g.z) * Math.cos(g.turn);
        return far - Math.sign(far) * deepest(xyz);
      });
      expect(out.length, g.to).toBe(2);
      expect(out[0], g.to).toBeCloseTo(deep, 2);
      expect(out[1], g.to).toBeCloseTo(-deep, 2);
      for (const s of signs) expect(s.single, g.to).toBe(true);
    }
  });
  test("its gates are the ways out of it, and each one has a picture and a name", () => {
    // But for the secret ones, which nobody is told of.
    const hidden = secrets.filter((s) => s.from === id).map((s) => s.id);
    expect(data.gates.map((g) => g.to).sort()).toEqual([...waysFrom(id), ...hidden].sort());
    for (const g of data.gates) {
      expect(titles[g.to]).toBeTruthy();
      expect(existsSync(path(views[g.to] ?? "none"))).toBe(true);
    }
  });
  test("one walks to the circle of every gate, stands in it, and runs from it into the gate", () => {
    for (const g of data.gates) {
      const [s, c] = [Math.sin(g.turn), Math.cos(g.turn)];
      let [x, z] = before(g);
      expect(free(x, z), g.to).toBe(true);
      expect(seen.some(([a, b]) => Math.hypot(a - x, b - z) < 0.3)).toBe(true);
      if (wayOf(g)) continue;
      for (let i = 0; i < 60; i++) [x, z] = stand(walk, x - s * 0.12, z - c * 0.12);
      const ahead = (x - g.x) * s + (z - g.z) * c;
      // What lies on the ground stops nobody: one is on it.
      if (g.lies) {
        expect(ahead).toBeLessThan(0);
        continue;
      }
      expect(ahead).toBeGreaterThan(0);
      expect(ahead).toBeLessThan(0.75);
    }
  });
  test("from everywhere one runs by oneself to every gate and into it, round what stands there", () => {
    const dt = 1 / 30;
    for (const [i, g] of data.gates.entries()) {
      const [s, c] = [Math.sin(g.turn), Math.cos(g.turn)];
      const step = Math.max(1, Math.floor(seen.length / 14));
      const from = [data.start, ...seen.filter((_, k) => k % step === (i * 7) % step)];
      for (const [px, pz] of from) {
        const where = `${px.toFixed(1)}, ${pz.toFixed(1)} to ${g.to}`;
        const spot = before(g);
        const way = wayTo(walk, [px, pz], spot);
        expect(way, where).not.toBeNull();
        const trip = new OnFoot(g.to, wayOf(g) ? (way ?? []) : [...(way ?? []), [g.x, g.z]]);
        let [x, z, turn, speed, long] = [px, pz, 0, 0, 0];
        for (let n = 0; n < 1500; n++) {
          const go = trip.next(x, z, turn, dt);
          expect(go, `stuck at ${x.toFixed(1)}, ${z.toFixed(1)} from ${where}`).not.toBeNull();
          if (!go) break;
          if (wayOf(g) && Math.hypot(x - spot[0], z - spot[1]) < 0.4) break;
          speed += (1.7 + ((5.4 - 1.7) * (go.much - 0.25)) / 0.75 - speed) * (1 - Math.exp(-dt * 7));
          const off = Math.atan2(Math.sin(go.way - turn), Math.cos(go.way - turn));
          turn += Math.min(7, Math.max(-7, off * 9)) * dt;
          const [a, b] = stand(walk, x + Math.sin(turn) * speed * dt, z + Math.cos(turn) * speed * dt);
          long += Math.hypot(a - x, b - z);
          [x, z] = [a, b];
          const ahead = (x - g.x) * s + (z - g.z) * c;
          if (!wayOf(g) && ahead > 0 && ahead < 0.75 && Math.abs((x - g.x) * c - (z - g.z) * s) < 1.1) break;
        }
        const [ex, ez] = wayOf(g) ? spot : [g.x, g.z];
        expect(Math.hypot(x - ex, z - ez), where).toBeLessThan(1.4);
        // The way isn't much longer than it has to be: at most round the whole place once.
        const [x0, x1, z0, z1] = walk.room;
        expect(long, where).toBeLessThan(1.6 * (x1 - x0 + z1 - z0));
      }
    }
  });
  test("from wherever one is at a crossing, on whatever side, the door leads into it", () => {
    const dt = 1 / 30;
    for (const c of crossings()) {
      const g = data.gates.find((g) => g.to === c.to) as GateSpot;
      const near = seen.filter(([x, z]) => farFrom(c, x, z) < (c.reach ?? REACH));
      expect(near.length, c.to).toBeGreaterThan(10);
      const sides = new Set<string>();
      const step = Math.max(1, Math.floor(near.length / 24));
      for (const [px, pz] of near.filter((_, i) => i % step === 0)) {
        const where = `${px.toFixed(1)}, ${pz.toFixed(1)} to ${c.to}`;
        const [a, b] = seenFrom(c, px, pz);
        const beside = Math.abs(a) - c.wide > Math.abs(b) - c.deep;
        sides.add(beside ? (a > 0 ? "right" : "left") : b > 0 ? "front" : "back");
        const wait = wayOf(g) ? before(g) : null;
        const by = wayInto(walk, c, [px, pz], wait);
        expect(by, where).not.toBeNull();
        const end = by?.at(-1) as [number, number];
        const trip = new OnFoot(c.to, by ?? []);
        let [x, z, turn, long] = [px, pz, 0, 0];
        for (let n = 0; n < 600; n++) {
          const go = trip.next(x, z, turn, dt);
          expect(go, `stuck at ${x.toFixed(1)}, ${z.toFixed(1)} from ${where}`).not.toBeNull();
          if (!go || Math.hypot(x - end[0], z - end[1]) < 0.4) break;
          const [p, q] = seenFrom(g, x, z);
          if (!wait && !g.lies && Math.abs(q) < 0.75 && Math.abs(p) < 1.1) break;
          const off = Math.atan2(Math.sin(go.way - turn), Math.cos(go.way - turn));
          turn += Math.min(7, Math.max(-7, off * 9)) * dt;
          const speed = 1.7 + ((5.4 - 1.7) * (go.much - 0.25)) / 0.75;
          const [u, v] = stand(walk, x + Math.sin(turn) * speed * dt, z + Math.cos(turn) * speed * dt);
          long += Math.hypot(u - x, v - z);
          [x, z] = [u, v];
        }
        expect(Math.hypot(x - end[0], z - end[1]), where).toBeLessThan(1.35);
        // It is right there: nobody is led through half of the street.
        expect(long, where).toBeLessThan(18 + 2 * Math.max(c.wide, c.deep));
      }
      // Whatever stands freely is open on all four sides.
      if (sides.size < 4) walls.push(`${id} ${c.to}: ${[...sides].sort().join(" ")}`);
    }
  });
  test("nobody ends up inside anything", () => {
    const [x0, x1, z0, z1] = walk.room;
    const room = Math.min(...seen.map(([x, z]) => Math.min(x - x0, x1 - x, z - z0, z1 - z)));
    expect(room).toBeGreaterThan(BODY - 1e-6);
    for (const [x, z] of [...walk.boxes, ...walk.posts]) expect(free(x, z)).toBe(false);
    for (const [x, z] of some(5)) {
      // Next to an umbrella one may touch the air around it, which is only for the camera.
      const low = walk.solids
        .filter((q) => q[5] < 1)
        .map(([a, b, t, w, d, from, to]): Walk["solids"][number] => [a, b, t, w - 0.05, d - 0.05, from, to]);
      const open = { ...walk, room: [-1e3, 1e3, -1e3, 1e3] as Walk["room"], solids: low };
      expect(clear(open, x, height(walk, x, z) + 1.55, z), `${x}, ${z}`).toBe(true);
    }
  });
  test("steps and bridges can be climbed, and end where they began", () => {
    for (const [x0, x1, z0, z1, rise] of walk.arches ?? []) {
      const z = (z0 + z1) / 2;
      expect(height(walk, (x0 + x1) / 2, z)).toBeGreaterThan(rise * 0.9);
      expect(Math.max(height(walk, x0 + 0.05, z), height(walk, x1 - 0.05, z))).toBeLessThan(0.3);
      for (let x = x0 + 0.1; x < x1; x += 0.2) expect(free(Math.round(x / G) * G, z)).toBe(true);
    }
  });
  test("the camera is never in anything, and finds room to show the player", () => {
    let near = 0;
    let n = 0;
    const inside: string[] = [];
    for (const [x, z] of some(23)) {
      const y = height(walk, x, z);
      const under = walk.solids.filter((q) => !clear({ ...walk, solids: [q] }, x, y + 1.55, z));
      for (let a = 0; a < 6.28; a += 0.785) {
        n++;
        if (camera(walk, x, y, z, a + round(walk, x, y, z, a, 0.02, 5.2), 0.02, 5.2) < 1.2) near++;
        for (const pitch of [-0.3, 0.35]) {
          const d = camera(walk, x, y, z, a, pitch, 6);
          const e = eyeAt(walk, x, y, z, a, pitch, d);
          if (d >= 0.1 && !clear(walk, ...e, under)) inside.push(`${x} ${z} ${a} ${pitch}`);
        }
      }
    }
    expect(inside).toEqual([]);
    expect(near / n).toBeLessThan(0.004);
  });
  test("the camera is never close for long: at a wall, in a corner, and while one looks around", () => {
    const [x0, x1, z0, z1] = walk.room;
    const dt = 1 / 30;
    const close: string[] = [];
    const look = (near: number, eye: Eye, x: number, z: number) => {
      const now = eye.back < 1 ? near + dt : 0;
      if (now >= 0.75) close.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
      return now;
    };
    const spots = [x0, x1].flatMap((x) => [z0, z1].map((z) => [x, z] as const));
    for (const [px, pz] of spots)
      for (const speed of [1.6, -1.6, 4.8]) {
        const [x, z] = stand(walk, px, pz);
        const y = height(walk, x, z);
        const eye: Eye = { back: 5.2, aside: 0, goal: 0 };
        let near = 0;
        for (let i = 0; i < 260; i++) {
          follow(walk, eye, x, y, z, (Math.max(0, i - 30) / 30) * speed, 0.02, 5.98, dt);
          if (i > 30) near = look(near, eye, x, z);
        }
      }
    for (const way of QUARTERS)
      for (const turn of [...QUARTERS, 0.6]) {
        const eye: Eye = { back: 5.2, aside: 0, goal: 0 };
        let [x, z] = data.start;
        let near = 0;
        let lift = height(walk, x, z);
        for (let i = 0; i < 420; i++) {
          const to = steer(eye, Math.sin(way), -Math.cos(way), data.start[2] + turn);
          [x, z] = stand(walk, x + Math.sin(to) * 5.4 * dt, z + Math.cos(to) * 5.4 * dt);
          lift += (height(walk, x, z) - lift) * (1 - Math.exp(-dt * 14));
          follow(walk, eye, x, lift, z, data.start[2] + turn, 0.02, 5.98, dt);
          near = look(near, eye, x, z);
        }
      }
    expect(close).toEqual([]);
  });
  test("on a bridge the camera stays over it, both ways, and never jumps", () => {
    const dt = 1 / 30;
    for (const [x0, x1, z0, z1, rise, base] of walk.arches ?? []) {
      const deck = (x: number, z: number) =>
        x > x0 && x < x1 && z > z0 && z < z1
          ? base + rise * Math.sin((Math.PI * (x - x0)) / (x1 - x0)) ** 0.8
          : 0;
      for (const way of [1, -1])
        for (const pitch of [-0.55, -0.2, 0.02, 0.4]) {
          const yaw = -way * (Math.PI / 2);
          const eye: Eye = { back: 5.2, aside: 0, goal: 0 };
          const goal = way > 0 ? x1 : x0;
          let [x, z] = [way > 0 ? x0 - 0.6 : x1 + 0.6, (z0 + z1) / 2];
          let lift = height(walk, x, z);
          let last: number | undefined;
          for (let i = 0; i < 200 && (goal - x) * way > 0; i++) {
            [x, z] = stand(walk, x + way * 5.4 * dt, z);
            lift += (height(walk, x, z) - lift) * (1 - Math.exp(-dt * 14));
            follow(walk, eye, x, lift, z, yaw, pitch, 5.98, dt);
            const e = eyeAt(walk, x, lift, z, yaw + eye.aside, pitch, eye.back);
            expect(e[1]).toBeGreaterThan(deck(e[0], e[2]) + 0.25);
            if (last !== undefined && i > 3) expect(Math.abs(e[1] - last)).toBeLessThan(0.26);
            last = e[1];
          }
          expect((goal - x) * way).toBeLessThanOrEqual(0);
        }
    }
  });
});

test("only what stands at a wall is open from fewer sides", () => {
  // Two in the wall of a house in the square, the low wall along the stream, and the ring in the wall of the street of the body.
  expect(walls).toEqual(
    ["square times", "square fractions", "square sea", "body biology"].map((w) => `${w}: front left right`),
  );
});
test("a table hides the circle behind it, and the open floor doesn't", () => {
  const walk: Walk = {
    room: [-9, 9, -9, 9],
    boxes: [],
    posts: [],
    grounds: [],
    solids: [[0, 0, 0, 2, 1, 0, 1]],
  } as unknown as Walk;
  expect(hides(walk, [0, 2, -6], [0, 0.1, 2])).toBe(true);
  expect(hides(walk, [0, 2, 8], [0, 0.1, 2])).toBe(false);
  // From high above one sees over it.
  expect(hides(walk, [0, 9, -2], [0, 0.1, 2])).toBe(false);
});
