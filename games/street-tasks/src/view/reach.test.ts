import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { readPlace } from "../../../../packages/world/src/town/data";
import { BEFORE } from "../../../../packages/world/src/town/gates";
import { placeById } from "../../../../packages/world/src/town/places";
import { movedBy, readyWays } from "../../../../packages/world/src/ways";
import { streets } from "../sign";
import { atHeights } from "./countries/heights";
import { atHours } from "./countries/hours";
import { atPlates } from "./countries/plates";
import { atSizes } from "./countries/sizes";
import { atTrove } from "./countries/trove";
import { beside, reach } from "./reach";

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
      const [aside, ahead] = ways.find((w) => w.to === gate.to)?.kind.stand ?? [0, BEFORE];
      const stands = at(ahead, aside);
      const comes = at(BEFORE + 0.9);
      expect(reach[street](true, ...stands), `${gate.to}, stands`).toBe(false);
      expect(reach[street](false, ...comes), `${gate.to}, comes out`).toBe(false);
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
