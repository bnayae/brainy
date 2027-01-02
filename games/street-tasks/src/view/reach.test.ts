import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { makeRoom, readPlace } from "../../../../packages/world/src/town/data";
import { BEFORE } from "../../../../packages/world/src/town/gates";
import { placeById } from "../../../../packages/world/src/town/places";
import {
  APPLE_CART,
  BERRY_STAND,
  FERRY_QUAY,
  FRUIT,
  GARDEN_LAB,
  HOURS,
  ISLAND,
  JETS_ROW,
  labAt,
  NIGHTS,
  PLATES,
  SIZES,
  TROVE,
} from "../../../../packages/world/src/town/plays";
import { carry, fromGround, LINES } from "../../../../packages/world/src/town/plays/grounds";
import { stand } from "../../../../packages/world/src/town/walk";
import { movedBy, readyWays } from "../../../../packages/world/src/ways";
import { COMES } from "../../../../packages/world/src/ways/way";
import { streets } from "../sign";
import { atHeights } from "./countries/heights";
import { atHours } from "./countries/hours";
import { atPlates } from "./countries/plates";
import { atSizes } from "./countries/sizes";
import { atTrove } from "./countries/trove";
import { atLab, beside, FIRST_ROWS, reach } from "./reach";

const file = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");

test.each(Object.keys(streets) as (keyof typeof reach)[])(
  "%s: at a gate the button belongs to the gate, and nobody who comes out of one is asked at once",
  async (street) => {
    const place = placeById(street);
    if (!place) throw new Error(`There is no ${street}`);
    vi.stubGlobal("fetch", async () => new Response(readFileSync(file(place.file))));
    const ways = readyWays(street);
    const { place: data } = await readPlace(
      place.file,
      () => {},
      new AbortController().signal,
      [],
      movedBy(ways),
    );
    vi.unstubAllGlobals();
    expect(data.gates.length).toBeGreaterThan(0);
    for (const gate of data.gates) {
      const at = (ahead: number, aside = 0) => {
        const [s, c] = [Math.sin(gate.turn), Math.cos(gate.turn)];
        return [gate.x + s * ahead + c * aside, gate.z + c * ahead - s * aside] as const;
      };
      const way = ways.find((w) => w.to === gate.to);
      if (way?.locked) {
        // It is opened by what is learned there, so one stands at both. Who comes out of it is asked nothing.
        expect(reach[street](true, ...at(way.kind.out ?? COMES)), `${gate.to}, comes out`).toBe(false);
        continue;
      }
      const [aside, ahead] = way?.kind.stand ?? [0, BEFORE];
      const stands = at(ahead, aside);
      const comes = at(BEFORE + 0.9);
      expect(reach[street](true, ...stands), `${gate.to}, stands`).toBe(false);
      expect(reach[street](false, ...comes), `${gate.to}, comes out`).toBe(false);
      if (street === "biology") {
        expect(atLab(true, ...stands), `${gate.to}, the laboratory`).toBe(false);
        expect(atLab(false, ...comes), `${gate.to}, the laboratory`).toBe(false);
        expect(reach.nights(true, ...stands), `${gate.to}, the pots`).toBe(false);
        expect(reach.nights(false, ...comes), `${gate.to}, the pots`).toBe(false);
      }
      if (street === "times") {
        expect(reach.fruit(true, ...stands), `${gate.to}, the fruit stand`).toBe(false);
        expect(reach.fruit(false, ...comes), `${gate.to}, the fruit stand`).toBe(false);
        expect(reach.apples(true, ...stands), `${gate.to}, the apples`).toBe(false);
        expect(reach.apples(false, ...comes), `${gate.to}, the apples`).toBe(false);
        expect(reach.berries(true, ...stands), `${gate.to}, the strawberries`).toBe(false);
        expect(reach.berries(false, ...comes), `${gate.to}, the strawberries`).toBe(false);
      }
      if (street === "harbour") {
        expect(reach.ferry(true, ...stands), `${gate.to}, the boats`).toBe(false);
        expect(reach.ferry(false, ...comes), `${gate.to}, the boats`).toBe(false);
      }
      if (street !== "countries") continue;
      expect(atHours(...stands, true), `${gate.to}, hours`).toBe(false);
      expect(atHours(...comes, false), `${gate.to}, hours`).toBe(false);
      expect(atSizes(...stands, true), `${gate.to}, sizes`).toBe(false);
      expect(atSizes(...comes, false), `${gate.to}, sizes`).toBe(false);
      expect(atTrove(...stands, true), `${gate.to}, trove`).toBe(false);
      expect(atTrove(...comes, false), `${gate.to}, trove`).toBe(false);
      expect(atHeights(...stands, true), `${gate.to}, heights`).toBe(false);
      expect(atHeights(...comes, false), `${gate.to}, heights`).toBe(false);
      expect(atPlates(...stands, true), `${gate.to}, plates`).toBe(false);
      expect(atPlates(...comes, false), `${gate.to}, plates`).toBe(false);
      for (const what of ["sun", "hill"] as const) {
        expect(beside(what, true, ...stands), `${gate.to}, ${what}`).toBe(false);
        expect(beside(what, false, ...comes), `${gate.to}, ${what}`).toBe(false);
      }
    }
  },
);

