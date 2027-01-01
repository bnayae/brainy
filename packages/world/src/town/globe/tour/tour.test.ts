import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { Group, Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { unpack } from "../../../street/load";
import { place } from "../ball";
import { type Country, readEarth } from "../earth";
import { stand } from "../eye";
import { lands } from "../lands";
import type { Landscape } from "../landscape";
import type { Piece } from "../piece";
import { journeys } from "./data";
import { flags } from "./flags";
import { type Sign, Tour } from "./index";

const path = (url: string) =>
  url.startsWith("file:") ? fileURLToPath(url) : `${process.cwd()}${new URL(url, "http://x").pathname}`;
let earth: Country[];
/** A page like that of a phone, upright and on its side, and a landscape that knows where its points are. */
const PAGES = { up: [360, 780], wide: [780, 360] } as const;
function site(id: string, up: boolean) {
  const [w, h] = PAGES[up ? "up" : "wide"];
  const eye = new PerspectiveCamera();
  stand(eye, w / h, 1, 0);
  const scene = new Scene();
  const foot = new Vector3(7.2, 4, 6.4);
  const point = (x: number, y: number, behind: number) => {
    const d = eye.position.distanceTo(foot) + behind;
    const unit = (2 * d * Math.tan((eye.fov * Math.PI) / 360)) / h;
    const at = new Vector3(x * unit, (h / 2 - y) * unit, -d).applyMatrix4(eye.matrixWorld);
    return [at, unit] as const;
  };
  const group = new Group();
  const country = earth.find((c) => c.id === id) as Country;
  const up_ = place(country.at);
  group.position.copy(point(up ? -64 : -168, up ? 284 : 178, -3)[0]);
  const view = { scene, point } as unknown as Landscape;
  const page = (v: Vector3) => {
    const p = v.clone().project(eye);
    return [(p.x * 0.5 + 0.5) * w, (0.5 - p.y * 0.5) * h] as const;
  };
  return {
    site: { view, piece: { group, up: up_ } as unknown as Piece, up, calm: true, foot, country, earth },
    scene,
    page,
    w,
    h,
  };
}
/** About how much of the page a name takes: see town.css. */
function box(
  { name, more = "", at, beside, over }: Sign,
  page: (v: Vector3) => readonly [number, number],
  w: number,
) {
  const [x, y] = page(at);
  const wide = Math.max(name.length, more.length) * 8.4;
  const high = more ? 40 : 20;
  const left = beside === "left" ? x - wide : beside ? x : x - wide / 2;
  const top = beside ? y - high / 2 : over ? y - high : y;
  const a = Math.min(w - wide - 6, Math.max(6, left));
  return { name, a, b: a + wide, top, end: top + high };
}

beforeAll(() => {
  const raw = gunzipSync(
    readFileSync(path(new URL("../../../../assets/town/globe/lands.bin", import.meta.url).href)),
  );
  earth = readEarth(
    unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer),
  ).countries;
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
});

