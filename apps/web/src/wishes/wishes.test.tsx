import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heart } from "../../../../supabase/functions/wishes/heart";
import { About } from "../about/About";
import { he as about } from "../about/words";
import { SENT } from "../notes/send";
import {
  bringBoard,
  giveHeart,
  heartsOf,
  keptBoard,
  myHearts,
  sendHearts,
  type Wish,
  wishesIn,
} from "./board";
import Found from "./Found";
import { findStone, markOf, stones } from "./stones";
import { he, lines } from "./words";

const wish = (id: number, more: Partial<Wish> = {}): Wish => ({
  id,
  title: `משאלה ${id}`,
  kind: "idea",
  state: "noted",
  ...more,
});
const board: Wish[] = [
  wish(1, { title: "לקפוץ", more: "שהדמות תקפוץ מעל שלוליות.", hearts: 41, weeks: [2, 4, 6, 8, 9, 12] }),
  wish(2, { title: "יציאה בקול", state: "building", hearts: 12 }),
  ...[3, 4, 5, 6, 7].map((id) => wish(id)),
  wish(8, { title: "מסך רחב", state: "built", drawing: "M4 6h16v12H4z" }),
];
/** The board as it is given, and what was told to it. */
let given: unknown;
let status: number;
let told: unknown[];
beforeEach(() => {
  [given, status, told] = [board, 200, []];
  vi.stubEnv("VITE_WISHES_URL", "https://x.example/wishes");
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    if (!status) throw new TypeError("no net");
    if (init.method === "POST") told.push(JSON.parse(init.body as string));
    return Response.json(init.method === "POST" ? { said: "kept" } : given, { status });
  });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the board", () => {
  it("takes only what a wish is", () => {
    expect(wishesIn("x")).toEqual([]);
    expect(wishesIn([null, {}, { id: 1 }, { id: 1, title: "א", state: "hidden" }])).toEqual([]);
    expect(
      wishesIn([{ ...wish(1), drawing: 'M0 0" onload="x', hearts: -3, weeks: ["a"], words: "a note" }]),
    ).toEqual([wish(1)]);
    expect(wishesIn(board)).toEqual(board);
  });
  it("stays as it was without the net, and isn't asked for again at once", async () => {
    expect(await bringBoard()).toHaveLength(8);
    given = [];
    expect(await bringBoard()).toHaveLength(8);
    status = 0;
    expect(await bringBoard(0)).toHaveLength(8);
    status = 200;
    expect(await bringBoard(0)).toEqual([]);
  });
  it("counts my heart once, also before the board knows of it", async () => {
    await bringBoard();
    const [one] = board as [Wish];
    giveHeart(1, true);
    expect(heartsOf(one, keptBoard().had, myHearts())).toBe(42);
    await sendHearts();
    expect(told).toEqual([{ wish: 1, sender: expect.stringMatching(/-4/), wants: true }]);
    given = [{ ...one, hearts: 42 }, ...board.slice(1)];
    const [now] = await bringBoard(0);
    expect(heartsOf(now as Wish, keptBoard().had, myHearts())).toBe(42);
    giveHeart(1, false);
    expect(heartsOf(now as Wish, keptBoard().had, myHearts())).toBe(41);
    expect(heartsOf(wish(3), [], [3])).toBeUndefined();
  });
  it("tells a heart later when there is no net now, and only as it is in the end", async () => {
    status = 0;
    giveHeart(3, true);
    await sendHearts();
    giveHeart(3, false);
    await sendHearts();
    status = 200;
    await sendHearts();
    expect(told).toMatchObject([{ wish: 3, wants: false }]);
    await sendHearts();
    expect(told).toHaveLength(1);
  });
  it("the server takes a heart and nothing else", () => {
    const sender = "00000000-0000-4000-8000-000000000001";
    expect(heart({ wish: 3, sender, wants: true, words: "x" })).toEqual({ wish: 3, sender, wants: true });
    for (const bad of [null, 1, {}, { wish: "3", sender, wants: true }, { wish: 0, sender, wants: true }])
      expect(heart(bad)).toBeUndefined();
    expect(heart({ wish: 3, sender: "me", wants: true })).toBeUndefined();
    expect(heart({ wish: 3, sender, wants: 1 })).toBeUndefined();
  });
});

