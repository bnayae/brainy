import type { MakePlay, Play, PlayOptions } from "@brainy/world/town/plays";
import * as T from "three";
import { expect, test, vi } from "vitest";
import { together } from "./together";

/** What one asks of a play with a button, and with the help. */
const ASKED = ["act", "hint", "example", "easier", "point"] as const;

/** A play that somebody is at on one side of the street. */
const play = (at: (x: number) => boolean, id = "") => {
  const called = vi.fn();
  const calls = { act: vi.fn(), hint: vi.fn(), example: vi.fn(), easier: vi.fn(), point: vi.fn() };
  const make: MakePlay = () => {
    let on = false;
    return {
      get on() {
        return on;
      },
      side: 0,
      facing: () => null,
      step: (_dt: number, { x, z }: T.Vector3) => {
        on = z < 100 && at(x);
      },
      goals: [{ id, name: id, drawing: "", at: [0, 0], sight: [0, 0, 0] }],
      calls: called,
      tap: () => null,
      dispose() {},
      ...calls,
    } as Play;
  };
  return { calls, called, make };
};

test("the button and the whole help belong to the one of the two that somebody is at", () => {
  const way = play((x) => x < 0);
  const beside = play((x) => x > 0);
  const both = together(
    way.make,
    beside.make,
  )({
    stage: { scene: { scene: new T.Scene() } },
    memory: { read: () => null, write() {} },
    onTask() {},
  } as unknown as PlayOptions);
  const cam = new T.PerspectiveCamera();
  for (const [x, here, there] of [
    [-5, way, beside],
    [5, beside, way],
  ] as const) {
    both.step(0.1, new T.Vector3(x, 0, 0), cam);
    both.act();
    both.hint();
    both.example?.("open");
    both.easier?.();
    both.point?.("a");
    for (const name of ASKED) {
      expect(here.calls[name], name).toHaveBeenCalledOnce();
      expect(there.calls[name], name).toHaveBeenCalledTimes(x < 0 ? 0 : 1);
    }
  }
});

test("one is led to all that there is in both of them, and each hears who is called", () => {
  const way = play(() => false, "way");
  const beside = play(() => false, "beside");
  const both = together(
    way.make,
    beside.make,
  )({
    stage: { scene: { scene: new T.Scene() } },
    memory: { read: () => null, write() {} },
    onTask() {},
  } as unknown as PlayOptions);
  expect(both.goals.map((g) => g.id)).toEqual(["way", "beside"]);
  both.calls("beside");
  for (const { called } of [way, beside]) expect(called).toHaveBeenCalledWith("beside");
});

test("a jump counts where somebody is, and nowhere else", () => {
  const way = play((x) => x < 0);
  const beside = play((x) => x > 0);
  const counts: MakePlay = (o) => Object.assign(beside.make(o), { leaps: () => [7, 7] as [number, number] });
  const both = together(
    way.make,
    counts,
  )({
    stage: { scene: { scene: new T.Scene() } },
    memory: { read: () => null, write() {} },
    onTask() {},
  } as unknown as PlayOptions);
  const cam = new T.PerspectiveCamera();
  both.step(0.1, new T.Vector3(5, 0, 0), cam);
  expect(both.leaps?.([5, 0], 0, false)).toEqual([7, 7]);
  both.step(0.1, new T.Vector3(-5, 0, 0), cam);
  expect(both.leaps?.([-5, 0], 0, false)).toBe(null);
});
