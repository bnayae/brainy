// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type DialHandle, GlobeDial } from "./GlobeDial";

const at = { x: 180, y: 335, r: 136, turn: 0, show: 1, ring: 1, mark: [190, 311] as [number, number] };
const R = 136 * 1.03 + 21;
/** Where a point of the ring is, in degrees from the right side, as the hands of a clock go. */
const on = (deg: number) => ({
  clientX: 180 + Math.cos((deg * Math.PI) / 180) * R,
  clientY: 335 + Math.sin((deg * Math.PI) / 180) * R,
  pointerId: 1,
});
const spin = vi.fn();
let dial: DialHandle;
let hand: Element;

beforeEach(() => {
  Element.prototype.setPointerCapture = () => {};
  const ref = createRef<DialHandle>();
  const { container } = render(<GlobeDial handle={ref} onSpin={spin} />);
  dial = ref.current as DialHandle;
  hand = container.querySelector(".tw-dial-hand") as Element;
  dial.put({ ...at });
});
afterEach(() => {
  cleanup();
  spin.mockClear();
});

describe("the ring around the globe", () => {
  it("turns the globe with a finger that goes round it, also over the end of the circle", () => {
    fireEvent.pointerDown(hand, on(54));
    fireEvent.pointerMove(hand, on(64));
    expect(spin.mock.lastCall?.[0]).toBeCloseTo(10, 1);
    dial.put({ ...at, turn: 120 });
    fireEvent.pointerUp(hand, on(64));
    fireEvent.pointerDown(hand, on(174));
    fireEvent.pointerMove(hand, on(-176));
    expect(spin.mock.lastCall?.[0]).toBeCloseTo(10, 1);
    fireEvent.pointerUp(hand, on(-176));
    fireEvent.pointerMove(hand, on(-100));
    expect(spin).toHaveBeenCalledTimes(2);
  });
  it("turns it to where the ring is touched, for whoever doesn't drag", () => {
    fireEvent.pointerDown(hand, on(-36));
    expect(spin.mock.lastCall?.[0]).toBeCloseTo(-90, 1);
    expect(spin.mock.lastCall?.[1]).toBe(true);
    // A finger that hardly moves doesn't take it away from there.
    fireEvent.pointerMove(hand, on(-34));
    expect(spin).toHaveBeenCalledTimes(1);
  });
  it("gives its finger away when another one comes to the globe, and lets the globe have a second one", () => {
    expect(dial.give()).toBeNull();
    const { x, y } = { x: on(54).clientX, y: on(54).clientY };
    fireEvent.pointerDown(hand, on(54));
    expect(dial.give()).toEqual({ id: 1, x, y });
    // From here on it is the globe's.
    fireEvent.pointerMove(hand, on(70));
    expect(spin).not.toHaveBeenCalled();
    cleanup();
    const taken = vi.fn(() => true);
    const ref = createRef<DialHandle>();
    const { container } = render(<GlobeDial handle={ref} onSpin={spin} onSecond={taken} />);
    ref.current?.put({ ...at });
    fireEvent.pointerDown(container.querySelector(".tw-dial-hand") as Element, on(-36));
    expect(taken).toHaveBeenCalledTimes(1);
    expect(spin).not.toHaveBeenCalled();
  });
  it("its ring goes near by, and the mark stays", () => {
    const ring = hand.parentElement as unknown as SVGGElement;
    dial.put({ ...at, ring: 0 });
    expect(ring.style.visibility).toBe("hidden");
    expect(screen.getByRole("slider", { name: "לסובב את הגלובוס" }).style.visibility).toBe("");
    dial.put({ ...at });
    expect(ring.style.visibility).toBe("");
  });
  it("says how it is turned, and goes away with the globe", () => {
    const ring = screen.getByRole("slider", { name: "לסובב את הגלובוס" });
    dial.put({ ...at, turn: -30 });
    expect(ring.getAttribute("aria-valuenow")).toBe("330");
    dial.put({ ...at, show: 0 });
    expect(ring.style.visibility).toBe("hidden");
  });
});
