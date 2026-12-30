// Loads the painted street and the player, and places the camera.

import { unzlibSync } from "fflate";
import * as T from "three";
import { Alive } from "./anim.js";
import { loadFigure, UN } from "./figure.js";
import { stand } from "./walk.js";
import { build } from "./world.js";
export const SHOTS = {
  front: { at: [-1.2, 2.05, 15], to: [0.4, 9.4, -10], fov: 62, size: [1920, 1080], her: null },
  her: { at: [-1.2, 2.05, 15], to: [0.4, 9.4, -10], fov: 62, size: [1920, 1080], her: [1.6, 9.4, 2.7] },
  close: { at: [-1.9, 1.35, 6.0], to: [1.7, 2.35, -8], fov: 40, size: [1920, 1080], her: [-1.15, 2.7, 0.25] },
  phone: {
    at: [-0.6, 2.3, 13.2],
    to: [0.2, 5.2, -8],
    fov: 50,
    size: [1560, 720],
    her: [0, 8.2, 3.05],
    phone: true,
  },
  side: { at: [-6.2, 1.9, 10.5], to: [9.5, 4.4, -4], fov: 52, size: [1920, 1080], her: [-1.6, 6.6, 1.2] },
  back: { at: [7.2, 2, -6.6], to: [-13, 5.2, 6], fov: 54, size: [1920, 1080], her: null },
};
const NAMES = {
  table: "table",
  left: "left",
  right: "right",
  far: "far",
  things: "things",
  floor: "floor",
  sky: "sky",
  props: "props",
  paving: "paving",
  numbers: "numbers",
};
export async function start(gl, { phone = false } = {}) {
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.info.autoReset = true;
  const [list, raw] = await Promise.all([
      BYTES("street.json").then((b) => JSON.parse(new TextDecoder().decode(b))),
      BYTES("street.bin").then((b) => (b[0] === 0x78 ? unzlibSync(b) : b)),
    ]),
    bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
    tex = {},
    ext = phone ? "-s.webp" : ".webp";
  await Promise.all(
    Object.entries(NAMES).map(async ([k, f]) => {
      const t = await PICTURE(f + ext);
      t.colorSpace = T.NoColorSpace;
      t.wrapS = t.wrapT = k === "paving" ? T.RepeatWrapping : T.ClampToEdgeWrapping;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.magFilter = T.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      if (t.userData?.top) {
        const d = t.image.data,
          w = t.image.width * 4,
          h = t.image.height,
          r = new Uint8Array(w);
        for (let y = 0; y < h >> 1; y++) {
          r.set(d.subarray(y * w, y * w + w));
          d.copyWithin(y * w, (h - 1 - y) * w, (h - y) * w);
          d.set(r, (h - 1 - y) * w);
        }
      }
      t.needsUpdate = true;
      tex[k] = t;
    }),
  );
  const world = build({ list, bin, tex, phone }),
    her = await loadFigure("", "png"),
    life = new Alive(her);
  world.scene.add(her.root);
  UN.game.value = 1;
  UN.ns.value = 1;
  UN.sun.value.set(-0.5, 0.6, 0.62).normalize();
  UN.key.value.set(0.95, 0.9, 1.0);
  UN.shade.value.set(0.52, 0.5, 0.74);
  UN.rim.value.set(1.5, 0.85, 0.4);
  UN.rimDir.value.set(0.55, 0.3, -0.75).normalize();
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.42, 32).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader:
        "varying vec2 q;void main(){q=position.xz/.42;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){gl_FragColor=vec4(.03,.03,.09,.55*smoothstep(1.,.2,length(q)));}",
    }),
  );
  world.scene.add(shadow);
  const lines = her.meshes.filter((m) => m.userData.line);
  const cam = new T.PerspectiveCamera(50, 1, 0.1, 900);
  const place = (x, z, turn) => {
    her.root.position.set(x, 0, z);
    her.root.rotation.y = turn;
    shadow.position.set(x, 0.02, z);
  };
  // the player at a door, seen as in the game
  const atDoor = (i) => {
    const [x, z, t] = list.doors[i],
      s = Math.sin(t),
      c = Math.cos(t),
      [px, pz] = stand(list.walk, x + s * 0.1, z + c * 0.1);
    return {
      at: [px + s * 4.8, 1.9, pz + c * 4.8],
      to: [px - s * 2, 2.1, pz - c * 2],
      fov: 50,
      her: [px, pz, t + Math.PI + 0.25],
      phone: true,
    };
  };
  const shot = (n, w, h) => {
    const s = SHOTS[n] ?? atDoor(+n.slice(4));
    her.root.visible = shadow.visible = !!s.her;
    if (s.her) {
      place(...s.her);
      for (let i = 0; i < 90; i++) life.update(1 / 60, 0, 0, {});
      her.helpers();
      her.root.updateMatrixWorld(true);
    }
    cam.fov = s.fov;
    cam.aspect = w / h;
    cam.position.set(...s.at);
    cam.lookAt(...s.to);
    cam.updateProjectionMatrix();
    world.open(cam.position, her.root.position, !s.her);
    return world.draw(gl, cam, w, h, s.her ? [shadow, ...(s.phone ? [her.root] : lines)] : []);
  };
  return { world, walk: list.walk, her, life, cam, place, shot, shadow, lines };
}
