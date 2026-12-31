import { PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from "three";
import { skillOf } from "../src/characters/character";
import { Player, readBody } from "../src/characters/index";
import { yardLook } from "../src/yard/look";
// Draws the people in front of the stage (packages/world/assets/stage/*-people.webp) from our own characters, as they
// look from behind. It runs in any page with WebGL: `files` are the small models of the five, in the order of the
// pictures. Whatever is less than nine tenths there, like a shadow, is taken out before the picture is saved.
/** Five people from behind, standing and with a hand up, each in a cell of its own: 5 across, 2 down. */
export async function crowd(
  canvas: HTMLCanvasElement,
  files: ArrayBuffer[],
  look: string,
  w: number,
  h: number,
) {
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.outputColorSpace = SRGBColorSpace;
  gl.setPixelRatio(1);
  gl.setSize(w * 5, h * 2, false);
  gl.setClearColor(0, 0);
  gl.autoClear = false;
  gl.clear();
  gl.setScissorTest(true);
  const cam = new PerspectiveCamera(8.4, w / h, 1, 60);
  cam.position.set(0, 3.6, 17);
  cam.lookAt(0.06, 1.2, 0);
  const people = yardLook(look).people;
  const skill = await skillOf("draw");
  for (let k = 0; k < 5; k++) {
    const body = await readBody(files[k] as ArrayBuffer, people, "#ffffff");
    const p = new Player(
      body,
      { kind: "draw", color: "#ffffff" } as never,
      skill,
      { ...people, shadow: 0 },
      () => false,
    );
    const scene = new Scene();
    scene.add(p.group);
    for (let up = 0; up < 2; up++) {
      if (up) p.cheer();
      for (let t = 0; t < (up ? 0.9 : 1.2); t += 1 / 30)
        p.move(
          1 / 30,
          { x: 0, y: 0, z: 0, facing: Math.PI, speed: 0, turn: 0 } as never,
          { upright: true } as never,
        );
      scene.updateMatrixWorld(true);
      gl.setViewport(k * w, (1 - up) * h, w, h);
      gl.setScissor(k * w, (1 - up) * h, w, h);
      gl.render(scene, cam);
    }
  }
}
