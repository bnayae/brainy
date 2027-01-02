import { ShaderMaterial, Vector3 } from "three";
import { expect, test } from "vitest";
import type { Part } from "../town/data";
import { Heap } from "./heap";

const square = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
const plate = {
  name: "plate",
  sheet: "talos",
  spots: [],
  xyz: square,
  uv: new Float32Array(8),
  shade: new Uint8Array(4),
  index: new Uint16Array([0, 1, 2, 0, 2, 3]),
  thin: new Uint16Array([0, 1, 2]),
} satisfies Part;
const bar = { ...plate, name: "bar", thin: undefined } satisfies Part;

test("from afar a heap is drawn with fewer triangles, and what has none stays as it is", () => {
  const heap = new Heap([plate, bar], new ShaderMaterial());
  heap.lay([
    { part: "plate", at: [0, 0, 0] },
    { part: "bar", at: [0, 2, 0] },
  ]);
  const g = heap.mesh.geometry;
  const drawn = () =>
    Array.from(g.index?.array.slice(g.drawRange.start, g.drawRange.start + g.drawRange.count) ?? []);
  expect(drawn()).toEqual([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  heap.seen(new Vector3(0, 0, 40), 13);
  expect(drawn()).toEqual([0, 1, 2, 4, 5, 6, 4, 6, 7]);
  heap.seen(new Vector3(0, 0, 5), 13);
  expect(drawn()).toEqual([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
});
