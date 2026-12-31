import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Action } from "./index";

afterEach(cleanup);
const [press, pick] = [vi.fn(), vi.fn()];
const others = ["bow", "marble"].map((id) => ({ id, name: id, drawing: <svg /> }));
const show = (list = others) =>
  render(
    <>
      <Action name="kick" ready onPress={press} change={{ name: "change", others: list, onPick: pick }}>
        <svg />
      </Action>
      <p>elsewhere</p>
    </>,
  );
const button = (name: string) => screen.getByRole("button", { name });
const open = () => button("change").getAttribute("aria-expanded") === "true";

test("the small button opens the others, and a pick closes them", () => {
  show();
  expect(open()).toBe(false);
  fireEvent.click(button("change"));
  expect(open()).toBe(true);
  button("bow").focus();
  fireEvent.click(button("bow"));
  expect(pick).toHaveBeenCalledExactlyOnceWith("bow");
  expect(open()).toBe(false);
  expect(document.activeElement).toBe(button("change"));
});
test("a touch elsewhere and Escape close them, and the action always acts", () => {
  show();
  fireEvent.click(button("change"));
  fireEvent.pointerDown(screen.getByText("elsewhere"));
  expect(open()).toBe(false);
  fireEvent.click(button("change"));
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(open()).toBe(false);
  fireEvent.click(button("change"));
  fireEvent.pointerDown(button("kick"));
  fireEvent.click(button("kick"));
  expect(open()).toBe(false);
  expect(press).toHaveBeenCalledOnce();
});
test("with nothing to change to there is no small button", () => {
  show([]);
  expect(screen.queryByRole("button", { name: "change" })).toBeNull();
});
