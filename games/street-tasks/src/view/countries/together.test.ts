import type { MakePlay, Play, PlayOptions } from "@brainy/world/town/plays";
import * as T from "three";
import { expect, test, vi } from "vitest";
import { together } from "./together";

/** A play that somebody is at on one side of the street. */
const play = (at: (x: number) => boolean) => {
  const calls = { act: vi.fn(), hint: vi.fn(), example: vi.fn(), easier: vi.fn() };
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
      tap: () => null,
      dispose() {},
      ...calls,
    } as Play;
  };
  return { calls, make };
};

test("the button and the help belong to the one of the two that somebody is at", () => {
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
    for (const name of ["act", "hint", "example", "easier"] as const) {
      expect(here.calls[name], name).toHaveBeenCalledOnce();
      expect(there.calls[name], name).toHaveBeenCalledTimes(x < 0 ? 0 : 1);
    }
  }
});
