import type { Deaf } from "@brainy/ui";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Ears, type EarsEvent, findVoice, type Told, voiceOf } from "./voice";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A recognizer that does only what the test says. */
function fake() {
  const turns: Told[] = [];
  const drop = vi.fn();
  const stop = new AbortController();
  const so = { open: vi.fn(), words: vi.fn() };
  const voice = voiceOf((told) => {
    turns.push(told);
    return drop;
  });
  const got = voice.listen(stop.signal, so).then(
    (words) => words,
    (e: { why: Deaf }) => e.why,
  );
  return { turns, drop, stop, so, got, told: turns[0] as Told };
}

test("the words come while one speaks, and the guesses at the end", async () => {
  const { told, so, got, drop } = fake();
  told.open(false);
  told.words(["סקי"], false);
  told.words([" סקיצה ", "סקיצה", "", "סקי צה"], true);
  expect(await got).toEqual(["סקיצה", "סקי צה"]);
  expect(so.open).toHaveBeenCalledWith(false);
  expect(so.words.mock.calls).toEqual([["סקי"], ["סקיצה"]]);
  expect(drop).toHaveBeenCalledOnce();
});

test("a turn always ends: closed, silent, or with a recognizer that forgot to end", async () => {
  const closed = fake();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(await closed.got).toBe("busy");
  const silent = fake();
  silent.told.open(true);
  await vi.advanceTimersByTimeAsync(15_000);
  expect(await silent.got).toBe("silence");
  const stuck = fake();
  stuck.told.open(true);
  stuck.told.words(["סקיצה"], false);
  await vi.advanceTimersByTimeAsync(12_000);
  expect(await stuck.got).toEqual(["סקיצה"]);
});

test("a busy recognizer is tried once more, and only once", async () => {
  const { turns, told, got } = fake();
  told.end("busy");
  await vi.advanceTimersByTimeAsync(700);
  expect(turns).toHaveLength(2);
  turns[1]?.end("busy");
  expect(await got).toBe("busy");
});

test("whoever leaves turns the microphone off, and nothing comes after it", async () => {
  const { told, stop, so, drop } = fake();
  told.open(true);
  stop.abort();
  told.words(["סקיצה"], true);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(drop).toHaveBeenCalledOnce();
  expect(so.words).not.toHaveBeenCalled();
});

test("in the app it is the recognizer of the phone, and a turn that is over isn't heard", async () => {
  let tell: (e: EarsEvent) => void = () => {};
  const ears = {
    ready: async () => ({ can: true }),
    start: vi.fn(async () => {}),
    drop: vi.fn(async () => {}),
    addListener: (_: string, then: typeof tell) => {
      tell = then;
    },
  } satisfies Ears;
  const voice = await findVoice({ Capacitor: { Plugins: { Ears: ears } } }, false);
  const so = { open: vi.fn(), words: vi.fn() };
  const first = new AbortController();
  void voice?.listen(first.signal, so).catch(() => {});
  first.abort();
  expect(ears.drop).toHaveBeenCalledWith({ turn: 1 });
  const got = voice?.listen(new AbortController().signal, so);
  tell({ turn: 1, kind: "words", words: ["ישן"], last: true });
  tell({ turn: 2, kind: "open", stays: true });
  tell({ turn: 2, kind: "words", words: ["הבונה"], last: true });
  expect(await got).toEqual(["הבונה"]);
  expect(so.words.mock.calls).toEqual([["הבונה"]]);
  expect(ears.start).toHaveBeenLastCalledWith({ turn: 2, language: "he-IL" });
});

test("no microphone where nothing listens, and none on the site for players", async () => {
  class Recognition {}
  const place = { webkitSpeechRecognition: Recognition } as unknown as Parameters<typeof findVoice>[0];
  expect(await findVoice({}, true)).toBeUndefined();
  expect(await findVoice(place, false)).toBeUndefined();
  expect(await findVoice(place, true)).toBeDefined();
  expect(await findVoice({ ...place, Capacitor: {} }, true)).toBeUndefined();
});
