import type { Rain } from "@brainy/world/rain";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import { expect, it, vi } from "vitest";
import game from "../index";
import { Session } from "../logic";
import { Scene } from "./scene";

/** As the real bay: one thing at a time, and another beginning ends whatever was being shown, which then never tells of its end. */
function bay() {
  let moves: (() => void)[] = [];
  const shows = () => new Promise<void>((done) => void moves.push(done));
  const rain = {
    rings: { show: () => {}, done: [] },
    set: () => {
      moves = [];
    },
    to: async () => {
      moves = [];
      await shows();
      moves = [];
    },
    heat: shows,
    lift: shows,
    blow: shows,
    rain: shows,
    way: shows,
  };
  /** What began first comes to its end. */
  const ends = async () => {
    moves.shift()?.();
    await new Promise((done) => setTimeout(done));
  };
  return { rain: rain as unknown as Rain, ends };
}

it("ends also for whoever presses at once, while the bay is still on its way to the beginning", async () => {
  const session = new Session({ rounds: game.packs[0]?.items ?? [], onFinish: () => {}, onMoment: () => {} });
  const scene = new Scene(session, { play: () => {} } as unknown as Sound);
  const { rain, ends } = bay();
  const town = { power: () => Promise.resolve(), beckon: () => {}, glad: vi.fn() };
  scene.attach(town as unknown as Town, rain);
  session.begin(1);
  await new Promise((done) => setTimeout(done));
  const { needs } = session.state.round;
  if (!needs) throw new Error("nothing is missing");
  session.act(needs);
  await new Promise((done) => setTimeout(done));
  expect(session.state.show).not.toBeNull();
  for (let i = 0; i < 8; i++) await ends();
  expect(session.state.show).toBeNull();
});