test("in the living garden one is at the ladder, at the laboratory or at the pots, and never at two of them", () => {
  for (let x = -28; x <= 28; x += 0.5)
    for (let z = -29; z <= 28; z += 0.5) {
      const all = [reach.biology(true, x, z), atLab(true, x, z), reach.nights(true, x, z)];
      expect(all.filter((on) => on).length, `${x} ${z}`).toBeLessThan(2);
    }
});

test("whoever stands anywhere in a circle of the laboratory is still at the laboratory", () => {
  for (const [right, near] of FIRST_ROWS)
    for (let turn = 0; turn < 6.3; turn += 0.3) {
      const [x, z] = labAt(GARDEN_LAB, right + Math.cos(turn) * 0.75, near + Math.sin(turn) * 0.75);
      expect(atLab(true, x, z), `${right} ${near}, to ${turn}`).toBe(true);
    }
});

test("in the street of the times table one is never at two of the plays", () => {
  for (let x = -16; x <= 16; x += 0.5)
    for (let z = -28; z <= 28; z += 0.5) {
      const all = (["times", "fruit", "apples", "berries"] as const).filter((p) => reach[p](true, x, z));
      // The board and the fruit stand are close to each other, and the board gives way (market.ts).
      if (all.join() === "times,fruit") continue;
      expect(all.length, `${x} ${z}: ${all}`).toBeLessThan(2);
    }
});

test("nothing stands between the way through the countries and what one learns beside it", async () => {
  const place = placeById("countries");
  if (!place) throw new Error("There are no countries");
  vi.stubGlobal("fetch", async () => new Response(readFileSync(file(place.file))));
  const { place: data } = await readPlace(place.file, () => {}, new AbortController().signal);
  vi.unstubAllGlobals();
  makeRoom(data, place.aside);
  for (const sign of Object.values(LINES)) {
    const { boxes } = data.walk;
    const near = ([x, z]: readonly [number, number]) =>
      boxes.filter((b) => Math.hypot(b[0] - x, b[1] - z) < 0.4).length;
    expect(near(sign.from)).toBe(1);
    carry(data.walk, sign);
    expect([near(sign.from), near([sign.to.x, sign.to.z])]).toEqual([0, 1]);
  }
  for (const [name, { ground, line }] of Object.entries({ HOURS, SIZES, TROVE, ISLAND, PLATES })) {
    const [x, z, turn] = ground;
    const door = [x + Math.sin(turn) * line, z + Math.cos(turn) * line] as const;
    expect(fromGround(ground, ...door)[1], name).toBeCloseTo(line);
    comes(name, [0, door[1]], door);
  }
  // Whoever walks straight from the gate to the globe, with the phone upright or on its side.
  for (const door of [
    [3.92, 8.5],
    [3.83, 5.39],
  ] as const)
    comes("the globe", [0, 24], door);
  function comes(name: string, from: readonly [number, number], door: readonly [number, number]) {
    let at = [...from] as [number, number];
    for (let i = 0; i < 600; i++) {
      const [dx, dz] = [door[0] - at[0], door[1] - at[1]];
      const far = Math.hypot(dx, dz);
      const k = Math.min(1, 0.05 / Math.max(far, 1e-6));
      at = stand(data.walk, at[0] + dx * k, at[1] + dz * k);
    }
    expect(Math.hypot(door[0] - at[0], door[1] - at[1]), `${name}: ${at}`).toBeLessThan(0.1);
  }
});

test.each([
  ["times", "fruit", FRUIT],
  ["times", "apples", APPLE_CART],
  ["times", "berries", BERRY_STAND],
  ["harbour", "ferry", FERRY_QUAY],
  ["biology", "nights", NIGHTS],
  ["square", "jets", JETS_ROW],
] as const)(
  "%s: nobody at the circles of the second play is at the first, and nothing stands on them",
  async (street, play, place) => {
    const there = placeById(street);
    if (!there) throw new Error(`There is no ${street}`);
    vi.stubGlobal("fetch", async () => new Response(readFileSync(file(there.file))));
    const { place: data } = await readPlace(there.file, () => {}, new AbortController().signal);
    vi.unstubAllGlobals();
    const [x, z, turn] = place.ground;
    for (const side of [-1.68, 0, 1.68])
      for (const near of [place.pads, place.line]) {
        const at = [
          x + side * Math.cos(turn) + near * Math.sin(turn),
          z - side * Math.sin(turn) + near * Math.cos(turn),
        ] as const;
        expect(reach[play](true, ...at)).toBe(true);
        expect(reach[street](false, ...at), `${side} ${near}`).toBe(false);
        const [a, b] = stand(data.walk, ...at);
        expect(Math.hypot(a - at[0], b - at[1]), `${side} ${near}`).toBeLessThan(0.3);
      }
  },
);
