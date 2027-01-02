import type { BagPage, ContentPack, Finds, FoundThing } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fields as game } from "../../index";
import { fields } from "../../logic";
import { pick, pickTest } from "../../logic/fields/course";
import { together } from "../../logic/fields/together";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so these rounds are played on paper, as on a phone that can't show the fields.
type FieldItem = fields.FieldItem;
const content = game.packs[0] as ContentPack<FieldItem>;
const { area } = fields;
/** What is asked here is made while one plays. */
const pool = fields.made();
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const amount = () => Number(screen.getByRole("status", { name: "כמה מים" }).textContent);
function send(n: number) {
  for (let i = 0; i < 60 && amount() !== n; i++) {
    const by = n - amount();
    press(by >= 10 ? "עוד עשר" : by > 0 ? "עוד אחד" : by <= -10 ? "פחות עשר" : "פחות אחד");
  }
  expect(amount()).toBe(n);
  press("לשלוח את המים");
}
/** What is calculated, which is written number by number. */
const math = () => document.querySelector(".ga-math bdi")?.textContent;
const start = (more = {}, demo = false) => {
  if (!demo) localStorage.setItem("brainy.demo.geometry-fields", fields.stages.join(" "));
  const onFinish = vi.fn();
  const { container } = render(<Game content={content} look="city" onFinish={onFinish} {...more} />);
  return { onFinish, many: (name: string) => container.querySelectorAll(`.ga-paper .${name}`).length };
};

test("half a field: one half lies on the other, all of it is too much, and then it is right", async () => {
  const { many } = start();
  const first = pick(pool, "half", new Set(), Math.random, true);
  expect(many("ga-tree")).toBe(5);
  press("לסובב חצי על חצי");
  expect(await screen.findByText(/שני החצאים שווים בדיוק/)).toBeTruthy();
  expect(many("ga-marked")).toBeGreaterThan(area(first));
  send(first.w * first.h);
  await screen.findByText("המים עברו גם לחצי השני.");
  expect(many("ga-spilled")).toBe(many("ga-lit"));
  press("לנסות שוב");
  send(area(first));
  await screen.findByText(`בול! ${area(first)} מנות`);
  expect(many("ga-spilled")).toBe(0);
  // How one knows it: a wrong way first, and then the right one.
  press("ואיך יודעים?");
  expect(screen.getByRole("region", { name: "הסבר" }).textContent).toMatch(
    `בוחרים את הדרך שמביאה ל־${area(first)}`,
  );
  press(new RegExp(`${first.w} × ${first.h}$`));
  expect(screen.getByText(/ככה סופרים את כל השדה/)).toBeTruthy();
  press(/ : 2$/);
  await waitFor(() => expect(math()).toBe(`${first.w} × ${first.h} : 2 = ${area(first)}`));
  press("עוד פעם");
  expect(screen.getByText(`שדה של ${first.w} על ${first.h} מטר`, { exact: false })).toBeTruthy();
  send(area(first));
  await waitFor(() => expect(math()).toBe(`${first.w} × ${first.h} : 2 = ${area(first)}`));
  press("לשדה הבא");
  expect(screen.getByRole("heading", { name: "כמה מנות מים צריך החצי המסומן?" })).toBeTruthy();
});

test("roads: the parts are pushed together, and a field like it is solved step after step", async () => {
  start();
  press("הגדרות");
  press(/^לימוד/);
  press(/^אימון/);
  press("שתי דרכים");
  const first = pick(pool, "cross", new Set(), Math.random, true);
  press("להצמיד את החלקים");
  await screen.findByText(`החלקים נצמדו למלבן אחד של ${first.w - 1} על ${first.h - 1}`);
  for (const [more, on] of [
    [2, "לנסות שוב"],
    [3, "פותרים יחד דומה"],
  ] as const) {
    send(area(first) + more);
    await screen.findByRole("button", { name: on });
    press(on);
  }
  const others = pool.filter((i) => i.use === "cross" && area(i) !== area(first) && area(i) < 40);
  const like = others[Math.floor(others.length / 2)] as FieldItem;
  for (const step of together(like).steps) {
    expect(screen.getByRole("heading", { name: step.title })).toBeTruthy();
    press(`${step.answer}`);
  }
  press("בחזרה לשדה");
  send(area(first));
  await screen.findByText(`בול! ${area(first)} מנות`);
});

test("a test of five fields without help, and then the score", async () => {
  const { onFinish } = start();
  const items = pickTest(pool, "trees", new Set(), Math.random);
  press("הגדרות");
  press(/^לימוד/);
  press(/^מבחן/);
  press("משולשים");
  for (const [i, item] of items.entries()) {
    await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(`${i}`));
    expect(screen.queryByRole("button", { name: "לסובב חצי על חצי" })).toBeNull();
    send(i === 2 ? item.w * item.h : area(item));
    await screen.findByText("הכמות נשמרה");
    // After two of the five one tells how it was calculated.
    if (i === 1 || i === 3) {
      await screen.findByRole("region", { name: "הסבר" });
      press(/ : 2$/);
    }
  }
  await waitFor(
    () => expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 4, total: 5 })),
    { timeout: 3000 },
  );
  press("לסיכום");
  expect(screen.getAllByText("✓ בול")).toHaveLength(4);
  expect(screen.getByText(/הסברים נכונים: 2 מתוך 2/)).toBeTruthy();
}, 20_000);

