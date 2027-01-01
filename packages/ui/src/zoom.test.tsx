// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Zoom } from "./index";

const zoom = vi.fn();
const button = (name: string) => screen.getByRole("button", { name });
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  zoom.mockClear();
  vi.useRealTimers();
});

describe("nearer and further for one hand", () => {
  it("goes one step for a press, and on for as long as it is held", () => {
    render(<Zoom onZoom={zoom} />);
    fireEvent.pointerDown(button("להתקרב"));
    expect(zoom.mock.calls).toEqual([[1]]);
    vi.advanceTimersByTime(300);
    fireEvent.pointerUp(button("להתקרב"));
    vi.advanceTimersByTime(3000);
    expect(zoom).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(button("להתרחק"));
    vi.advanceTimersByTime(1000);
    fireEvent.pointerCancel(button("להתרחק"));
    const many = zoom.mock.calls.length;
    expect(many).toBeGreaterThan(3);
    expect(zoom.mock.lastCall).toEqual([-1]);
    vi.advanceTimersByTime(3000);
    expect(zoom).toHaveBeenCalledTimes(many);
  });
  it("counts a finger once, and works with the keyboard", () => {
    render(<Zoom onZoom={zoom} />);
    fireEvent.pointerDown(button("להתקרב"));
    fireEvent.pointerUp(button("להתקרב"));
    fireEvent.click(button("להתקרב"), { detail: 1 });
    expect(zoom).toHaveBeenCalledTimes(1);
    fireEvent.click(button("להתרחק"), { detail: 0 });
    expect(zoom.mock.lastCall).toEqual([-1]);
  });
  it("says where it ends, and stops when it goes away under a finger", () => {
    const { unmount } = render(<Zoom end="far" onZoom={zoom} />);
    expect(button("להתרחק").getAttribute("aria-disabled")).toBe("true");
    expect(button("להתקרב").getAttribute("aria-disabled")).toBe("false");
    fireEvent.pointerDown(button("להתקרב"));
    unmount();
    vi.advanceTimersByTime(3000);
    expect(zoom).toHaveBeenCalledTimes(1);
  });
});
