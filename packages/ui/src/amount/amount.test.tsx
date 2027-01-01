import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Amount } from "./Amount";
import { Finger } from "./turn";

const MOST = 99;
/** Somebody who sets an amount: where the finger is, in degrees from the top, as the hands of a clock go. */
function hand(from = 0) {
  let amount = from;
  const steps: number[] = [];
  const finger = new Finger((by) => {
    const real = Math.min(MOST, Math.max(0, amount + by)) - amount;
    amount += real;
    steps.push(by);
    return real;
  });
  let at = 0;
  const to = (deg: number, r = 0.9) => {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a) * r, Math.cos(a) * r] as const;
  };
  return {
    steps,
    amount: () => amount,
    down: (deg: number, r?: number) => {
      at = deg;
      finger.down(...to(deg, r));
    },
    /** Goes around until here, a few degrees at a time. */
    around: (deg: number, r?: number) => {
      const way = Math.sign(deg - at);
      while (at !== deg) {
        at += way * Math.min(4, Math.abs(deg - at));
        finger.move(...to(at, r));
      }
    },
    move: (deg: number, r?: number) => {
      at = deg;
      finger.move(...to(deg, r));
    },
    up: () => finger.up(),
  };
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test("a number that is pressed changes by that number, once", () => {
  for (const [deg, by] of [
    [0, 10],
    [90, 1],
    [180, -10],
    [270, -1],
  ] as const) {
    const h = hand(50);
    h.down(deg);
    expect(h.steps).toEqual([]);
    h.up();
    expect(h.steps).toEqual([by]);
  }
});

test("held, it counts again and again, and stops when it is let go", () => {
  const h = hand();
  h.down(90);
  vi.advanceTimersByTime(1500);
  const n = h.amount();
  expect(n).toBeGreaterThan(3);
  h.up();
  vi.advanceTimersByTime(3000);
  expect(h.amount()).toBe(n);
});

test("around is more, back is less, and a quarter of the way is always ten", () => {
  for (const from of [0, 45, 90, 200, 330]) {
    const h = hand(20);
    h.down(from);
    h.around(from + 90);
    expect(h.amount(), `from ${from}`).toBe(30);
    h.around(from + 360);
    expect(h.amount()).toBe(60);
    h.around(from + 180);
    expect(h.amount()).toBe(40);
    // Not one of the numbers that it went over was pressed.
    h.up();
    vi.advanceTimersByTime(2000);
    expect(h.amount()).toBe(40);
    expect(h.steps.every((s) => Math.abs(s) === 1)).toBe(true);
  }
});

test("a finger that only shakes a little still presses", () => {
  const h = hand(5);
  h.down(88);
  h.around(96);
  h.up();
  expect(h.amount()).toBe(6);
});

test("it ends at nothing and at the most, and comes back from there at once", () => {
  const h = hand(5);
  h.down(0);
  h.around(-400);
  expect(h.amount()).toBe(0);
  h.around(-310);
  expect(h.amount()).toBe(10);
  h.around(1200);
  expect(h.amount()).toBe(MOST);
  h.around(1110);
  expect(h.amount()).toBe(MOST - 10);
});

test("over the middle nothing jumps, and out of it it goes on", () => {
  const h = hand(20);
  h.down(0);
  h.around(90);
  h.move(90, 0.1);
  h.move(270, 0.1);
  h.move(270);
  expect(h.amount()).toBe(30);
  h.around(360);
  expect(h.amount()).toBe(40);
  h.up();
  // One that goes from the middle out and back in presses nothing.
  h.down(0, 0.1);
  h.move(0);
  h.move(0, 0.1);
  h.up();
  expect(h.amount()).toBe(40);
});

function Game() {
  const [n, set] = useState(12);
  return (
    <Amount
      name="כמה אור"
      value={n}
      onTurn={(by) => {
        set(n + by);
        return by;
      }}
    >
      <output>{n}</output>
    </Amount>
  );
}
test("the four numbers are buttons for the keyboard and for whoever hears the screen", () => {
  render(<Game />);
  expect(screen.getByRole("group", { name: "כמה אור" })).toBeTruthy();
  for (const [name, now] of [
    ["עוד עשר", "22"],
    ["עוד אחד", "23"],
    ["פחות עשר", "13"],
    ["פחות אחד", "12"],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.getByRole("status").textContent).toBe(now);
  }
  // The click that comes after a finger was counted already.
  fireEvent.click(screen.getByRole("button", { name: "עוד עשר" }), { detail: 1 });
  expect(screen.getByRole("status").textContent).toBe("12");
});
