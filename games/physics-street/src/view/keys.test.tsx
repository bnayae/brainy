import type { Town } from "@brainy/world/town";
import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useKeys } from "./keys";

interface Props {
  town: Town;
  act: () => void;
  on?: boolean;
  turn?: (by: number) => void;
}
function Keys({ town, act, on = true, turn }: Props) {
  useKeys(town, on, act, () => {}, turn);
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

test("while something is turned by hand the same keys turn it, and nobody walks", () => {
  const steer = vi.fn();
  const turn = vi.fn();
  render(<Keys town={{ steer } as unknown as Town} act={vi.fn()} turn={turn} />);
  for (const code of ["ArrowUp", "ArrowRight", "ArrowDown"]) fireEvent.keyDown(window, { code });
  expect(turn.mock.calls.flat()).toEqual([1, 1, -1]);
  expect(steer).not.toHaveBeenCalled();
});
