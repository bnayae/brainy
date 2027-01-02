import { type BufferAttribute, PerspectiveCamera, SphereGeometry, Vector3 } from "three";
import { expect, test } from "vitest";
import { arrange, CREWS, PLAN, ROOMS, STANDS, type StageName, spots, stages, threes } from "./place";
import { thinner } from "./thinner";
import { views } from "./views";
import { airWay, songWay } from "./ways";

test("every circle is on the floor of its hall, and nothing stands in it", () => {
  for (const tall of [true, false])
    for (const stage of stages) {
      arrange(tall, stage);
      const { room, posts } = ROOMS[stage === "air" || stage === "lift" ? "air" : "song"];
      // Where there is one choice only the middle one is there, and where one listens the middle one isn't.
      const used = stage === "lift" || stage === "cage" ? [1] : stage === "tunnels" ? [0, 2] : [0, 1, 2];
      const all = spots.filter((s) => used.some((i) => s.id === `${stage}-${i}`));
      expect(all.length, stage).toBeGreaterThan(0);
      for (const s of all) {
        expect(s.r).toBeGreaterThan(0);
        expect(s.x).toBeGreaterThan(room[0]);
        expect(s.x).toBeLessThan(room[1]);
        expect(s.z).toBeGreaterThan(room[2]);
        expect(s.z).toBeLessThan(room[3]);
        // The middle has to be reached. What lies at the edge of a circle doesn't matter.
        for (const [x, z, r] of posts)
          expect(Math.hypot(x - s.x, z - s.z), `${stage} ${s.id}`).toBeGreaterThan(r);
      }
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r);
    }
  expect(Object.keys(STANDS).sort()).toEqual([...stages].sort() as StageName[]);
});

test("the wind comes down one shaft and goes up over the fire, and it is warm only there", () => {
  const { near, far } = PLAN;
  for (const short of [true, false])
    for (const turned of [false, true]) {
      const { curve, warm } = airWay(short, turned);
      const [from, to] = turned ? [far, near] : [near, far];
      const [a, b] = [curve.getPointAt(0), curve.getPointAt(1)];
      expect(Math.hypot(a.x - from.x, a.z - from.z)).toBeLessThan(0.1);
      expect(Math.hypot(b.x - to.x, b.z - to.z)).toBeLessThan(0.1);
      const turns = curve.getPointAt(warm as number);
      expect(Math.hypot(turns.x - to.x, turns.z - to.z)).toBeLessThan(1.4);
    }
  // The long way passes those who dig, and the short one doesn't.
  const dig = new Vector3(3.7, 1.5, -12);
  const by = (short: boolean) =>
    Math.min(
      ...Array.from({ length: 101 }, (_, i) =>
        airWay(short, false)
          .curve.getPointAt(i / 100)
          .distanceTo(dig),
      ),
    );
  expect(by(false)).toBeLessThan(1.2);
  expect(by(true)).toBeGreaterThan(2.5);
  for (const t of [0, 1, 2])
    expect(songWay(t).curve.getPointAt(1).z).toBeLessThan(PLAN.tunnels[t]?.z as number);
});

test("somebody far away has far fewer triangles, and is as large as before", () => {
  const ball = new SphereGeometry(0.9, 64, 48);
  const thin = thinner(ball, 0.09);
  const [was, is] = [ball.getIndex() as BufferAttribute, thin.getIndex() as BufferAttribute];
  expect(is.count).toBeLessThan(was.count * 0.75);
  expect(is.count).toBeGreaterThan(300);
  const p = thin.getAttribute("position");
  let high = 0;
  for (let i = 0; i < is.count; i++) high = Math.max(high, p.getY(is.getX(i)));
  expect(high).toBeGreaterThan(0.85);
  // What is small already stays as it is.
  const small = new SphereGeometry(0.2, 8, 6);
  expect(thinner(small, 0.05)).toBe(small);
});

test("the threes in the wind are all seen at once, apart from each other, whatever the screen", () => {
  // Twelve parts of wind, three for each crew: the child counts them.
  expect(CREWS * 3).toBe(12);
  for (const [w, h] of [
    [360, 780],
    [360, 640],
    [320, 760],
    [412, 915],
    [768, 1024],
    [780, 360],
    [915, 412],
    [1024, 768],
    [1280, 720],
    [1920, 1080],
  ] as const) {
    const { from, to, fov } = views.crew[w < h ? "tall" : "wide"];
    const camera = new PerspectiveCamera(fov, w / h, 0.1, 100);
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    const seen = threes(w < h, CREWS).map((at) => new Vector3(...at).project(camera));
    expect(seen.length).toBe(CREWS);
    const on = seen.map((p) => ({ x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h }));
    for (const [i, p] of on.entries()) {
      const name = `${w} x ${h}, the ${i + 1}. three`;
      expect(p.x, name).toBeGreaterThan(18);
      expect(p.x, name).toBeLessThan(w - 18);
      // Under the words at the top, and over the controls.
      expect(p.y, name).toBeGreaterThan(h * 0.22);
      expect(p.y, name).toBeLessThan(h * 0.66);
      for (const o of on.slice(i + 1)) expect(Math.hypot(p.x - o.x, p.y - o.y), name).toBeGreaterThan(26);
    }
  }
});
