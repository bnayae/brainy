import { afterEach, describe, expect, test, vi } from "vitest";
import { orderOf, Turns } from "./turns";

const ids = ["BR", "JP", "EG", "TZ", "PE", "IS", "IL"];
afterEach(() => vi.unstubAllGlobals());
const memory = () => {
  const all = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => all.get(k) ?? null,
    setItem: (k: string, v: string) => all.set(k, v),
  });
};

describe("the order of the countries", () => {
  test("everyone is asked for once, and not always the same one first", () => {
    const firsts = new Set<string | undefined>();
    for (let i = 0; i < 200; i++) {
      const order = orderOf(ids, []);
      expect([...order].sort()).toEqual([...ids].sort());
      firsts.add(order[0]);
    }
    expect(firsts.size).toBe(ids.length);
  });
  test("a new country comes first, and what was asked for lately comes late", () => {
    for (let i = 0; i < 50; i++) {
      const order = orderOf(ids, ["XX", "BR", "JP", "EG", "TZ", "PE", "IS"]);
      expect(order[0]).toBe("IL");
      expect(order.slice(1, 4).sort()).toEqual(["BR", "EG", "JP"]);
    }
  });
  test("no visit begins as the one before it, and after a few everyone began one", () => {
    memory();
    const firsts: (string | undefined)[] = [];
    for (let i = 0; i < 60; i++) {
      const turns = new Turns(ids);
      firsts.push(turns.now);
      turns.seen();
    }
    for (const [i, id] of firsts.entries()) expect(id).not.toBe(firsts[i - 1]);
    expect(new Set(firsts.slice(0, ids.length)).size).toBe(ids.length);
  });
  test("after the last one nothing is asked, until someone comes back", () => {
    memory();
    const turns = new Turns(ids);
    for (const _ of ids) {
      expect(turns.now).toBeDefined();
      turns.seen();
      turns.next();
    }
    expect(turns.now).toBeUndefined();
    turns.seen();
    turns.again();
    expect(turns.now).toBeDefined();
  });
  test("without a memory it still asks", () => {
    vi.stubGlobal("localStorage", undefined);
    const turns = new Turns(ids);
    turns.seen();
    expect(ids).toContain(turns.now);
  });
  test("another one may be asked for instead, and the first one comes back at the end", () => {
    const turns = new Turns(ids);
    const first = turns.now as string;
    const to = turns.rest[3] as string;
    turns.instead(to);
    expect(turns.now).toBe(to);
    expect(turns.rest).toHaveLength(ids.length - 1);
    expect(turns.rest.at(-1)).toBe(first);
  });
});