describe("the board inside the About page", () => {
  const show = (inside?: string) => {
    const onInside = vi.fn();
    const onSent = vi.fn();
    const at = (now?: string) => <About inside={now} onInside={onInside} onSent={onSent} onBack={() => {}} />;
    const { rerender } = render(at(inside));
    return { onInside, to: (now?: string) => rerender(at(now)) };
  };
  it("isn't told of while it is empty", async () => {
    given = [];
    show();
    await waitFor(() => expect(localStorage.getItem("brainy.wishes.board")).toBeTruthy());
    expect(screen.queryByRole("button", { name: about.wishes })).toBeNull();
  });
  it("shows the wishes, takes a heart and opens one", async () => {
    const { onInside, to } = show();
    fireEvent.click(await screen.findByRole("button", { name: about.wishes }));
    expect(onInside).toHaveBeenLastCalledWith("wishes");
    to("wishes");
    const mine = await screen.findByRole("button", { name: he.heartOf("לקפוץ") });
    expect(mine.textContent).toBe("41");
    fireEvent.click(mine);
    expect(mine.getAttribute("aria-pressed")).toBe("true");
    expect(mine.textContent).toBe("42");
    // Few hearts aren't told, and what was built takes none.
    expect(screen.getByRole("button", { name: he.heartOf("משאלה 3") }).textContent).toBe("");
    expect(screen.queryByRole("button", { name: he.heartOf("מסך רחב") })).toBeNull();
    fireEvent.click(screen.getByText("לקפוץ"));
    expect(onInside).toHaveBeenLastCalledWith("wishes/1");
    to("wishes/1");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("לקפוץ");
    expect(screen.getByText(he.many(42))).toBeTruthy();
    expect(screen.getByRole("img", { name: he.graph([2, 4, 6, 8, 9, 12]) })).toBeTruthy();
    expect(screen.getByText(he.undo)).toBeTruthy();
    to("wishes/2");
    expect(document.querySelector("[aria-current]")?.textContent).toBe(he.steps[1]);
    expect(screen.queryByRole("img", { name: /לבבות/ })).toBeNull();
    to("wishes");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(about.wishes);
    fireEvent.click(screen.getByRole("button", { name: he.another }));
    expect(onInside).toHaveBeenLastCalledWith("box");
  });
});

describe("the stones", () => {
  const notes = [
    { id: "00000000-0000-4000-8000-00000000000a", kind: "idea" },
    { id: "00000000-0000-4000-8000-00000000000b", kind: "broken" },
  ];
  const helped = () => localStorage.setItem(SENT, JSON.stringify(notes));
  it("come one at a time, each once, to whoever helped", async () => {
    expect(await findStone()).toBeUndefined();
    helped();
    const marks = await Promise.all(notes.map((n) => markOf(n.id)));
    given = [
      wish(8, { state: "built", title: "מסך רחב", drawing: "M4 6h16v12H4z", marks: marks.slice(0, 1) }),
      wish(9, { state: "built", kind: "broken", marks: marks.slice(1) }),
      wish(10, { state: "building", marks }),
      wish(11, { state: "built", marks: ["0123456789abcdef"] }),
    ];
    expect((await findStone())?.id).toBe("first");
    expect((await findStone())?.id).toBe("fixed");
    expect(await findStone()).toMatchObject({ id: "wish-8", name: "מסך רחב", drawing: "M4 6h16v12H4z" });
    expect(await findStone()).toBeUndefined();
    expect(stones()).toHaveLength(3);
  });
  it("the mark is the same one that the database makes", async () => {
    // select left(encode(sha256('00000000-0000-4000-8000-00000000000a'), 'hex'), 16)
    expect(await markOf(notes[0]?.id ?? "")).toBe("1ad35d608dd7b52a");
  });
  it("every drawing is one that the database would take", () => {
    for (const line of Object.values(lines)) expect(line).toMatch(/^[MmLlHhVvCcSsAaZz0-9 .,-]{5,400}$/);
  });
});

it("leaves the stone when its words have gone, so that a child can get to it", () => {
  vi.useFakeTimers();
  const take = vi.fn();
  render(<Found stone={{ id: "first", name: "", tone: "sand", drawing: lines.bulb }} onTake={take} />);
  expect(screen.getByRole("status")).toBeTruthy();
  act(() => void vi.advanceTimersByTime(9000));
  expect(screen.queryByRole("status")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: he.stones.take }));
  expect(take).toHaveBeenCalledOnce();
  vi.useRealTimers();
});
