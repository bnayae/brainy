import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Ahead = typeof import("./ahead");
let it: Ahead;
let asked: string[];
let net: (url: string) => Promise<Response>;
const seconds = (n: number) => vi.advanceTimersByTimeAsync(n * 1000);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  it = await import("./ahead");
  asked = [];
  net = async (url) => new Response(url);
  vi.stubGlobal("fetch", (url: string) => {
    asked.push(url);
    return net(url);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("the next place comes only after this one is ready and it is quiet, one file at a time", async () => {
  const ready = it.build();
  void it.ahead(async () => ["a", "b"]);
  await seconds(20);
  expect(asked).toEqual([]);
  ready();
  await seconds(2);
  expect(asked).toEqual([]);
  let answer = (_: Response) => {};
  net = () => new Promise((done) => (answer = done));
  await seconds(2);
  expect(asked).toEqual(["a"]);
  answer(new Response("a"));
  await seconds(1);
  expect(asked).toEqual(["a", "b"]);
});

test("whoever needs a file takes it once, and what isn't there is loaded as always", async () => {
  it.build()();
  void it.ahead(async () => ["a"]);
  await seconds(5);
  const file = it.take("a");
  expect(new TextDecoder().decode(await file)).toBe("a");
  expect(it.take("a")).toBeUndefined();
  expect(it.take("b")).toBeUndefined();
});

test("another wish takes the turn, and only its files stay", async () => {
  it.build()();
  void it.ahead(async () => ["a", "both"]);
  await seconds(5);
  void it.ahead(async () => ["both", "c"]);
  await seconds(5);
  expect(asked).toEqual(["a", "both", "c"]);
  expect(it.take("a")).toBeUndefined();
  expect(it.take("both")).toBeDefined();
});

test("nothing comes for who saves data, and a net that falls breaks nothing", async () => {
  vi.stubGlobal("navigator", { connection: { saveData: true } });
  it.build()();
  await it.ahead(async () => ["a"]);
  vi.stubGlobal("navigator", { connection: { effectiveType: "4g" } });
  expect(asked).toEqual([]);
  net = async () => {
    throw new Error("no net");
  };
  const wish = it.ahead(async () => ["a", "b"]);
  await seconds(5);
  await wish;
  expect(asked).toEqual(["a"]);
  expect(it.take("a")).toBeUndefined();
});

test("a packed file that came ahead is opened, the same as one that is fetched now", async () => {
  const packed = gzipSync("shapes");
  net = async () => new Response(packed);
  const { bytes } = await import("./street/load");
  it.build()();
  void it.ahead(async () => ["a"]);
  await seconds(5);
  const text = async () => new TextDecoder().decode(await bytes("a"));
  expect(await text()).toBe("shapes");
  expect(asked).toEqual(["a"]);
  expect(await text()).toBe("shapes");
  expect(asked).toEqual(["a", "a"]);
});
