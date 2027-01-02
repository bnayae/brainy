import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { keep, kept, waiting } from "./kept";
import WorldMap from "./WorldMap";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const open = (more = {}) => {
  const [go, onClose, help] = [vi.fn(), vi.fn(), vi.fn()];
  const mid = { title: "הרחבה שלך עוד מחכה לאור", drawing: null, help };
  render(
    <WorldMap
      at="stage"
      shut={[]}
      closed={() => false}
      waits={["fields"]}
      mid={mid}
      go={go}
      onClose={onClose}
      {...more}
    />,
  );
  return { go, onClose, help };
};

test("from the middle of a game: go on, go on with help, or go elsewhere", async () => {
  const { go, onClose, help } = open();
  expect(screen.getByText("הרחבה שלך עוד מחכה לאור")).toBeTruthy();
  press("להמשיך");
  press("לחזור למשחק");
  expect(onClose).toHaveBeenCalledTimes(2);
  expect(help).not.toHaveBeenCalled();
  press("להמשיך עם עזרה");
  await waitFor(() => expect(help).toHaveBeenCalledOnce());
  // The game that waits in the middle says so, and none of them is the one that one is in.
  press(/^השדות.*מחכה לך/);
  await waitFor(() => expect(go).toHaveBeenCalledWith("fields"));
});

test("from a game one also gets out to the street that it is in", async () => {
  const { go } = open();
  press("שכונת הגאומטריה");
  await waitFor(() => expect(go).toHaveBeenCalledWith("geometry"));
});

test("where nothing is in the middle it is only the map", () => {
  open({ mid: undefined, waits: [] });
  expect(screen.queryByText("להמשיך")).toBeNull();
  expect(screen.queryByText("מחכה לך")).toBeNull();
  expect(screen.getByRole("button", { name: "לסגור את המפה" })).toBeTruthy();
});

test("what comes only once one is in another place leads there", async () => {
  const at = { at: "biology", mid: undefined, waits: [], closed: (to: string) => to === "body" };
  const { go } = open({ ...at, through: () => "biology" });
  press("כל העולם");
  press(/^היכל השלדים.*דרך הגן החי/);
  await waitFor(() => expect(go).toHaveBeenCalledWith("body"));
  cleanup();
  const other = open(at);
  press("כל העולם");
  expect((screen.getByRole("button", { name: /^היכל השלדים.*בדרך/ }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  expect(other.go).not.toHaveBeenCalled();
});

test("what waits is kept on the device, until nothing does", () => {
  expect(waiting("game")).toBe(false);
  keep("game", { at: 3 });
  expect(kept("game")).toEqual({ at: 3 });
  expect(waiting("game")).toBe(true);
  keep("game", null);
  expect(waiting("game")).toBe(false);
  localStorage.setItem("brainy.kept.game", "{broken");
  expect(kept("game")).toBeUndefined();
});
