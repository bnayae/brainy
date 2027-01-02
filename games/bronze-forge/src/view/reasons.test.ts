import { expect, test } from "vitest";
import bronze from "../packs/bronze.json";
import { barDrawing } from "./reasons";

/** What is written into a circle. */
function written(draw: ReturnType<typeof barDrawing>): string {
  let all = "";
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (own, k) =>
      k === "measureText"
        ? () => ({ width: 1 })
        : k === "fillText"
          ? (t: string) => {
              all += t;
            }
          : (own[k as string] ?? (() => {})),
    set: () => true,
  });
  draw(pen as unknown as CanvasRenderingContext2D, 320);
  return all;
}

test("a bar has the letters of its metal, and none where they are the answer", () => {
  expect(written(barDrawing("copper", true))).toBe("Cu");
  expect(written(barDrawing("bronze", true))).toBe("Cu + Sn");
  expect(written(barDrawing("gold", false))).toBe("");
});
test("gold is the answer that only the scales give", () => {
  const all = bronze.items.flatMap((s) => s.orders).flatMap((o) => ("know" in o && o.know ? o.know : []));
  expect(all.filter((k) => k.right === "gold").every((k) => "scale" in k && k.scale)).toBe(true);
});