test("the way back leads to the stage, wherever it is on the list", () => {
  const go = [vi.fn(), vi.fn()];
  const ways = ["geometry-triangles", "geometry-areas"].map((id, i) => ({
    id,
    title: id,
    summary: "",
    go: go[i],
  }));
  start({ ways });
  press("חזרה");
  expect(go[0]).not.toHaveBeenCalled();
  expect(go[1]).toHaveBeenCalledOnce();
});

test("who came from another place in the world goes back there, and not to the stage", () => {
  const go = [vi.fn(), vi.fn()];
  const ways = ["geometry-areas", "square"].map((id, i) => ({ id, title: id, summary: "", go: go[i] }));
  start({ ways, from: "square" });
  press("חזרה");
  expect(go[0]).not.toHaveBeenCalled();
  expect(go[1]).toHaveBeenCalledOnce();
  // The next time it was the stage that led here.
  cleanup();
  start({ ways, from: "geometry-areas" });
  press("חזרה");
  expect(go[0]).toHaveBeenCalledOnce();
});

test("the first time there is a demonstration on paper too, and it can be left", async () => {
  start({}, true);
  expect(await screen.findByText(/משקים רק את החצי המסומן/)).toBeTruthy();
  expect(screen.queryByRole("status", { name: "כמה מים" })).toBeNull();
  expect(screen.getByRole("img", { name: "צעד 1 מתוך 5" })).toBeTruthy();
  press("הבא");
  expect(await screen.findByText(/^קודם כל השדה/)).toBeTruthy();
  press("הקודם");
  expect(await screen.findByText(/משקים רק את החצי המסומן/)).toBeTruthy();
  press("לדלג");
  expect(screen.getByRole("heading", { name: "כמה מנות מים צריך החצי המסומן?" })).toBeTruthy();
  expect(localStorage.getItem("brainy.demo.geometry-fields")).toBe("half");
  press("עזרה");
  press("איך מחשבים?");
  expect(await screen.findByText(/משקים רק את החצי המסומן/)).toBeTruthy();
});

/** Plays a whole round on paper, each field right at once, and tells how one knows it. */
async function round() {
  for (let i = 0; i < 8; i++) {
    const [told] = screen.getAllByText(/^שדה של \d+ על/).map((e) => e.textContent ?? "");
    const [w, h] = (told?.match(/\d+/g) ?? []).map(Number) as [number, number];
    const trees = /עצים/.test(told ?? "");
    const across = Number(told?.match(/ואורכה (\d+)/)?.[1]);
    send(trees ? (w * h) / 2 : across ? w * h - across : (w - 1) * (h - 1));
    await screen.findByText(/^בול!/);
    const why = screen.queryByRole("button", { name: "ואיך יודעים?" });
    if (why) {
      fireEvent.click(why);
      for (const b of screen.getAllByRole("button").filter((e) => e.className.includes("ga-reason")))
        if (screen.queryByRole("region", { name: "הסבר" })) fireEvent.click(b);
    }
    press(/^(לשדה הבא|לשלב הבא.*|לסיכום)$/);
  }
}

const Thing = ({ found, onPress }: FoundThing) => (
  <button type="button" onClick={onPress}>
    {found.say}
  </button>
);
const Page = ({ open, comes, give, onClose }: BagPage) => (
  <section aria-label="התיק">
    <output>{`${open} ${comes?.id}`}</output>
    <button type="button" onClick={() => give?.go("clover")}>
      {give?.to}
    </button>
    <button type="button" onClick={onClose}>
      לסגור
    </button>
  </section>
);

test("at the end of a round there is what was found, the two ways on are alike, and the bag opens from it", async () => {
  const moments: string[] = [];
  const took = vi.fn();
  const swapped = vi.fn(() => true);
  const finds: Finds = {
    held: { milk: 0, clover: 1, apple: 0 },
    found: {
      id: "clover",
      say: "מצאת זר תלתן",
      did: "הסברת למה זה עובד.",
      first: "לפעמים מוצאים.",
      picture: "x",
    },
    take: took,
    swap: swapped,
    Page,
    Thing,
  };
  const onLeave = vi.fn();
  start({ finds, onMoment: (m: string) => moments.push(m), onLeave });
  await round();
  expect(screen.getByRole("heading", { name: "כל השדות פורחים" })).toBeTruthy();
  expect(moments).toContain("knows-why");
  expect(screen.getByText("הסברת למה זה עובד. לפעמים מוצאים.")).toBeTruthy();
  expect(took).toHaveBeenCalled();
  const [again, enough] = ["עוד סיבוב", "מספיק להיום"].map((name) => screen.getByRole("button", { name }));
  expect(again?.className).toBe(enough?.className);
  expect(again?.dataset.look).toBe(enough?.dataset.look);
  // The bag, and a bunch of clover for the cow: without 3D the milk is there at once.
  press("מצאת זר תלתן");
  expect(screen.getByRole("region", { name: "התיק" }).textContent).toContain("null undefined");
  press("לתת לפרה");
  await waitFor(() => expect(screen.getByRole("status", { name: "" }).textContent).toBe("null milk"));
  expect(swapped).toHaveBeenCalledWith("clover");
  press("לסגור");
  expect(screen.queryByRole("region", { name: "התיק" })).toBeNull();
}, 20_000);

test("when nothing was found nothing is said about it", async () => {
  const finds: Finds = {
    held: {},
    found: null,
    take: vi.fn(),
    swap: vi.fn(() => false),
    Page: () => null,
    Thing,
  };
  const onLeave = vi.fn();
  start({ finds, onLeave });
  await round();
  expect(document.body.textContent).not.toMatch(/מצאת|תיק/);
  press("מספיק להיום");
  expect(onLeave).toHaveBeenCalledOnce();
}, 20_000);
