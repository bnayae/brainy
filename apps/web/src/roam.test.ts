import { city, onAtlas, type Plot, type Point, plots } from "@brainy/world/town/atlas";
import {
  inside,
  lies,
  mapOf,
  places,
  aside as sideways,
  streetOf,
  waysFrom,
} from "@brainy/world/town/places";
import { describe, expect, test } from "vitest";
import { placeAt, Roam, type Screen } from "./roam";

const screens: Record<string, Screen> = {
  "a phone": { wide: 360, high: 780, top: 72, foot: 0 },
  "a phone in the middle of a game": { wide: 360, high: 780, top: 72, foot: 190 },
  "a low phone": { wide: 360, high: 553, top: 72, foot: 0 },
  "a phone held sideways": { wide: 780, high: 360, top: 58, foot: 0 },
  "a phone held sideways in the middle of a game": { wide: 780, high: 360, top: 58, foot: 76 },
  "a computer": { wide: 1280, high: 800, top: 72, foot: 0 },
};
const all = Object.keys(plots);
const start = (spot: string) => mapOf(spot)?.start as Point;
const open = (spot: string, screen: Screen, more: { at?: string; me?: Point; calm?: boolean } = {}) => {
  const { at = spot, me = mapOf(spot)?.gates[at] ?? start(spot), calm } = more;
  const roam = new Roam({ spot, at, me: onAtlas(spot, me), shut: [], calm });
  roam.size(screen);
  return roam;
};
/** Until nothing moves any more. Says how many pictures it took. */
const settle = (roam: Roam) => {
  let n = 0;
  while (roam.step(1 / 60)) if (++n > 2000) throw new Error("it never stops");
  return n;
};
/** A finger that goes this far, in pixels, and then holds still or throws. */
const sweep = (roam: Roam, x: number, y: number, throws = false) => {
  let time = 1000;
  roam.grab(time);
  for (let i = 1; i <= 20; i++) {
    time += 12;
    roam.drag((x * i) / 20, (y * i) / 20, time);
    roam.step(0.012);
  }
  roam.drop(throws ? time : time + 500);
};
/** How much of a place is on the free part of the screen, in pixels: across and down. */
const shown = (roam: Roam, id: string, { wide, high, top, foot }: Screen) => {
  const p = plots[id] as Plot;
  const [[a, b], [c, d]] = [roam.on([p.left, p.top]), roam.on([p.left + p.wide, p.top + p.high])];
  return [Math.min(c, wide) - Math.max(a, 0), Math.min(d, high - foot) - Math.max(b, top)] as const;
};

describe("the places as one city", () => {
  test("every place is there once, and they meet: a small part of each lies under the next", () => {
    expect([...all].sort()).toEqual(places.map((p) => p.id).sort());
    for (const a of all) {
      const p = plots[a] as Plot;
      const touch = all.filter((b) => {
        const q = plots[b] as Plot;
        const x = Math.min(p.left + p.wide, q.left + q.wide) - Math.max(p.left, q.left);
        const y = Math.min(p.top + p.high, q.top + q.high) - Math.max(p.top, q.top);
        if (a !== b && x > 0 && y > 0) expect(Math.min(x, y), `${a} on ${b}`).toBeLessThan(3.8);
        return a !== b && x > 1 && y > 1;
      });
      expect(touch.length, a).toBeGreaterThan(0);
    }
  });

  test("every place lies on the side of the square that its crossing is on", () => {
    const square = plots.square as Plot;
    const middle: Point = [square.left + square.wide / 2, square.top + square.high * 0.6];
    for (const id of waysFrom("square").filter((to) => plots[to])) {
      const gate = onAtlas("square", mapOf("square")?.gates[id] as Point);
      const p = plots[id] as Plot;
      const [gx, gy] = [gate[0] - middle[0], gate[1] - middle[1]];
      const [px, py] = [p.left + p.wide / 2 - middle[0], p.top + p.high / 2 - middle[1]];
      const turn = (Math.acos((gx * px + gy * py) / Math.hypot(gx, gy) / Math.hypot(px, py)) * 180) / Math.PI;
      expect(turn, id).toBeLessThan(62);
    }
  });

  test("the gate of a place back to the square isn't covered by the place beside it", () => {
    for (const id of all)
      for (const [to, at] of Object.entries(mapOf(id)?.gates ?? {}))
        expect(placeAt(onAtlas(id, at)), `${id} to ${to}`).toBe(id);
  });

  test("the map of the whole world shows them on the same sides", () => {
    for (const where of [lies, sideways])
      for (const a of all)
        for (const b of all) {
          const [p, q, i, j] = [plots[a] as Plot, plots[b] as Plot, where[a] as Point, where[b] as Point];
          // Clearly further to the right, or further down.
          if (p.left + p.wide < q.left + 4) expect(i[0], `${a}, ${b}`).toBeLessThanOrEqual(j[0]);
          if (p.top + p.high < q.top + 4) expect(i[1], `${a}, ${b}`).toBeLessThanOrEqual(j[1]);
        }
    for (const where of [lies, sideways])
      expect(new Set(Object.values(where).map(String)).size).toBe(Object.keys(where).length);
  });
});

