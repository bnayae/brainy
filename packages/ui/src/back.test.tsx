import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { useBack } from "./index";

let steps = 0;
let show: (n: number) => void;
function Game() {
  useBack(steps, () => show(steps - 1));
  return null;
}
const moved = () => new Promise((done) => addEventListener("popstate", () => done(null), { once: true }));
const back = () =>
  act(async () => {
    const there = moved();
    history.back();
    await there;
  });
const moment = () => act(() => new Promise((done) => setTimeout(done, 60)));
beforeEach(() => {
  history.pushState({ before: true }, "");
  steps = 0;
  const { rerender } = render(<Game />);
  show = (n) => {
    steps = n;
    act(() => rerender(<Game />));
  };
});
afterEach(cleanup);
const before = () => history.state?.before === true;

test("the button of the phone closes what has just opened, and doesn't leave", async () => {
  show(1);
  // Not a moment later: a slow phone may be pressed before that.
  await back();
  expect(steps).toBe(0);
  expect(before()).toBe(true);
});

test("one step at a time", async () => {
  show(1);
  show(2);
  await back();
  expect(steps).toBe(1);
  expect(before()).toBe(false);
  await back();
  expect(steps).toBe(0);
  expect(before()).toBe(true);
});

test("what was closed on the screen leaves nothing behind, also when it opens again at once", async () => {
  show(2);
  show(0);
  await moment();
  expect(before()).toBe(true);
  show(1);
  show(0);
  show(1);
  await moment();
  expect(before()).toBe(false);
  await back();
  expect(steps).toBe(0);
  expect(before()).toBe(true);
});

const closed: string[] = [];
function Under({ covered }: { covered: boolean }) {
  useBack(1, () => closed.push("under"), covered);
  return null;
}
function Over() {
  useBack(1, () => closed.push("over"));
  return null;
}
test("what lies over it is closed first, and what lies under it stays", async () => {
  const both = (over: boolean) => (
    <>
      <Under covered={over} />
      {over && <Over />}
    </>
  );
  const { rerender } = render(both(true));
  await back();
  expect(closed).toEqual(["over"]);
  act(() => rerender(both(false)));
  await moment();
  // Closed on the screen, it takes its own step back, and that isn't a step of the other.
  act(() => rerender(both(true)));
  act(() => rerender(both(false)));
  await moment();
  expect(closed).toEqual(["over"]);
  await back();
  expect(closed).toEqual(["over", "under"]);
});

test("the button pressed while the menu goes back by itself also counts, when the browser makes one move of both", async () => {
  show(2);
  const { go } = history;
  // One move over two steps, and one word about it.
  history.go = (n = 0) => go.call(history, n - 1);
  show(1);
  await act(moved);
  history.go = go;
  expect(steps).toBe(0);
  await moment();
  expect(before()).toBe(true);
  // And the next one is whole again.
  show(1);
  await back();
  expect(steps).toBe(0);
  expect(before()).toBe(true);
});

test("the button pressed right after something was closed on the screen closes the next thing", async () => {
  show(2);
  // A browser makes its moves one after the other. Here two at once may both be counted from the same place.
  const { go } = history;
  history.go = (n) => setTimeout(() => go.call(history, n), 20);
  show(1);
  // Before the history went back by itself.
  await back();
  // Sometimes it did meanwhile, and then there are two moves.
  await moment();
  history.go = go;
  expect(steps).toBe(0);
  expect(before()).toBe(true);
});

test("what opens while the history still goes back by itself stays open", async () => {
  show(1);
  const { go } = history;
  let gone = false;
  history.go = (n) => {
    gone = true;
    go.call(history, n);
  };
  show(0);
  while (!gone) await new Promise((done) => setTimeout(done));
  history.go = go;
  show(1);
  await moment();
  expect(steps).toBe(1);
  await back();
  expect(steps).toBe(0);
  expect(before()).toBe(true);
});
