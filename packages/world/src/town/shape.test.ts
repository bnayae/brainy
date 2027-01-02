// @vitest-environment node
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { farOf, shapeFrom } from "./shape";

test("from the bench of the forge the opening to the mine is drawn with a fifth of its triangles, on the same points", () => {
  const url = new URL("../../assets/town/forge/mouth.bin", import.meta.url);
  const file = new Uint8Array(gunzipSync(readFileSync(url))).buffer;
  const near = shapeFrom(file, "mouth");
  const far = farOf(near, file, "mouth");
  expect(far.attributes.position).toBe(near.attributes.position);
  const few = far.index?.array ?? [];
  expect(few.length).toBeGreaterThan(0);
  expect(few.length).toBeLessThan((near.index?.count ?? 0) / 5);
  expect(Math.max(...few)).toBeLessThan(near.attributes.position?.count ?? 0);
  expect(() => farOf(near, file, "mouth-way")).toThrow("afar");
});
