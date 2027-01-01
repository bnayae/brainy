import type { SoFar } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Help, SaysContext, useHelp } from "./index";

afterEach(cleanup);
function Game({ so }: { so?: SoFar }) {
  const help = useHelp();
  return (
    <Help
      help={help}
      about="1"
      missed={false}
      so={so}
      hint={{ more: false, go() {} }}
      steps={{ name: "איך?", go() {} }}
    />
  );
}
test("the door to help says once what has just happened, and which help was asked for", () => {
  const says = vi.fn();
  const at = (so?: SoFar) => (
    <SaysContext value={says}>
      <Game so={so} />
    </SaysContext>
  );
  const { rerender } = render(at({ wrong: 0, right: 2, at: "rows" }));
  expect(says).not.toHaveBeenCalled();
  const then = (so?: SoFar) => {
    says.mockClear();
    rerender(at(so));
    return says.mock.calls.map(([what]) => what);
  };
  expect(then({ wrong: 1, right: 2, at: "rows" })).toEqual(["wrong"]);
  expect(then({ wrong: 1, right: 2, at: "rows" })).toEqual([]);
  expect(then({ wrong: 2, right: 2, at: "rows" })).toEqual(["wrong"]);
  // One goes away from it and comes back.
  expect(then(undefined)).toEqual([]);
  expect(then({ wrong: 2, right: 2, at: "rows" })).toEqual([]);
  expect(then({ wrong: 2, right: 3, over: true, at: "rows" })).toEqual(["right", "over"]);
  // The next one begins from nothing.
  expect(then({ wrong: 0, right: 3, at: "edge" })).toEqual([]);
  says.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "עזרה" }));
  fireEvent.click(screen.getByRole("button", { name: "איך?" }));
  expect(says.mock.calls).toEqual([["steps", "edge"]]);
});
