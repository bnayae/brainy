import type { Camera, Scene, WebGLRenderer } from "three";
import type { Player } from "./character";
import { quiet } from "./quiet";
import type { Mixer } from "./tricks/sound";
import type { Warm } from "./warm";

/** The place has just opened, and nobody needs the other powers yet, in milliseconds. */
const FIRST = 1500;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * The other powers of whoever plays come after the place has opened, a little at a time, and never while a power is on its
 * way. When they can't come it goes on with its own.
 */
export async function learn(
  who: Player,
  place: {
    gl: WebGLRenderer;
    scene: Scene;
    camera: Camera;
    warm: Warm;
    /** Where they are heard. */
    mixer: Mixer;
    /** Only this many, the ones that are needed first. */
    most?: number;
    /** Someone else plays, or nobody does any more. */
    gone(): boolean;
    /** A power is on its way. */
    busy(): boolean;
  },
) {
  const { gl, scene, camera, warm, gone, busy } = place;
  // Whoever left has nothing to get ready.
  warm.stop();
  await wait(FIRST);
  if (gone()) return;
  const own = warm.all(who.group);
  try {
    await who.learn({
      most: place.most,
      mixer: place.mixer,
      quiet: async () => {
        await quiet();
        while (busy() && !gone()) await wait(200);
      },
      compile: async (group) => {
        await gl.compileAsync(group, camera, scene);
        await own;
        await warm.all(group);
      },
    });
  } catch (e) {
    if (!gone()) console.warn("The other powers can't come:", e);
  }
}
