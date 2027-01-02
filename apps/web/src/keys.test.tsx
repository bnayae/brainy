import type { Town } from "@brainy/world/town";
import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useKeys } from "./keys";

function Keys({ street, globe = false, on = true }: { street: Town; globe?: boolean; on?: boolean }) {
  useKeys(street, on, globe, () => {});
  return null;
}
const begin = () => {
  const all = { steer: vi.fn(), climb: vi.fn(), enter: vi.fn(), run: vi.fn(), does: vi.fn() };
  return { ...all, street: all as unknown as Town };
};

test("whoever holds the stick walks on when they come to the globe, and when they leave it", () => {
  const { street, steer } = begin();
  const { rerender } = render(<Keys street={street} />);
  rerender(<Keys street={street} globe />);
  rerender(<Keys street={street} />);
  // The stick steers the street by itself, so here nobody may stop it.
  expect(steer).not.toHaveBeenCalled();
  // And when one can't walk any more one stands.
  rerender(<Keys street={street} on={false} />);
  expect(steer).toHaveBeenLastCalledWith(0, 0);
});

test("a letter that is held walks on at the globe, and an arrow turns the globe from there on", () => {
  const { street, steer, climb } = begin();
  const { rerender } = render(<Keys street={street} />);
  fireEvent.keyDown(window, { code: "KeyW" });
  expect(steer).toHaveBeenLastCalledWith(0, 1);
  rerender(<Keys street={street} globe />);
  expect(steer).toHaveBeenCalledTimes(1);
  fireEvent.keyUp(window, { code: "KeyW" });
  rerender(<Keys street={street} />);

  fireEvent.keyDown(window, { code: "ArrowUp" });
  expect(steer).toHaveBeenLastCalledWith(0, 1);
  rerender(<Keys street={street} globe />);
  expect(steer).toHaveBeenLastCalledWith(0, 0);
  fireEvent.keyDown(window, { code: "ArrowUp" });
  expect(climb).toHaveBeenCalledWith(12);
  expect(steer).toHaveBeenLastCalledWith(0, 0);
});

test("the space bar jumps and enter is the action, and at the globe both choose", () => {
  const { street, run, does, enter } = begin();
  const { rerender } = render(<Keys street={street} />);
  fireEvent.keyDown(window, { code: "ShiftLeft" });
  expect(run).toHaveBeenLastCalledWith(true);
  for (const code of ["Space", "KeyC", "KeyF"]) fireEvent.keyDown(window, { code });
  expect(does.mock.calls).toEqual([["tap"], ["down"], ["aside"]]);
  fireEvent.keyUp(window, { code: "ShiftLeft" });
  expect(run).toHaveBeenLastCalledWith(false);
  expect(enter).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { code: "Enter" });
  expect(enter).toHaveBeenCalledOnce();
  rerender(<Keys street={street} globe />);
  fireEvent.keyDown(window, { code: "Space" });
  expect(enter).toHaveBeenCalledTimes(2);
  expect(does).toHaveBeenCalledTimes(3);
});
