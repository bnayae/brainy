import { gzipSync } from "node:zlib";
import { afterEach, expect, test, vi } from "vitest";
import { ahead, build } from "../ahead";
import { bytes } from "./load";

afterEach(() => vi.unstubAllGlobals());

test("a packed file is unpacked, also when it came ahead", async () => {
  vi.stubGlobal("fetch", async () => new Response(gzipSync("a street")));
  const read = async () => new TextDecoder().decode(await bytes("street.bin"));
  expect(await read()).toBe("a street");
  build()();
  await ahead(async () => ["street.bin"]);
  // Nothing is asked for again: it is here.
  vi.stubGlobal("fetch", () => Promise.reject(new Error("no net")));
  expect(await read()).toBe("a street");
}, 20_000);
