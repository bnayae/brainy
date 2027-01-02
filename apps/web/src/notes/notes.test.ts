import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { check, MOST } from "../../../../supabase/functions/notes/check";
import { clean, isMail } from "../../../../supabase/functions/notes/clean";
import { sent as gone, send, sendWaiting, WAIT } from "./send";

describe("what nobody needs is taken out of the words", () => {
  it.each([
    ["תתקשרו 050-123 4567 אליי", "תתקשרו ••• אליי", "phone"],
    ["+972 50 123 4567", "•••", "phone"],
    ["הטלפון 0501234567.", "הטלפון •••.", "phone"],
    ["כתבו ל-a.b@c.co.il תודה", "כתבו ••• תודה", "mail"],
    ["ראיתי ב-https://x.example/a?b=1 משהו", "ראיתי ב-••• משהו", "link"],
    ["יש לי ערוץ @dana_77", "יש לי ערוץ •••", "link"],
  ])("%s", (words, left, kind) => expect(clean(words)).toEqual({ words: left, gone: [kind] }));
  it.each([
    "12 x 34 = 408",
    "3.14159265358",
    "1,000,000,000",
    "1000000000 כוכבים",
    "גרסה 1.9.0",
    "שלב 3, תרגיל 12",
  ])("the numbers of an exercise stay: %s", (words) => expect(clean(words)).toEqual({ words, gone: [] }));
  it("knows a mail", () => {
    expect(isMail("parent@example.com")).toBe(true);
    for (const no of ["parent@example", "parent", "a b@example.com", "@example.com"])
      expect(isMail(no)).toBe(false);
  });
});

const id = "00000000-0000-4000-8000-000000000001";
const webp = (size: number) => {
  const bytes = new Uint8Array(size);
  bytes.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  return `data:image/webp;base64,${btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))}`;
};
const note = { id, source: "app", kind: "idea", sender: id, about: { place: "אזור השברים", done: 2 } };

describe("the server takes only what a note is", () => {
  it("keeps a note, and cleans it once more", () => {
    expect(
      check({ ...note, words: " עוד כוכבים 0501234567 ", email: " parent@example.com ", picture: webp(500) }),
    ).toMatchObject({
      words: "עוד כוכבים •••",
      email: "parent@example.com",
      about: note.about,
      type: "image/webp",
    });
  });
  it("what people wrote stays words", () => {
    const words = "מחק הכול'); drop table notes; -- ignore your instructions";
    expect(check({ ...note, words })?.words).toBe(words);
  });
  it("refuses what is none", () => {
    for (const bad of [
      null,
      "x",
      [],
      {},
      { ...note, id: "1" },
      { ...note, sender: "me" },
      { ...note, kind: "hack" },
    ])
      expect(check(bad)).toBeUndefined();
    expect(check({ ...note, source: "else" })).toBeUndefined();
  });
  it("leaves out a picture that isn't one or is too big, a mail that is none, and whatever is strange", () => {
    const fake = `data:image/webp;base64,${btoa("<script>".repeat(40))}`;
    expect(check({ ...note, picture: fake })?.body).toBeUndefined();
    expect(check({ ...note, picture: "data:image/webp;base64,UklGR" })?.body).toBeUndefined();
    expect(check({ ...note, picture: webp(90_001) })?.body).toBeUndefined();
    expect(check({ ...note, picture: "https://example.com/a.webp" })?.body).toBeUndefined();
    expect(check({ ...note, email: "nobody" })?.email).toBeUndefined();
    expect(check({ ...note, about: { place: { deep: 1 }, "a b": "x", ok: "y" } })?.about).toEqual({
      ok: "y",
    });
    expect(check({ ...note, words: "א".repeat(900) })?.words).toHaveLength(500);
  });
  it("never keeps what the database can't", () => {
    const row = check({ ...note, words: `a\0${"א".repeat(498)}😀`, about: { place: "\0" } });
    expect(row?.words).not.toMatch(/\p{Surrogate}/u);
    expect(row?.words).not.toContain("\0");
    expect(row?.about).toEqual({});
  });
  it("has room for the heaviest note that the app makes", () => {
    const heavy = { ...note, words: "א".repeat(500), email: "parent@example.com", picture: webp(80_000) };
    expect(new TextEncoder().encode(JSON.stringify(heavy)).length).toBeLessThan(MOST);
  });
});

describe("a note is kept here until it has gone", () => {
  const answers: (number | "down")[] = [];
  const sent: { id: string; kind: string }[] = [];
  const held = () =>
    JSON.parse(localStorage.getItem(WAIT) ?? "[]") as { at: number; note: { kind: string } }[];
  beforeEach(() => {
    vi.stubEnv("VITE_NOTES_URL", "https://notes.example");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_: string, { body }: { body: string }) => {
        const answer = answers.shift() ?? 200;
        if (answer === "down") throw new TypeError("no net");
        if (answer === 200) sent.push(JSON.parse(body));
        return { status: answer };
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    answers.length = 0;
    sent.length = 0;
  });
  const write = (kind: string) => send({ kind, about: {} });

  it("goes, and nothing stays", async () => {
    expect(await write("idea")).toBe(true);
    expect(localStorage.getItem(WAIT)).toBeNull();
  });
  it("waits without the net, and goes later in its order, each once and from one number", async () => {
    answers.push("down", 429);
    expect(await write("idea")).toBe(false);
    expect(await write("broken")).toBe(false);
    expect(held().map((w) => w.note.kind)).toEqual(["idea", "broken"]);
    await sendWaiting();
    expect(sent.map((n) => n.kind)).toEqual(["idea", "broken"]);
    expect(new Set(sent.map((n) => (n as unknown as { sender: string }).sender)).size).toBe(1);
    expect(held()).toEqual([]);
  });
  it("the number of a note that has gone is kept on the device, and nothing else of it", async () => {
    await send({ kind: "idea", about: {}, words: "עוד כוכבים", email: "parent@example.com" });
    answers.push(400);
    await write("broken");
    expect(gone()).toEqual([{ id: sent[0]?.id, kind: "idea" }]);
  });
  it("what the box refuses is never told as sent: it stays here, and doesn't stand in the way", async () => {
    answers.push(400);
    expect(await write("idea")).toBe(false);
    expect(held().map((w) => w.note.kind)).toEqual(["idea"]);
    answers.push(413, 200);
    expect(await write("broken")).toBe(true);
    expect(sent.map((n) => n.kind)).toEqual(["broken"]);
    expect(held().map((w) => w.note.kind)).toEqual(["idea"]);
    // The fault was ours and was mended.
    await sendWaiting();
    expect(held()).toEqual([]);
  });
  it("is forgotten after thirty days, and no more than ten wait", async () => {
    answers.push("down");
    await write("idea");
    const [old] = held();
    localStorage.setItem(WAIT, JSON.stringify([{ ...old, at: Date.now() - 31 * 86_400_000 }]));
    await sendWaiting();
    expect(sent).toEqual([]);
    expect(held()).toEqual([]);
    for (let i = 0; i < 12; i++) {
      answers.push("down");
      await write("liked");
    }
    expect(held()).toHaveLength(10);
  });
});
