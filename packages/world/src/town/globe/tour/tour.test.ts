import { Group, Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { place } from "../ball";
import { stand } from "../eye";
import { lands } from "../lands";
import type { Landscape } from "../landscape";
import type { Piece } from "../piece";
import { journeys } from "./data";
import { flags } from "./flags";
import { type Sign, Tour } from "./index";

/** A page like that of a phone, upright and on its side, and a landscape that knows where its points are. */
const PAGES = { up: [360, 780], wide: [780, 360] } as const;
function site(up: boolean) {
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
  const up_ = place([-74.4, -9.2]);
  group.position.copy(point(up ? -64 : -168, up ? 284 : 178, -3)[0]);
  const view = { scene, point } as unknown as Landscape;
  const page = (v: Vector3) => {
    const p = v.clone().project(eye);
    return [(p.x * 0.5 + 0.5) * w, (0.5 - p.y * 0.5) * h] as const;
  };
  return {
    site: { view, piece: { group, up: up_ } as unknown as Piece, up, calm: true, foot },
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
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
});

describe("what there is to know about a country", () => {
  test("whoever has it says so, and has a flag", () => {
    expect(lands.filter((l) => l.tour).map((l) => l.id)).toEqual(Object.keys(journeys));
    for (const id of Object.keys(journeys)) expect(flags[id], id).toBeDefined();
    expect(Tour.of("XX", site(true).site)).toBe(null);
  });
  test.each(Object.keys(journeys).flatMap((id) => [[id, true] as const, [id, false] as const]))(
    "%s: every name is seen and lies on no other, upright: %s",
    (id, up) => {
      const { site: s, scene, page, w, h } = site(up);
      const tour = Tour.of(id, s) as Tour;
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
      expect(look()).toEqual(["flag", "proud", "history"]);
      tour.dispose();
      let left = 0;
      scene.traverse((o) => {
        if (o instanceof Mesh) left++;
      });
      expect(left + s.piece.group.children.length).toBe(0);
    },
  );
  test("the capital shines on the piece, and the globe is aside only inside", () => {
    const { site: s } = site(true);
    const tour = Tour.of("PE", s) as Tour;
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
