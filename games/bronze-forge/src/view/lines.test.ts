import { expect, test } from "vitest";
import game from "..";
import { answer, type Script, Session, stepOf } from "../logic";
import { lineOf } from "./lines";

const scripts = (game.packs[0]?.items ?? []) as Script[];
const [giant, ...things] = scripts;
/** What is shown on the button, in words. */
const called = { hammer: "הפטיש", cloth: "המטלית", turn: "החץ שמסתובב", balance: "המאזניים" };

test.each(things.map((s) => [s.id, s] as const))("%s: the line names what the button shows", (_, script) => {
  const s = new Session({
    scripts: [giant as Script, script],
    kept: { made: 8 },
    keep() {},
    onFinish() {},
    onMoment() {},
    has: () => true,
    give() {},
    random: () => 0.4,
  });
  s.come();
  const want = answer(script, s.state.order.ask);
  for (const part of ["base", "extra"] as const) s.add(part, want[part] - s.state.mix[part]);
  s.pour();
  s.poured();
  expect(s.state.phase).toBe("strike");
  expect(lineOf(stepOf(s), s)).toContain(called[script.words.strike.tool ?? "hammer"]);
  s.strike();
  s.cast();
  s.goOn();
  for (const attempt of script.thing?.tries ?? []) {
    expect(s.attempt?.id).toBe(attempt.id);
    s.expect(0);
    if (attempt.press) expect(lineOf(stepOf(s), s)).toContain(called[attempt.act?.tool ?? "hammer"]);
    s.strike();
    s.shown();
    s.goOn();
  }
  expect(s.state.phase).toBe("why");
});