test("every game with a gate in a street stands on the map of that street", () => {
  for (const game of Object.keys(inside)) {
    const street = streetOf(game);
    expect(mapOf(street)?.gates[game], `${game} in ${street}: run model/maps.mjs`).toBeDefined();
    const roam = open(street, screens["a phone"] as Screen);
    expect(roam.pins.map((p) => p.id)).toContain(game);
  }
});

describe.each(Object.entries(screens))("on %s", (_, screen) => {
  test("it opens on whoever plays, and something of the place beside it is seen already, with its name", () => {
    for (const spot of all) {
      const roam = open(spot, screen);
      expect(roam.over, spot).toBe(spot);
      expect(roam.me.away, spot).toBe(false);
      const beside = all.filter((id) => {
        const [x, y] = shown(roam, id, screen);
        return id !== spot && x >= 104 && y >= 108;
      });
      const ids = roam.pins.map((p) => p.id);
      for (const id of beside) expect(ids).toContain(id);
      // The harbour, the fractions and the body lie at the end of the city.
      if (screen === screens["a phone"] || !["fractions", "harbour", "body"].includes(spot))
        expect(beside.length, spot).toBeGreaterThan(0);
      expect(settle(roam)).toBeLessThan(3);
    }
  });

  test("everything one gets to from here is there, as before, and nothing covers anything", () => {
    const [w, h] = Math.min(screen.wide, screen.high) < 600 ? [96, 98] : [116, 118];
    for (const spot of all)
      for (const at of [spot, ...Object.keys(inside).filter((g) => streetOf(g) === spot)]) {
        const roam = open(spot, screen, { at });
        const ids = roam.pins.map((p) => p.id);
        for (const to of Object.keys(mapOf(spot)?.gates ?? {})) if (to !== at) expect(ids).toContain(to);
        if (at !== spot) expect(ids).toContain(spot);
        if (spot !== "square") expect(ids).toContain("square");
        for (const [i, p] of roam.pins.entries()) {
          expect(p.x - w / 2).toBeGreaterThanOrEqual(5.9);
          expect(p.x + w / 2).toBeLessThanOrEqual(screen.wide - 5.9);
          expect(p.y - h / 2).toBeGreaterThanOrEqual(screen.top - 0.1);
          expect(p.y + h / 2).toBeLessThanOrEqual(screen.high - screen.foot - 7.9);
          for (const q of roam.pins.slice(i + 1))
            expect(
              Math.abs(p.x - q.x) < w - 2 && Math.abs(p.y - q.y) < h - 2,
              `${spot}, ${at}: ${p.id} on ${q.id}`,
            ).toBe(false);
        }
      }
  });

  test("from any place to any other by dragging, and the way back to the square and to oneself stays", () => {
    for (const spot of all)
      for (const to of all) {
        if (to === spot) continue;
        const roam = open(spot, screen);
        const p = plots[to] as Plot;
        for (let i = 0; i < 30 && roam.over !== to; i++) {
          const [x, y] = [p.left + p.wide / 2 - roam.look[0], p.top + p.high / 2 - roam.look[1]];
          const far = Math.hypot(x, y) * roam.scale;
          const much = (-roam.scale * Math.min(far, 200)) / far;
          sweep(roam, x * much, y * much);
          settle(roam);
        }
        expect(roam.over, `${spot} to ${to}`).toBe(to);
        const ids = roam.pins.map((q) => q.id);
        expect(ids, `${spot} to ${to}`).toContain(to);
        if (spot !== "square") expect(ids).toContain("square");
        const [x, y] = [screen.wide / 2, (screen.top + screen.high - screen.foot) / 2];
        expect(roam.touch(x, y)).toBe(to);
        const before = open(spot, screen).look;
        roam.home();
        settle(roam);
        expect(roam.look[0]).toBeCloseTo(before[0], 1);
        expect(roam.look[1]).toBeCloseTo(before[1], 1);
        expect(roam.me.away).toBe(false);
      }
  });
});

