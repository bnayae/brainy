import { expect, test, vi } from "vitest";
import pack from "../packs/rounds.json";
import { onTheWall, Session, shines, solve } from ".";
import { round } from "./round";

const start = () => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  let time = 0;
  const session = new Session({
    rounds: pack.items.map((r) => round.parse(r)),
    onFinish,
    onMoment,
    now: () => time,
  });
  return { session, onFinish, onMoment, wait: (ms: number) => (time += ms) };
};

test("the circuit on the wall works only while its switch is closed", () => {
  expect(shines(false)).toBe(false);
  expect(shines(true)).toBe(true);
  // The same current everywhere in the loop, and none of it anywhere while there is one gap.
  const { amps, short, burnt } = solve(onTheWall(true));
  expect([amps.up, amps.lamp, amps.down, amps.switch, amps.back]).toEqual([2, 2, 2, 2, 2]);
  expect([short, burnt]).toEqual([false, []]);
  expect(Object.values(solve(onTheWall(false)).amps).every((a) => Math.abs(a) < 1e-9)).toBe(true);
});
test("it says what is made and why, then that it was made and why it works", () => {
  const { session, onFinish, onMoment, wait } = start();
  expect(session.told).toEqual({ title: "מחזירים את האור לרחוב", more: "המעגל פתוח, ולזרם אין דרך שלמה" });
  // Nothing has arrived while it is open.
  session.arrived();
  expect(session.state.lit).toBe(false);
  session.press();
  expect(session.told.more).toBe("המעגל נסגר, והזרם זורם בכולו בבת אחת");
  expect(onFinish).not.toHaveBeenCalled();
  wait(4000);
  session.arrived();
  expect(session.told).toEqual({ title: "החזרת את האור לרחוב", more: "המעגל סגור, ולזרם יש דרך שלמה" });
  expect(onFinish).toHaveBeenCalledExactlyOnceWith({ correct: 1, total: 1, durationMs: 4000 });
  expect(onMoment).toHaveBeenCalledExactlyOnceWith("switch");
});
test("it may be opened again, and that isn't a mistake", () => {
  const { session, onFinish } = start();
  session.press();
  session.arrived();
  session.press();
  expect(session.state).toMatchObject({ closed: false, lit: false, done: true });
  expect(session.told.more).toContain("נעצר בכל מקום");
  session.press();
  session.arrived();
  expect(onFinish).toHaveBeenCalledTimes(1);
  session.begin();
  expect(session.state.done).toBe(false);
});
test("the hint says where to look, and not what to press", () => {
  const { session } = start();
  expect(session.hints).toBe(true);
  session.hint();
  expect(session.hints).toBe(false);
  expect(session.told.more).toMatch(/איפה/);
  expect(session.told.more).not.toMatch(/מפסק|לוחצים/);
});
