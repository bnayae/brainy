import type { PlayOptions } from "@brainy/world/town/plays";
import { expect, test, vi } from "vitest";
import { back, broughtTo } from "./back";

const visit = (asks: string, more: Partial<PlayOptions> = {}) =>
  ({
    visit: { goal: "boards", asks, from: "physics" },
    leads: () => true,
    go: vi.fn(),
    ...more,
  }) as unknown as PlayOptions;

test("what one is sent with is asked at the station where one learns it, and only there", () => {
  for (const [asks, at] of [
    ["1/6", "boards"],
    ["1/16", "boards"],
    ["3/8", "rest"],
    ["5/2", "rest"],
  ] as const) {
    const [n, of] = asks.split("/").map(Number);
    expect(broughtTo(visit(asks), "boards"), asks).toMatchObject({
      at,
      way: { n: 1, of: 1 },
      board: { n, of },
    });
    expect(broughtTo(visit(asks), "pies")).toBeNull();
  }
});
test("what makes no sense is left, and the station goes on as always", () => {
  for (const asks of ["", "5", "0/3", "3/0", "a/b", "90/7"])
    expect(broughtTo(visit(asks), "boards"), asks).toBeNull();
  expect(broughtTo({} as PlayOptions, "boards")).toBeNull();
});
test("once it is solved the button leads back, and only from what one was sent with", () => {
  const o = visit("5/2");
  const button = back(o, true);
  expect(button?.act).toMatchObject({ name: "חזרה אל רחוב הפיזיקה" });
  button?.press();
  expect(o.go).toHaveBeenCalledWith("physics");
  expect(back(o, false)).toBeNull();
  expect(back(visit("5/2", { leads: () => false }), true)).toBeNull();
});