describe("how it moves", () => {
  const phone = screens["a phone"] as Screen;

  test("the map stays under the finger, and a slow drag ends where it was left", () => {
    const roam = open("square", phone);
    const at: Point = [30, 20];
    const was = roam.on(at);
    sweep(roam, 60, 90);
    const now = roam.on(at);
    expect(now[0] - was[0]).toBeCloseTo(60, 3);
    expect(now[1] - was[1]).toBeCloseTo(90, 3);
    settle(roam);
    expect(roam.on(at)[0]).toBeCloseTo(now[0], 3);
  });

  test("when a part of the screen is taken only after it opened, it is as if it opened so", () => {
    for (const [free, taken] of [
      ["a phone held sideways", "a phone held sideways in the middle of a game"],
      ["a phone", "a phone in the middle of a game"],
    ] as const)
      for (const at of ["roofs", "stage", "fields", "mosaic"]) {
        const roam = open("geometry", screens[free] as Screen, { at });
        roam.size(screens[taken] as Screen);
        const fresh = open("geometry", screens[taken] as Screen, { at });
        expect(roam.look).toEqual(fresh.look);
        expect(roam.pins).toEqual(fresh.pins);
      }
  });

  test("one good drag is enough to get from the square to the place below it", () => {
    for (const screen of [phone, screens["a phone held sideways"] as Screen]) {
      const roam = open("square", screen);
      sweep(roam, 0, -Math.min(200, screen.high / 2), true);
      settle(roam);
      expect(roam.over).toBe("fractions");
    }
  });

  test("a throw goes on and slows down, and with less motion it doesn't", () => {
    const [free, calm] = [open("square", phone), open("square", phone, { calm: true })];
    for (const roam of [free, calm]) sweep(roam, 120, 0, true);
    const left = free.look[0];
    expect(free.runs).toBe(true);
    settle(free);
    expect(left - free.look[0]).toBeGreaterThan(8);
    expect(calm.runs).toBe(false);
    settle(calm);
    expect(calm.look[0]).toBeCloseTo(left, 1);
  });

  test("beyond its end it gives a little, and comes back softly", () => {
    for (const [x, y] of [
      [900, 0],
      [-900, 0],
      [0, 900],
      [0, -900],
      [700, -700],
    ] as const) {
      const roam = open("square", phone);
      let time = 0;
      roam.grab(time);
      for (let i = 1; i <= 200; i++) {
        time += 16;
        roam.drag((x * i) / 20, (y * i) / 20, time);
      }
      const end = roam.look;
      roam.drop(time + 500);
      const way: number[] = [];
      let last = end;
      while (roam.step(1 / 60)) {
        way.push(Math.hypot(roam.look[0] - last[0], roam.look[1] - last[1]) * roam.scale);
        last = roam.look;
      }
      const back = Math.hypot(roam.look[0] - end[0], roam.look[1] - end[1]) * roam.scale;
      expect(back).toBeGreaterThan(20);
      expect(back).toBeLessThan(420);
      // Never a jump.
      expect(Math.max(...way)).toBeLessThan(45);
      expect(roam.look[0]).toBeGreaterThanOrEqual(city.left);
    }
  });

  test("where the city ends it stops, and most of the screen always shows a place", () => {
    for (const screen of Object.values(screens)) {
      const roam = open("harbour", screen);
      for (let i = 0; i < 60; i++) {
        sweep(roam, Math.sin(i * 7) * 400, Math.cos(i * 5) * 400, i % 2 === 0);
        settle(roam);
        let full = 0;
        for (let x = 0.5; x < 20; x++)
          for (let y = 0.5; y < 20; y++) {
            const high = screen.high - screen.top - screen.foot;
            const on = [(x / 20 - 0.5) * screen.wide, (y / 20 - 0.5) * high].map((v) => v / roam.scale);
            if (placeAt([roam.look[0] + (on[0] ?? 0), roam.look[1] + (on[1] ?? 0)])) full++;
          }
        expect(full / 400, `${roam.over} on ${screen.wide} x ${screen.high}`).toBeGreaterThan(0.4);
      }
    }
    // It goes over the whole city, which takes a slow computer more than five seconds.
  }, 20_000);

  test("a touch on the place one is in means nothing, and so does one where there is no place", () => {
    const roam = open("square", phone);
    expect(roam.touch(180, 300)).toBeUndefined();
    const far = open("times", screens["a phone held sideways"] as Screen);
    sweep(far, -2000, -2000);
    expect(far.touch(775, 355)).toBeUndefined();
  });

  test("names glide to their places, and don't jump", () => {
    const roam = open("square", phone);
    let time = 0;
    roam.grab(time);
    for (let i = 1; i <= 300; i++) {
      const was = new Map(roam.pins.map((p) => [p.id, p]));
      time += 16;
      roam.drag(i * 3, 0, time);
      roam.step(0.016);
      for (const p of roam.pins) {
        const old = was.get(p.id);
        if (old) expect(Math.hypot(p.x - old.x, p.y - old.y), `${p.id} at ${i}`).toBeLessThan(50);
      }
    }
  });
});
