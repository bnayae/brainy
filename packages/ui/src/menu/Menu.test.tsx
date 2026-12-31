import type { MenuTopic } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Voice } from "./Heard";
import { Menu, type MenuPage, MenuPageContext, useMenu } from "./Menu";

const picked = vi.fn();
const topics: MenuTopic[] = [
  {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים?",
    items: [
      { id: "practice", name: "אימון", on: true, loses: "הסיבוב", pick: () => picked("practice") },
      { id: "test", name: "מבחן", loses: "הסיבוב", pick: () => picked("test") },
    ],
  },
  {
    id: "look",
    name: "מראה",
    ask: "איך נראה?",
    items: [
      { id: "real", name: "ריאליסטי", on: true, pick: () => picked("real") },
      { id: "sketch", name: "סקיצה", pick: () => picked("sketch") },
    ],
  },
];
const close = vi.fn();
function Screen({ voice }: { voice?: Voice }) {
  const menu = useMenu(true, close);
  return <Menu topics={topics} menu={menu} voice={voice} />;
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const says = (said: string, choose?: Voice["choose"]): Voice => ({ listen: async () => said, choose });
/** Lets what was promised arrive, and `ms` go by. */
const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

test("first only the topics, then only the choices of the one that was pressed", () => {
  render(<Screen />);
  expect(screen.queryByRole("group")).toBeNull();
  expect(screen.queryByRole("button", { name: "סקיצה" })).toBeNull();
  press("מראה: ריאליסטי");
  expect(screen.getAllByRole("group")).toHaveLength(1);
  expect(button("ריאליסטי").getAttribute("aria-pressed")).toBe("true");
  press("סקיצה");
  expect(picked).toHaveBeenCalledWith("sketch");
  press("חזרה");
  expect(screen.queryByRole("group")).toBeNull();
  expect(close).not.toHaveBeenCalled();
  press("חזרה");
  expect(close).toHaveBeenCalledOnce();
});

test("without a voice there is no microphone", () => {
  render(<Screen />);
  expect(screen.queryByRole("button", { name: "חיפוש בקול" })).toBeNull();
});

test("voice: what was understood is shown, and only then done, by V or by waiting", async () => {
  render(<Screen voice={says("תעבור לסקיצה")} />);
  press("חיפוש בקול");
  await pass();
  expect(screen.getByText("“תעבור לסקיצה”")).toBeTruthy();
  expect(picked).not.toHaveBeenCalled();
  press("כן, לבצע");
  expect(picked.mock.calls).toEqual([["sketch"]]);
  await pass(10_000);
  expect(picked).toHaveBeenCalledOnce();
  press("חיפוש בקול");
  await pass();
  await pass(3900);
  expect(picked).toHaveBeenCalledOnce();
  await pass(200);
  expect(picked).toHaveBeenCalledTimes(2);
});

test("voice: X does nothing, and what is lost waits for a V however long it takes", async () => {
  const view = render(<Screen voice={says("סקיצה")} />);
  press("חיפוש בקול");
  await pass(1000);
  press("לא, לבטל");
  await pass(10_000);
  expect(picked).not.toHaveBeenCalled();
  view.rerender(<Screen voice={says("אני רוצה מבחן")} />);
  press("חיפוש בקול");
  await pass(60_000);
  expect(screen.getByText("הסיבוב יתחיל מחדש")).toBeTruthy();
  expect(picked).not.toHaveBeenCalled();
  press("כן, לבצע");
  expect(picked.mock.calls).toEqual([["test"]]);
});

test("voice: a sentence that isn't clear is asked elsewhere, and only a choice of the menu comes out", async () => {
  const choose = vi.fn(async (_: string, names: string[]) => names.indexOf("מראה: סקיצה"));
  const view = render(<Screen voice={says("שיהיה כמו בעיפרון", choose)} />);
  press("חיפוש בקול");
  await pass();
  expect(choose).toHaveBeenCalledOnce();
  press("כן, לבצע");
  expect(picked.mock.calls).toEqual([["sketch"]]);
  for (const bad of [
    async () => 99,
    async () => null,
    async () => Promise.reject(new Error("no internet")),
  ]) {
    view.rerender(<Screen voice={says("משהו אחר לגמרי", bad)} />);
    press("חיפוש בקול");
    await pass();
    expect(screen.getByText("לא הבנתי")).toBeTruthy();
    press("להקליד");
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("משהו אחר לגמרי");
    press("לנקות את החיפוש");
  }
  expect(picked).toHaveBeenCalledOnce();
});

test("voice: when it can't listen, one can try again or type", async () => {
  const listen = vi.fn<Voice["listen"]>().mockRejectedValueOnce(new Error("no")).mockResolvedValue("סקיצה");
  render(<Screen voice={{ listen }} />);
  press("חיפוש בקול");
  await pass();
  press("שוב");
  await pass();
  expect(screen.getByText("הבנתי")).toBeTruthy();
});

const PageOfApp: MenuPage["Page"] = ({ inside, onInside, onBack }) => (
  <div role="dialog" aria-label={inside ? "בפנים" : "הדף"}>
    <button type="button" onClick={onInside}>
      עוד
    </button>
    <button type="button" onClick={onBack}>
      חזרה
    </button>
  </div>
);
test("a page that the app gives has a button at the foot, and the way back from it is to the game", () => {
  render(
    <MenuPageContext value={{ name: "אודות", Page: PageOfApp }}>
      <Screen />
    </MenuPageContext>,
  );
  press("אודות");
  expect(screen.getByRole("dialog", { name: "הדף" })).toBeTruthy();
  expect(screen.queryByRole("region", { name: "הגדרות" })).toBeNull();
  press("עוד");
  expect(screen.getByRole("dialog", { name: "בפנים" })).toBeTruthy();
  press("חזרה");
  expect(screen.getByRole("dialog", { name: "הדף" })).toBeTruthy();
  expect(close).not.toHaveBeenCalled();
  press("חזרה");
  expect(close).toHaveBeenCalledOnce();
});
test("without such a page there is no button for it", () => {
  render(<Screen />);
  expect(document.querySelector(".b-menu-foot")).toBeNull();
});
