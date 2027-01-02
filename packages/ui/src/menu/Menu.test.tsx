import type { MenuTopic } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SettingsButton } from "../index";
import { type Listening, type Voice, VoiceContext, VoiceError } from "./Heard";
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
  return (
    <VoiceContext value={voice}>
      <Menu topics={topics} menu={menu} />
    </VoiceContext>
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const says = (said: string, choose?: Voice["choose"]): Voice => ({ listen: async () => [said], choose });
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

test("a hidden topic has no sign, and the search still finds what is in it", () => {
  topics.push({
    id: "place",
    name: "מקום",
    ask: "לאן?",
    hidden: true,
    items: [{ id: "bridge", name: "רחוב השברים", note: "בדרך לכאן", pick: () => picked("bridge") }],
  });
  render(<Screen />);
  expect(screen.queryByRole("button", { name: /מקום/ })).toBeNull();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "שברים" } });
  press(/^רחוב השברים.*בדרך לכאן/);
  expect(picked).toHaveBeenCalledWith("bridge");
  topics.pop();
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
  await pass(400);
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

test("voice: X drops what was heard and listens again, and what is lost waits for a V however long it takes", async () => {
  const listen = vi
    .fn<Voice["listen"]>()
    .mockResolvedValueOnce(["סקיצה"])
    .mockResolvedValue(["אני רוצה מבחן"]);
  render(<Screen voice={{ listen }} />);
  press("חיפוש בקול");
  await pass();
  await pass(1000);
  press("לא, להקשיב שוב");
  await pass();
  await pass(60_000);
  expect(listen).toHaveBeenCalledTimes(2);
  expect(screen.getByText("הסיבוב יתחיל מחדש")).toBeTruthy();
  expect(picked).not.toHaveBeenCalled();
  press("כן, לבצע");
  expect(picked.mock.calls).toEqual([["test"]]);
});

test("voice: the V is there while one still speaks, and a hasty second tap isn't an answer", async () => {
  let so: Listening | undefined;
  let signal: AbortSignal | undefined;
  const listen: Voice["listen"] = (stop, told) => {
    signal = stop;
    so = told;
    return new Promise(() => {});
  };
  render(<Screen voice={{ listen }} />);
  press("חיפוש בקול");
  await pass();
  expect(screen.getByText("פותחים את המיקרופון")).toBeTruthy();
  await pass(5000);
  expect(screen.getByText("אם הטלפון שואל על המיקרופון, צריך לאשר")).toBeTruthy();
  act(() => so?.open(true));
  expect(screen.getByText("מקשיבים, אפשר לדבר")).toBeTruthy();
  expect(screen.getByText("הקול נשאר בטלפון.")).toBeTruthy();
  act(() => so?.words("אני רוצה"));
  expect(screen.queryByRole("button", { name: "כן, לבצע" })).toBeNull();
  act(() => so?.words("אני רוצה סקיצה"));
  press("כן, לבצע");
  expect(picked).not.toHaveBeenCalled();
  // While it still listens, waiting doesn't say yes.
  await pass(9000);
  expect(picked).not.toHaveBeenCalled();
  press("כן, לבצע");
  expect(picked.mock.calls).toEqual([["sketch"]]);
  expect(signal?.aborted).toBe(true);
});

test("voice: the second guess is taken when the first one says nothing", async () => {
  render(<Screen voice={{ listen: async () => ["סכי צא", "סקיצה"] }} />);
  press("חיפוש בקול");
  await pass();
  await pass(5000);
  expect(picked.mock.calls).toEqual([["sketch"]]);
});

