import { Stick } from "@brainy/ui";
import type { Town } from "@brainy/world/town";
import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { thumb, useKeys } from "./keys";

function Keys({ town, act, on = true }: { town: Town; act: () => void; on?: boolean }) {
  useKeys(town, on, act, () => {});
  return null;
}

test("whoever holds the stick walks on through a circle, and the button does what is there now", () => {
  const steer = vi.fn();
  const does = vi.fn();
  const town = { steer, does, run: vi.fn() } as unknown as Town;
  const [first, then] = [vi.fn(), vi.fn()];
  const { rerender } = render(<Keys town={town} act={first} />);
  // The player comes into a circle, so the button does something else.
  rerender(<Keys town={town} act={then} />);
  expect(steer).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { code: "Enter" });
  expect(first).not.toHaveBeenCalled();
  expect(then).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window, { code: "Space" });
  expect(does).toHaveBeenCalledWith("tap");
  expect(then).toHaveBeenCalledTimes(1);
  // And when one can't walk any more it stands.
  rerender(<Keys town={town} act={then} on={false} />);
  expect(steer).toHaveBeenLastCalledWith(0, 0);
});

test("whoever lets go of the stick stands still, also while a question is on the floor", () => {
  const steer = vi.fn();
  const onWalk = vi.fn();
  let asks = true;
  const { container, unmount } = render(<Stick onMove={thumb({ steer }, () => asks, onWalk)} />);
  const stick = container.querySelector(".b-stick") as HTMLElement;
  // jsdom has no fingers, and nothing has a size in it: the middle of the stick is at 0, 0.
  Object.assign(stick, { setPointerCapture() {}, hasPointerCapture: () => true });
  const at = (x: number) => ({ pointerId: 1, clientX: x, clientY: 0 });
  for (const open of [true, false]) {
    asks = open;
    fireEvent.pointerDown(stick, at(50));
    expect(steer).toHaveBeenLastCalledWith(1, -0);
    fireEvent.pointerUp(stick, at(50));
    expect(steer).toHaveBeenLastCalledWith(0, 0);
  }
  // A thumb that comes back to the middle and rests there stops too.
  asks = true;
  fireEvent.pointerDown(stick, at(50));
  onWalk.mockClear();
  fireEvent.pointerMove(stick, at(5));
  expect(steer).toHaveBeenLastCalledWith(0, 0);
  expect(onWalk).not.toHaveBeenCalled();
  // And so does one under whose thumb the stick is taken away, as when a board opens.
  fireEvent.pointerMove(stick, at(50));
  unmount();
  expect(steer).toHaveBeenLastCalledWith(0, 0);
});
