import type { Hall } from "@brainy/world/mirrors";
import type { Sound } from "@brainy/world/street";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import { Session } from "../logic";
import { Scene } from "./scene";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A hall that only writes down what it is asked for. */
function begin() {
  const voice = { say: vi.fn(async () => {}), hush: vi.fn(), missed: false };
  const hall = {
    voice,
    clear: false,
    dark: false,
    way: "",
    say: vi.fn(),
    speak: vi.fn(async (_side: number) => {}),
    quiet: vi.fn(),
    mood: vi.fn(),
    wake: vi.fn(),
    glad: vi.fn(),
  };
  const sound = { play: vi.fn() };
  const session = new Session({
    pairs: game.packs[0]?.items ?? [],
    random: () => 0.9,
    onFinish: () => {},
    onMoment: () => {},
  });
  session.begin("three-tree");
  const scene = new Scene(session, sound as unknown as Sound);
  scene.attach(hall as unknown as Hall);
  const want = session.answer;
  return { hall, voice, session, scene, want, got: want ? 0 : 1 } as const;
}
const word = (f: { mock: { lastCall?: unknown[] } }) => f.mock.lastCall?.[0];

test("a touch on a mirror says its word again, and by ear only what was heard", () => {
  const { hall, voice, session, scene, want, got } = begin();
  scene.hear(got);
  expect(word(hall.speak)).toBe(got);
  session.choose(want);
  session.said();
  session.next();
  hall.speak.mockClear();
  scene.hear(got);
  // The mirrors don't tell which of the two it was.
  expect(hall.speak).not.toHaveBeenCalled();
  expect(word(voice.say)).toBe(session.state.pair[session.state.heard ?? "want"].id);
});

test("the wrong word is heard, and then it comes alive", () => {
  const { hall, session, got } = begin();
  session.choose(got);
  expect(word(hall.speak)).toBe(got);
  expect(word(hall.wake)).toBe(null);
  vi.advanceTimersByTime(2000);
  expect(session.state.step).toBe("oops");
  expect(word(hall.wake)).toBe("tree");
  session.next();
  expect([hall.clear, hall.way]).toEqual([true, "compare"]);
});

test("whoever leaves in the middle hears nothing more, and comes back to what came of it", () => {
  const { voice, session, scene, got } = begin();
  session.choose(got);
  scene.dispose();
  expect(voice.hush).toHaveBeenCalled();
  voice.say.mockClear();
  vi.advanceTimersByTime(5000);
  expect(voice.say).not.toHaveBeenCalled();
  expect(session.state.step).toBe("says");
  const back = new Scene(session, { play: vi.fn() } as unknown as Sound);
  back.attach({ ...begin().hall } as unknown as Hall);
  expect(session.state.step).toBe("oops");
});

test("a hint lets both mirrors say their word, and never shows which one is right", () => {
  const { hall, voice, session, got, want } = begin();
  hall.speak.mockClear();
  session.hint();
  expect(word(voice.say)).toBe("three");
  vi.advanceTimersByTime(3000);
  expect(hall.speak.mock.calls.map(([side]) => side)).toEqual([0, 1]);
  vi.advanceTimersByTime(3000);
  expect(session.state.hint).toBe(false);
  // After a mistake only the one that is left is heard, and that one has to be chosen anyway.
  session.choose(got);
  vi.advanceTimersByTime(2000);
  session.next();
  hall.speak.mockClear();
  session.hint();
  vi.advanceTimersByTime(3000);
  expect(hall.speak.mock.calls.map(([side]) => side)).toEqual([want]);
});
