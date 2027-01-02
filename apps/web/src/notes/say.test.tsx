import {
  type Deaf,
  type Listening,
  listening,
  reasons,
  type Voice,
  VoiceContext,
  VoiceError,
} from "@brainy/ui";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { voiceOf } from "../voice";
import { Box } from "./Box";
import { he } from "./words";

/** One sentence that is listened to, and the test says how it goes. */
interface Turn extends Listening {
  signal: AbortSignal;
  end(words: string): Promise<void>;
  fail(why: Deaf): Promise<void>;
}
let turns: Turn[];
const voice: Voice = {
  listen: (signal, so) =>
    new Promise((done, lost) => {
      let best = "";
      const settle = (then: () => void) => act(async () => then());
      const words = (said: string) => {
        best = said;
        act(() => so.words(said));
      };
      signal.addEventListener("abort", () => (best ? done([best]) : lost(new VoiceError("silence"))));
      turns.push({
        signal,
        open: (stays) => act(() => so.open(stays)),
        words,
        end: (said) => {
          words(said);
          return settle(() => done([said]));
        },
        fail: (why) => settle(() => (best ? done([best]) : lost(new VoiceError(why)))),
      });
    }),
};
const at = (n: number) => turns[n] as Turn;
const button = (name: string) => screen.queryByRole("button", { name });
const press = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const field = () => screen.getByRole("textbox", { name: he.add }) as HTMLTextAreaElement;
const show = (with_: Voice | undefined = voice) =>
  render(
    <VoiceContext value={with_}>
      <Box onSent={() => {}} />
    </VoiceContext>,
  );
beforeEach(() => {
  turns = [];
});
afterEach(() => {
  // What was written and not sent stays for the next time, and here there is none.
  fireEvent.change(field(), { target: { value: "" } });
  cleanup();
  vi.useRealTimers();
});

test("one speaks, and after every pause what comes next is added", async () => {
  show();
  fireEvent.change(field(), { target: { value: "שלום" } });
  await press(he.say);
  expect(screen.getByText(listening.opens)).toBeTruthy();
  at(0).open(false);
  expect(screen.getByText(he.hears.goes)).toBeTruthy();
  at(0).words("הגשר");
  expect(field().value).toBe("שלום הגשר");
  // The recognizer changes its mind while one speaks.
  at(0).words("הגשר לא");
  expect(field().value).toBe("שלום הגשר לא");
  await at(0).end("הגשר לא נפתח");
  expect(turns).toHaveLength(2);
  at(1).words("גם כשעניתי נכון");
  expect(field().value).toBe("שלום הגשר לא נפתח גם כשעניתי נכון");
  // Done in the middle: what is seen stays, and the microphone is off.
  await press(he.stop);
  expect(at(1).signal.aborted).toBe(true);
  expect(field().value).toBe("שלום הגשר לא נפתח גם כשעניתי נכון");
  expect(turns).toHaveLength(2);
  expect(button(he.say)).toBeTruthy();
});

test("silence after words ends it quietly, and silence alone is told", async () => {
  show();
  await press(he.say);
  await at(0).end("עוד שירים");
  await at(1).fail("silence");
  expect(screen.getByText(`${he.sayHow} ${he.noNeed}`)).toBeTruthy();
  expect(field().value).toBe("עוד שירים");
  await press(he.say);
  await at(2).fail("silence");
  expect(screen.getByText(reasons.silence)).toBeTruthy();
  expect(field().value).toBe("עוד שירים");
});

test.each(["denied", "network", "language", "busy"] as const)(
  "%s: it is told, and the words stay",
  async (why) => {
    show();
    await press(he.say);
    await at(0).end("עוד שירים");
    await at(1).fail(why);
    expect(screen.getByText(reasons[why])).toBeTruthy();
    expect(field().value).toBe("עוד שירים");
    expect(turns).toHaveLength(2);
    // Typing goes on, and the line goes away.
    fireEvent.change(field(), { target: { value: "עוד שירים!" } });
    expect(screen.getByText(`${he.sayHow} ${he.noNeed}`)).toBeTruthy();
  },
);

test("whoever goes into the words to change them isn't written over", async () => {
  show();
  await press(he.say);
  at(0).words("עוד שירים");
  const late = at(0);
  await act(async () => field().focus());
  expect(late.signal.aborted).toBe(true);
  fireEvent.change(field(), { target: { value: "עוד ריקודים" } });
  late.words("עוד שירים בבקשה");
  expect(field().value).toBe("עוד ריקודים");
});

test("a long note stops where there is no more room, and says so", async () => {
  show();
  await press(he.say);
  await at(0).end("א".repeat(300));
  at(1).words("ב".repeat(150));
  expect(field().value).toHaveLength(451);
  await act(async () => at(1).words("ב".repeat(260)));
  expect(field().value).toHaveLength(500);
  expect(screen.getByText(he.full)).toBeTruthy();
  expect(turns).toHaveLength(2);
});

test("what nobody needs is taken out of what was said too", async () => {
  show();
  await press(he.say);
  await at(0).end("הטלפון שלי 050-123 4567");
  await press(he.stop);
  expect(field().value).toBe("הטלפון שלי •••");
  expect(screen.getByText(he.gone.phone)).toBeTruthy();
});

test("the words can be wiped off, and come back", async () => {
  show();
  expect(button(he.wipe)).toBeNull();
  await press(he.say);
  await at(0).end("עוד שירים");
  await press(he.stop);
  await press(he.wipe);
  expect(field().value).toBe("");
  await press(he.unwipe);
  expect(field().value).toBe("עוד שירים");
});

test("leaving the page or the app turns the microphone off", async () => {
  const { unmount } = show();
  await press(he.say);
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  vi.restoreAllMocks();
  expect(at(0).signal.aborted).toBe(true);
  expect(turns).toHaveLength(1);
  await press(he.say);
  unmount();
  expect(at(1).signal.aborted).toBe(true);
  show();
});

test("where nothing can hear there is no microphone and no word of it", () => {
  render(<Box onSent={() => {}} />);
  expect(button(he.say)).toBeNull();
  expect(screen.getByText(he.noNeed)).toBeTruthy();
  expect(field().placeholder).toBe(he.add);
});

test("with the real listening: a minute of speech with pauses, and a recognizer that is busy between them", async () => {
  vi.useFakeTimers();
  let heard = 0;
  // Every second turn is refused once, as phones do right after a sentence.
  let refuse = false;
  show(
    voiceOf((told) => {
      const ids: ReturnType<typeof setTimeout>[] = [];
      const later = (ms: number, then: () => void) => ids.push(setTimeout(then, ms));
      if (refuse) {
        refuse = false;
        later(10, () => told.end("busy"));
      } else {
        refuse = true;
        const mine = ++heard;
        later(50, () => told.open(false));
        if (mine > 12) later(5000, () => told.end("silence"));
        else {
          later(2000, () => told.words([`חלק`], false));
          later(4000, () => told.words([`חלק ${mine}`], true));
        }
      }
      return () => ids.forEach(clearTimeout);
    }),
  );
  await press(he.say);
  await act(async () => void (await vi.advanceTimersByTimeAsync(80_000)));
  expect(field().value).toBe(Array.from({ length: 12 }, (_, i) => `חלק ${i + 1}`).join(" "));
  expect(button(he.say)).toBeTruthy();
});
