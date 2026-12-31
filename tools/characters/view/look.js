// The page that shot.mjs takes pictures of. What it can be asked:
// c=android          which character (from work/)          glb=file.glb   a finished glTF file instead
// v=x0,y0,x1,y1      the camera and pose of the drawing, cropped to this part of it
// far=6             the same picture from farther away: the head is built without perspective, so compare it so
// bg=.4,.3,.7        the colour behind it
// a, e, d, y, f      angle around, angle up, distance, height looked at, lens
// idle, walk, run    a move, n = how many frames into it   g=1   the light of the game
// hide=cap|hull     leaves out parts by name, to find the one that is in the way
// blinkL, blinkR, smile, focus, wide, shut   a face shape, 0 to 1
import * as T from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { drawingCamera, loadFigure, UN } from "./figure.js";
import { Alive } from "./motion.js";

const q = new URLSearchParams(location.search),
  W = +(q.get("w") || 700),
  Hh = +(q.get("h") || 700);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, Hh);
r.outputColorSpace = T.LinearSRGBColorSpace;
document.body.append(r.domElement);
const s = new T.Scene();
const bg = (q.get("bg") || "0.7,0.655,0.545").split(",").map(Number);
s.background = new T.Color(bg[0], bg[1], bg[2]);
if (q.has("hide")) globalThis.HIDE = q.get("hide");
(async () => {
  if (q.has("glb")) {
    r.outputColorSpace = T.SRGBColorSpace;
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/${q.get("glb")}`);
    s.background = new T.Color().setRGB(0.45, 0.39, 0.26);
    s.add(g.scene);
    g.scene.traverse((o) => (o.frustumCulled = false));
    const m = new T.AnimationMixer(g.scene),
      k = q.has("run") ? "run" : q.has("walk") ? "walk" : "idle";
    m.clipAction(g.animations.find((x) => x.name === k)).play();
    m.update(+(q.get("n") || 20) / 60);
    const a = (+(q.get("a") || 0) * Math.PI) / 180,
      d = +(q.get("d") || 4),
      y = +(q.get("y") || 0.8),
      c = new T.PerspectiveCamera(+(q.get("f") || 26), W / Hh, 0.1, 50);
    c.position.set(Math.sin(a) * d, y + 0.05 * d, Math.cos(a) * d);
    c.lookAt(0, y, 0);
    r.render(s, c);
    window.ready = 1;
    return;
  }
  const f = await loadFigure(`/${q.get("c")}/`);
  s.add(f.root);
  let cam;
  if (q.has("v")) {
    f.drawn();
    const b = q.get("v").split(",").map(Number);
    cam = drawingCamera(f.h, ...b, +(q.get("far") || 1));
  } else {
    if (q.has("p")) f.drawn();
    else if (q.has("run") || q.has("walk") || q.has("idle")) {
      const L = new Alive(f);
      const sp = q.has("run") ? +(q.get("run") || 5.5) : q.has("walk") ? 1.4 : 0;
      for (let i = 0; i < +(q.get("n") || 60); i++) L.update(1 / 60, sp, 0, {});
      f.helpers();
      f.root.updateMatrixWorld(true);
    } else f.root.updateMatrixWorld(true);
    const a = (+(q.get("a") || 0) * Math.PI) / 180,
      y = +(q.get("y") || 0.8),
      d = +(q.get("d") || 4),
      e = (+(q.get("e") || 4) * Math.PI) / 180;
    cam = new T.PerspectiveCamera(+(q.get("f") || 26), W / Hh, 0.1, 50);
    const o = q.has("p") ? -f.h.cam[3] * f.h.S : 0;
    cam.position.set(Math.sin(a) * Math.cos(e) * d, y + o + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d);
    cam.lookAt(0, y + o, 0);
  }
  for (const k of ["blinkL", "blinkR", "smile", "focus", "wide", "shut"]) if (q.has(k)) f.morph(k, +q.get(k));
  if (q.has("glow")) {
    UN.game.value = 1;
    const e = f.by.RightHandIndex3.getWorldPosition(new T.Vector3());
    UN.E.value.copy(e).add(new T.Vector3(-0.05, 0.05, 0.03));
    UN.EC.value.set(0.085, 0.045, 0.17);
  }
  if (q.has("g")) {
    UN.game.value = 1;
    UN.ns.value = 1;
    UN.key.value.set(1.02, 0.97, 0.92);
    UN.shade.value.set(0.72, 0.66, 0.8);
  }
  r.render(s, cam);
  window.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
  window.ready = 1;
})();