describe("what there is to know about a country", () => {
  test("whoever has it says so, and has a flag", () => {
    expect(lands.filter((l) => journeys[l.id]).map((l) => l.id)).toEqual(Object.keys(journeys));
    for (const id of Object.keys(journeys)) expect(flags[id], id).toBeDefined();
  });
  test.each(Object.keys(journeys).flatMap((id) => [[id, true] as const, [id, false] as const]))(
    "%s: every name is seen and lies on no other, upright: %s",
    (id, up) => {
      const { site: s, scene, page, w, h } = site(id, up);
      const tour = new Tour(s);
      const look = () => {
        tour.step(0.1, 0);
        scene.updateMatrixWorld(true);
        s.piece.group.updateMatrixWorld(true);
        const all = tour.signs();
        expect(all.filter((v) => v.next).length).toBeLessThanOrEqual(1);
        const boxes = all.map((v) => box(v, page, w));
        for (const b of boxes) {
          expect(b.top, b.name).toBeGreaterThan(up ? 180 : 90);
          expect(b.end, b.name).toBeLessThan(up ? 640 : h);
          // The button on the right, and the stick on the left.
          if (!up && b.end > 264) expect(b.b, b.name).toBeLessThan(w - 94);
          if (!up && b.end > 226) expect(b.a, b.name).toBeGreaterThan(132);
          for (const c of boxes)
            if (b !== c)
              expect(
                b.b < c.a || c.b < b.a || b.end <= c.top || c.end <= b.top,
                `${b.name} and ${c.name}`,
              ).toBe(true);
        }
        return all.filter((v) => !v.tells).map((v) => v.id);
      };
      // Everything, one after the other, and back in between.
      for (const part of ["flag", "proud", "history"]) {
        expect(look()).toContain(part);
        expect(tour.says).toBe(null);
        expect(tour.open(part)).toBe(true);
        expect(tour.says?.text).toBeTruthy();
        for (const thing of look().filter((i) => !["flag", "proud", "history"].includes(i))) {
          expect(tour.open(thing)).toBe(true);
          expect(tour.says?.name).toBeTruthy();
          look();
        }
        expect(tour.back()).toBe(true);
      }
      expect(look()).toEqual(["flag", "proud", "history", "size"]);
      tour.dispose();
      let left = 0;
      scene.traverse((o) => {
        if (o instanceof Mesh) left++;
      });
      expect(left + s.piece.group.children.length).toBe(0);
    },
  );
  test.each(lands.flatMap(({ id }) => [[id, true] as const, [id, false] as const]))(
    "%s next to others: every name is seen and lies on no other, upright: %s",
    (id, up) => {
      const { site: s, scene, page, w, h } = site(id, up);
      const heard: string[] = [];
      const tour = new Tour({ ...s, sound: (name) => heard.push(name) });
      const look = () => {
        // Calm: what comes is there at once.
        for (let n = 0; n < 3; n++) tour.step(0.1, 0);
        scene.updateMatrixWorld(true);
        const all = tour.signs();
        const boxes = all.map((v) => box(v, page, w));
        for (const b of boxes) {
          expect(b.top, b.name).toBeGreaterThan(up ? 180 : 90);
          // Under it is the stick, or the circle for the amount.
          expect(b.end, b.name).toBeLessThan(up ? 620 : h);
          if (!up && b.end > 264) expect(b.b, b.name).toBeLessThan(w - 94);
          if (!up && b.end > 216) expect(b.a, b.name).toBeGreaterThan(144);
          for (const c of boxes)
            if (b !== c)
              expect(
                b.b < c.a || c.b < b.a || b.end <= c.top || c.end <= b.top,
                `${b.name} and ${c.name}`,
              ).toBe(true);
        }
        return all;
      };
      expect(look().map((v) => v.id)).toContain("size");
      expect(tour.open("size")).toBe(true);
      for (let n = 0; n < 9; n++) {
        const choices = look().filter((v) => !v.tells);
        expect(choices).toHaveLength(3);
        expect(tour.open(choices[n % 3]?.id ?? "")).toBe(true);
        expect(tour.asks?.turn(4)).toBe(4);
        expect(look().map((v) => v.id)).toEqual(["large", "small"]);
        if (n % 2) tour.compare.hint();
        look();
        tour.compare.done();
        expect(tour.asks).toBe(null);
        look();
        expect(tour.compare.guess.says.right).toBe(true);
      }
      expect(heard.filter((v) => v === "right")).toHaveLength(9);
      // Whoever turns the phone goes on where they were.
      const other = new Tour(s, tour);
      expect(other.says).toEqual(tour.says);
      other.dispose();
      expect(tour.back()).toBe(true);
      look();
      tour.dispose();
      let left = 0;
      scene.traverse((o) => {
        if (o instanceof Mesh) left++;
      });
      expect(left).toBe(0);
    },
  );
  test("whoever goes to choose is still at it, and a circle is chosen by standing in it", () => {
    for (const up of [true, false]) {
      const { site: s, scene } = site("PE", up);
      const tour = new Tour(s);
      tour.open("size");
      tour.step(0.1, 0);
      scene.updateMatrixWorld(true);
      const [x, z] = tour.compare.spots[1] as [number, number];
      expect(tour.compare.near(x, z)).toBe(true);
      expect(tour.compare.near(x + 9, z + 9)).toBe(false);
      for (const at of [x + 3, x, x, x, x]) tour.step(0.15, 0, true, at, z);
      expect(tour.asks).not.toBe(null);
      tour.back();
      expect(tour.compare.guess.phase).toBe("choose");
      tour.dispose();
    }
  });
  test("the capital shines on the piece, and the globe is aside only inside", () => {
    const { site: s } = site("PE", true);
    const tour = new Tour(s);
    expect(tour.aside).toBe(0);
    tour.open("flag");
    tour.step(0.1, 0);
    expect([tour.aside, tour.gone]).toEqual([1, 0]);
    expect(s.piece.group.children[0]?.visible).toBe(true);
    tour.open("proud");
    tour.step(0.1, 0);
    expect([tour.aside, tour.gone]).toEqual([1, 1]);
    // Whoever walks away sees the globe again at once.
    tour.step(0.1, 0, false);
    expect([tour.aside, tour.gone, tour.nearer]).toEqual([0, 0, null]);
  });
});
