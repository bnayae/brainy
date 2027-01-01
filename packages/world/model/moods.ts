import "@fontsource-variable/rubik";
import { LinearSRGBColorSpace, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { characters, summon } from "../src/characters";
import { placeById, places } from "../src/town/places";
import { Act, type Deed } from "../src/town/words/act";
import { Solid } from "../src/town/words/goods";
import { type Shelf, Shelves } from "../src/town/words/models";

// Each character as it stands over the circles of a talk, one mood beside another (`CELLS` in words/talk.ts).
// moods.mjs opens this page.
/** As high as a phone shows them, in its own dots. */
const SIDE = 256;
interface Mood {
  does: readonly Deed[];
  smile?: number;
  mouth?: number;
  wide?: number;
  eyes?: number;
  look?: [number, number];
  turn?: number;
  /** What stands beside the head: a thing from the shelf of food, or a sign. */
  thing?: string;
  sign?: string;
}
const MOODS: readonly Mood[] = [
  { does: ["joy"], smile: 1.25 },
  { does: ["yawn", "lean"], eyes: 1, turn: 0.3 },
  { does: ["belly"], look: [-10, 10], wide: 0.6, turn: -0.25, thing: "pizza" },
  { does: ["stop", "shake"], smile: 0.9 },
  { does: ["chest", "tilt"], mouth: 0.25, smile: 1, sign: "?" },
];
const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setSize(SIDE, SIDE, false);
const eye = new PerspectiveCamera(20, 1, 0.1, 50);
eye.position.set(0, 2.5, 6);
eye.lookAt(0, 0.98, 0);

async function moods(id: string) {
  const canvas = Object.assign(document.createElement("canvas"), {
    width: SIDE * MOODS.length,
    height: SIDE,
  });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  const { from: _, shadow: __, ...people } = placeById("languages")?.people ?? places[0].people;
  const { signal } = new AbortController();
  const who = characters.find((x) => x.id === id) ?? characters[0];
  const food = await new Shelves(signal).bring("food");
  await document.fonts.load('800 80px "Rubik Variable"');
  for (const [i, mood] of MOODS.entries()) {
    const paint = { inked: false, light: new Vector3(-0.3, 0.5, 0.8), shadow: 0, ...people };
    const player = await summon(who, paint, () => false, signal);
    player.group.traverse((o) => {
      // biome-ignore lint/suspicious/noExplicitAny: only meshes have one
      if ((o as any).material?.stencilWrite) o.visible = false;
    });
    const scene = new Scene();
    scene.add(player.group);
    player.over((o) => {
      const act = new Act(o);
      act.does(mood.does, true);
      act.smile = mood.smile ?? 0.5;
      act.mouth = mood.mouth ?? 0;
      act.wide = mood.wide ?? 0;
      act.eyes = mood.eyes ?? 0;
      act.look[0] = mood.look?.[0] ?? 0;
      act.look[1] = mood.look?.[1] ?? 0;
      return act;
    });
    for (let n = 0; n < 30; n++)
      player.move(1 / 30, { x: 0, y: 0, z: 0, facing: mood.turn ?? 0, speed: 0, turn: 0 }, { upright: true });
    gl.render(scene, eye);
    c.drawImage(gl.domElement, i * SIDE, 0);
    const shape = mood.thing && food?.shapes.get(mood.thing);
    if (shape) {
      const thing = new Solid([-0.63, 0]);
      thing.lay(shape, (food as Shelf).painting);
      thing.size = 0.5;
      thing.high = 1.42;
      thing.still = true;
      thing.step(0, { shown: true, off: false, inside: false }, true);
      const beside = new Scene();
      beside.add(thing.mesh);
      // Its colours are already the ones of the page.
      gl.outputColorSpace = LinearSRGBColorSpace;
      gl.render(beside, eye);
      gl.outputColorSpace = "srgb";
      c.drawImage(gl.domElement, i * SIDE, 0);
    }
    if (mood.sign) {
      c.font = '800 95px "Rubik Variable"';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.shadowColor = "rgba(8,12,22,.75)";
      c.fillStyle = "#fff";
      for (const blur of [14, 6]) {
        c.shadowBlur = blur;
        c.fillText(mood.sign, (i + 0.24) * SIDE, 0.25 * SIDE);
      }
      c.shadowColor = "transparent";
    }
    player.dispose();
  }
  return canvas.toDataURL("image/png");
}
Object.assign(window, { moods, everyone: characters.map((x) => x.id) });