test("voice: a sentence that isn't clear is asked elsewhere, and only a choice of the menu comes out", async () => {
  const choose = vi.fn(async (_: string, names: string[]) => names.indexOf("מראה: סקיצה"));
  const view = render(<Screen voice={says("שיהיה כמו בעיפרון", choose)} />);
  press("חיפוש בקול");
  await pass();
  expect(choose).toHaveBeenCalledOnce();
  await pass(400);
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

test("voice: when it can't listen it says why, and one can try again or type", async () => {
  const listen = vi
    .fn<Voice["listen"]>()
    .mockRejectedValueOnce(new VoiceError("denied"))
    .mockRejectedValueOnce(new VoiceError("language"));
  render(<Screen voice={{ listen }} />);
  press("חיפוש בקול");
  await pass();
  expect(screen.getByText(/^אין רשות למיקרופון/)).toBeTruthy();
  press("שוב");
  await pass();
  // Here trying again would not help.
  expect(screen.queryByRole("button", { name: "שוב" })).toBeNull();
  press("להקליד");
  expect(document.activeElement).toBe(screen.getByRole("textbox"));
});

const PageOfApp: MenuPage["Page"] = ({ inside, onInside, onBack, onClose }) => (
  <div role="dialog" aria-label={inside?.includes("/") ? "עמוק" : inside ? "בפנים" : "הדף"}>
    <button type="button" onClick={() => onInside("more/3")}>
      עוד אחד
    </button>
    <button type="button" onClick={() => onInside("more")}>
      עוד
    </button>
    <button type="button" onClick={onClose}>
      למשחק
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
test("a page inside a page of it closes one at a time", () => {
  render(
    <MenuPageContext value={{ name: "אודות", Page: PageOfApp }}>
      <Screen />
    </MenuPageContext>,
  );
  press("אודות");
  press("עוד");
  press("עוד אחד");
  for (const name of ["עמוק", "בפנים", "הדף"]) {
    expect(screen.getByRole("dialog", { name })).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
    press("חזרה");
  }
  expect(close).toHaveBeenCalledOnce();
});
test("a sign can lead to a page of its own, and what is open inside it closes one at a time", () => {
  topics.push({ id: "mine", name: "שלי", ask: "מה?", items: [{ id: "open", name: "שלי", note: "3 קלפים" }] });
  render(
    <MenuPageContext value={{ name: "אודות", Page: () => null, signs: { mine: PageOfApp } }}>
      <Screen />
    </MenuPageContext>,
  );
  press("שלי");
  press("עוד");
  expect(screen.getByRole("dialog", { name: "בפנים" })).toBeTruthy();
  press("חזרה");
  expect(screen.getByRole("dialog", { name: "הדף" })).toBeTruthy();
  press("חזרה");
  expect(close).toHaveBeenCalledOnce();
  topics.pop();
});
const Shared: MenuPage["Page"] = ({ inside, onInside, onBack }) => (
  <div role="dialog" aria-label={inside}>
    <button type="button" onClick={() => onInside(`${inside}/yes`)}>
      עוד
    </button>
    <button type="button" onClick={onBack}>
      חזרה
    </button>
  </div>
);
test("from a sign with more on it, each choice opens the page, and the way back is through the choices", () => {
  const items = ["mountain", "summary"].map((id) => ({ id, name: id }));
  topics.push({ id: "share", name: "שיתוף", ask: "מה?", items });
  render(
    <MenuPageContext value={{ name: "אודות", Page: () => null, signs: { share: Shared } }}>
      <Screen />
    </MenuPageContext>,
  );
  press("שיתוף");
  press("summary");
  press("עוד");
  expect(screen.getByRole("dialog", { name: "summary/yes" })).toBeTruthy();
  press("חזרה");
  expect(screen.getByRole("dialog", { name: "summary" })).toBeTruthy();
  press("חזרה");
  expect(button("mountain")).toBeTruthy();
  press("חזרה");
  expect(close).not.toHaveBeenCalled();
  press("חזרה");
  expect(close).toHaveBeenCalledOnce();
  topics.pop();
});
test("the button glows after something went well, until it is pressed", () => {
  let now: unknown;
  const told = new Set<() => void>();
  const glad = { now: () => now, on: (one: () => void) => (told.add(one), () => void told.delete(one)) };
  const say = (to: unknown) =>
    act(() => {
      now = to;
      for (const one of told) one();
    });
  render(
    <MenuPageContext value={{ name: "אודות", Page: PageOfApp, glad }}>
      <SettingsButton open={false} onPress={() => {}} />
    </MenuPageContext>,
  );
  const glows = () => button("הגדרות").hasAttribute("data-glad");
  expect(glows()).toBe(false);
  say({});
  expect(glows()).toBe(true);
  press("הגדרות");
  expect(glows()).toBe(false);
  say({});
  expect(glows()).toBe(true);
  say(undefined);
  expect(glows()).toBe(false);
});
test("from deep inside such a page one is back in the game at once", () => {
  render(
    <MenuPageContext value={{ name: "אודות", Page: PageOfApp }}>
      <Screen />
    </MenuPageContext>,
  );
  press("אודות");
  press("עוד");
  press("למשחק");
  expect(close).toHaveBeenCalledOnce();
});
test("the page hears that the menu is about to open, and not that it closes", () => {
  const before = vi.fn();
  const settings = (open: boolean) => (
    <MenuPageContext value={{ name: "אודות", Page: PageOfApp, before }}>
      <SettingsButton open={open} onPress={() => {}} />
    </MenuPageContext>
  );
  const { rerender } = render(settings(false));
  press("הגדרות");
  expect(before).toHaveBeenCalledOnce();
  rerender(settings(true));
  press("הגדרות");
  expect(before).toHaveBeenCalledOnce();
});
test("without such a page there is no button for it", () => {
  render(<Screen />);
  expect(document.querySelector(".b-menu-foot")).toBeNull();
});
