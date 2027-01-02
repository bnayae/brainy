import { expect, test } from "vitest";
import { textsPlugin, twoWays } from "./texts";

type Transform = (this: unknown, code: string, id: string) => Promise<{ code: string } | undefined>;
const change = async (ids: string[], code: string, file = "games/street-tasks/src/view/a.ts") => {
  const { transform } = textsPlugin(ids) as unknown as { transform: Transform };
  const id = `${process.cwd()}/${file}`;
  return (await transform.call({ resolve: async () => null }, code, id))?.code;
};

test("a build in Hebrew alone is left as it is", async () => {
  expect(await change(["he"], 'export const a = "שלום";')).toBeUndefined();
});
test("with another language every text asks for its words, and what stands inside keeps its own", async () => {
  const code = await change(["he", "en"], 'export const a = (n) => `נשארו ${n === 1 ? "אחד" : n}`;');
  expect(code).toContain('_w`נשארו ${n === 1 ? _t("אחד") : n}`');
  expect(await change(["he", "en"], "const a = (x) => `${x} : 2`;")).toContain("${_s}");
  expect(await change(["he", "en"], 'const a = "hello";')).toBeUndefined();
});
test("the same Hebrew that is said in two ways keeps them apart", () => {
  const ways = twoWays({ en: { "a.ts": { עוד: "Add" }, "b.ts": { עוד: "More" }, "c.ts": { עוד: "More" } } });
  expect([...ways.keys()]).toEqual(["a.ts\nעוד"]);
});
