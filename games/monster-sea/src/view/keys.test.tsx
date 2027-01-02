import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useKeys } from "./keys";

type Does = Parameters<typeof useKeys>[1];
function Keys({ on = true, o }: { on?: boolean; o: Does }) {
  useKeys(on, o);
  return null;
}

test("arrows steer, Q and E choose, space throws, and when one can't steer any more the boat is let go", () => {
  const o = { steer: vi.fn(), act: vi.fn(), turn: vi.fn() };
  const { rerender } = render(<Keys o={o} />);
  fireEvent.keyDown(window, { code: "ArrowUp" });
  fireEvent.keyDown(window, { code: "KeyD" });
  expect(o.steer).toHaveBeenLastCalledWith(1, 1);
  fireEvent.keyUp(window, { code: "ArrowUp" });
  expect(o.steer).toHaveBeenLastCalledWith(1, 0);
  fireEvent.keyDown(window, { code: "KeyE" });
  expect(o.turn).toHaveBeenCalledWith(1);
  fireEvent.keyDown(window, { code: "Space" });
  expect(o.act).toHaveBeenCalledTimes(1);
  rerender(<Keys on={false} o={o} />);
  expect(o.steer).toHaveBeenLastCalledWith(0, 0);
});
