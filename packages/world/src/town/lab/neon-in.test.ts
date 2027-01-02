import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import type { Neon, Three } from "./data";
import { missing, neonIn } from "./neon-in";

const raw = gunzipSync(readFileSync(`${import.meta.dirname}/../../../assets/town/chemistry/place.bin`));
const sign: Neon = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0)).toString()).place.lab.neon;
const root = `${import.meta.dirname}/../../../../../languages`;

test("every language has tubes for the letters of its sign", () => {
  for (const id of readdirSync(root).filter((id) => !id.includes("."))) {
    const book = JSON.parse(readFileSync(`${root}/${id}/world-town.json`, "utf8"));
    const word = book["packages/world/src/town/lab/index.ts"].כימיה;
    expect(word).toBeTruthy();
    expect(missing(word)).toEqual([]);
  }
});
test("the sign in another language hangs on the same board, with the flask where its word begins", () => {
  const said = neonIn(sign, "Chemistry");
  const points = (n: Neon) => n.tubes.flatMap(([, , , , p]) => p);
  for (const k of [0, 1, 2]) {
    const of = (n: Neon) => points(n).map((p) => p[k] as number);
    expect(Math.min(...of(said))).toBeGreaterThan(Math.min(...of(sign)) - 0.01);
    expect(Math.max(...of(said))).toBeLessThan(Math.max(...of(sign)) + 0.01);
  }
  // Whoever comes down the street looks at the side with the larger z, and reads it from the left.
  const [x, , z] = sign.out;
  const mid = points(sign).reduce((sum, p) => sum + p[0] * x + p[2] * z, 0) / points(sign).length;
  const near = said.tubes.filter(([, , , , p]) => (p[0] as Three)[0] * x + (p[0] as Three)[2] * z < mid);
  const left = (blue: boolean) =>
    Math.min(...near.filter((t) => t[0] < 0.5 === blue).map(([, , , , p]) => (p[0] as Three)[0]));
  expect(left(true)).toBeLessThan(left(false));
  expect(said.bubbles.length).toBe(sign.bubbles.length);
});
