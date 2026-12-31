// Loads a painted area and the player, and places the camera.

import { unzlibSync } from "fflate";
import * as T from "three";
import { Alive } from "./anim.js";
import { loadFigure, UN } from "./figure.js";
import { camera, eyeAt, height, round, stand } from "./walk.js";
import { build } from "./world.js";
export async function start(gl, { phone = false } = {}) {
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  gl.info.autoReset = true;
  const [list, raw] = await Promise.all([
      BYTES("area.json").then((b) => JSON.parse(new TextDecoder().decode(b))),
      BYTES("area.bin").then((b) => (b[0] === 0x78 ? unzlibSync(b) : b)),
    ]),
    bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
    tex = {},
    ext = phone ? "-s.webp" : ".webp";
  await Promise.all(
    list.pictures.map(async (k) => {
      const t = await PICTURE(k + ext);
      t.colorSpace = T.NoColorSpace;
      t.wrapS = t.wrapT = ["paving", "bricks", "tower"].includes(k)
        ? T.RepeatWrapping
        : T.ClampToEdgeWrapping;
      if (k === "ring") t.wrapS = T.RepeatWrapping;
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
  UN.key.value.set(...list.mood.key);
  UN.shade.value.set(...list.mood.under);
  UN.rim.value.set(...list.mood.rim);
  UN.rimDir.value.set(...list.mood.rimDir).normalize();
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
  const place = (x, z, turn, y = height(list.walk, x, z)) => {
    her.root.position.set(x, y, z);
    her.root.rotation.y = turn;
    shadow.position.set(x, y + 0.02, z);
  };
  // the player at a place, seen as in the game. "look_x_z_yaw_pitch", or "door3": at a door, "door3_180": the same, from the other side
  const seen = (n, portrait) => {
    const w = n.split("_");
    let x, z, yaw;
    if (w[0] === "look") [x, z, yaw] = [+w[1], +w[2], (+w[3] * Math.PI) / 180];
    else {
      const [dx, dz, t] = list.doors[+w[0].slice(4)];
      [x, z, yaw] = [dx + Math.sin(t) * 0.1, dz + Math.cos(t) * 0.1, t + (+(w[1] ?? 0) * Math.PI) / 180];
    }
    [x, z] = stand(list.walk, x, z);
    const pitch = w[0] === "look" ? +(w[4] ?? 0.02) : 0.02,
      y = height(list.walk, x, z),
      far = portrait ? 5.98 : 4.8;
    yaw += round(list.walk, x, y, z, yaw, pitch, far);
    const d = camera(list.walk, x, y, z, yaw, pitch, far);
    return {
      at: eyeAt(list.walk, x, y, z, yaw, pitch, d),
      to: [x - Math.sin(yaw) * 2, y + 2.1 - Math.sin(pitch) * 1.6, z - Math.cos(yaw) * 2],
      fov: portrait ? 66 : 50,
      her: [x, z, yaw + Math.PI],
      phone: true,
    };
  };
  const shot = (n, w, h, near = 0) => {
    const s = list.shots[n] ?? seen(n, w < h);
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
    // `near`: how long she has been standing there, in seconds
    for (let i = 0; i < Math.max(1, near * 30); i++)
      world.live(near ? 1 / 30 : 0, s.her ? her.root.position : null, cam, w / 2, h / 2, 2);
    return world.draw(gl, cam, w, h, s.her ? [shadow, ...(s.phone ? [her.root] : lines)] : []);
  };
  return { world, walk: list.walk, from: list.start, her, life, cam, place, shot, shadow, lines };
}
