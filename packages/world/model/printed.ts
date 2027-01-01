import { AmbientLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { characterById, summon } from "../src/characters";

// The figures that the press of the street of words prints, one pose after another. printed.mjs opens this page.
const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setSize(700, 700, false);
const scene = new Scene();
scene.add(new AmbientLight(0xffffff, 1));
const eye = new PerspectiveCamera(17, 1, 0.1, 50);
eye.position.set(0, 1.35, 9);
eye.lookAt(0, 1.15, 0);
const paint = { inked: false, light: new Vector3(-0.52, 0.62, 0.52), shadow: 0 };

/** `act`: what it does after standing for a moment. */
async function pose(
  id: string,
  act: string,
  steps: number,
  facing: number,
  hand: [number, number, number] = [0, 0, 0],
) {
  // biome-ignore lint/suspicious/noExplicitAny: the colours of the place are all left as they are
  const who = await summon(characterById(id), paint as any, () => false, new AbortController().signal);
  scene.add(who.group);
  who.group.traverse((o) => {
    // biome-ignore lint/suspicious/noExplicitAny: only meshes have one
    if ((o as any).material?.stencilWrite) o.visible = false;
  });
  const go = (n: number, speed: number) => {
    for (let i = 0; i < n; i++)
      who.move(1 / 30, { x: 0, y: 0, z: 0, facing, speed, turn: 0 }, { upright: true });
  };
  go(20, 0);
  if (act === "mouth")
    // The hand goes to the mouth instead of waving.
    who.over(({ motion }) => ({
      get look(): [number, number] {
        motion.reach.to.set(...hand);
        motion.reach.open = 0.15;
        return [0, 6];
      },
      pose() {},
      hold() {},
      dispose() {},
    }));
  if (act !== "run") who.cheer();
  go(steps, act === "run" ? 5.4 : 0);
  gl.render(scene, eye);
  const picture = gl.domElement.toDataURL("image/png");
  scene.remove(who.group);
  return picture;
}
Object.assign(window, { pose });
