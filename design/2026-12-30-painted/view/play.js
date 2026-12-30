// Walking in the painted street: the stick at the bottom left walks, a finger on the street looks around, and the arrow keys or WASD do the same.
import * as T from "three";
import { start } from "./start.js";

const raw = (n) => {
  const s = atob(DATA[n]),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  delete DATA[n];
  return b;
};
globalThis.BYTES = async (n) => raw(n);
globalThis.PICTURE = async (n) => {
  const f = DATA[n] ? n : n.replace("-s.webp", ".webp").replace(".png", ".webp"),
    i = await createImageBitmap(new Blob([raw(f)], { type: "image/webp" }), {
      imageOrientation: n.startsWith("paint-") ? "none" : "flipY",
      premultiplyAlpha: "none",
    });
  const t = new T.Texture(i);
  t.flipY = false;
  return t;
};
const $ = (i) => document.getElementById(i),
  touch = matchMedia("(pointer:coarse)").matches,
  cl = (v, a, b) => Math.min(b, Math.max(a, v)),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const BLOCK = [
  [-9.6, -12.6, 3.7],
  [-12, -12, 2],
  [9.4, 1.2, 2.3],
  [10.8, -6.2, 2.3],
  [-9.2, 3.2, 0.5],
  [9, -8.6, 0.5],
  [-9, -18.6, 0.5],
  [9, -20.6, 0.5],
  [-11.4, -1.6, 0.8],
  [11.6, -13.4, 0.8],
  [11.9, 9.4, 0.8],
  [-12.4, 7.2, 1.2],
  [-11.6, 4.6, 1.2],
  [-7.4, 10.4, 1.2],
  [-11.6, -4.8, 1.1],
  [12, 7.4, 1.2],
];
(async () => {
  const canvas = $("view"),
    gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const S = await start(gl, { phone: touch }),
    { life, her, cam, world, place, shadow, lines } = S;
  let scale = Math.min(devicePixelRatio, touch ? 1.5 : 2),
    yaw = 0,
    pitch = 0.02,
    turn = Math.PI,
    speed = 0,
    far = 5.2;
  const at = new T.Vector3(1.2, 0, 7),
    eye = new T.Vector3(),
    keys = {},
    stick = { id: null, x: 0, y: 0 },
    look = { id: null, x: 0, y: 0 };
  const size = () => {
    gl.setPixelRatio(scale);
    gl.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight;
    cam.fov = cam.aspect < 1 ? 66 : 50;
    cam.updateProjectionMatrix();
  };
  size();
  addEventListener("resize", size);
  addEventListener("keydown", (e) => {
    keys[e.code] = 1;
    if (e.code.startsWith("Arrow")) e.preventDefault();
  });
  addEventListener("keyup", (e) => {
    keys[e.code] = 0;
  });
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = 0;
  });
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    $("tip").classList.add("gone");
    if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId === look.id) {
      yaw -= (e.clientX - look.x) * 0.0052;
      pitch = cl(pitch + (e.clientY - look.y) * 0.0032, -0.55, 0.4);
      look.x = e.clientX;
      look.y = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerId === look.id) look.id = null;
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  // The stick stands in one place, as in the character's demo: the thumb always knows where it is.
  const pad = $("stick"),
    drag = (e) => {
      const r = pad.getBoundingClientRect(),
        x = (e.clientX - r.left - r.width / 2) / 50,
        y = (e.clientY - r.top - r.height / 2) / 50,
        l = Math.max(1, Math.hypot(x, y));
      stick.x = x / l;
      stick.y = y / l;
      $("knob").style.transform = `translate(${stick.x * 36}px,${stick.y * 36}px)`;
    },
    drop = (e) => {
      if (e.pointerId !== stick.id) return;
      stick.id = null;
      stick.x = stick.y = 0;
      $("knob").style.transform = "";
    };
  pad.hidden = !touch;
  pad.addEventListener("pointerdown", (e) => {
    stick.id = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    $("tip").classList.add("gone");
    drag(e);
  });
  pad.addEventListener("pointermove", (e) => {
    if (e.pointerId === stick.id) drag(e);
  });
  pad.addEventListener("pointerup", drop);
  pad.addEventListener("pointercancel", drop);
  life.onStep = () => {};
  $("wait").remove();
  $("tip").textContent = touch
    ? "ג'ויסטיק להליכה, אצבע על הרחוב להסתכל"
    : "חצים או WASD הולכים, גרירה מסתכלת מסביב";
  $("tip").classList.remove("gone");
  let last = performance.now(),
    n = 0,
    sum = 0,
    slow = 0;
  const step = (now) => {
    const raw_ = (now - last) / 1000,
      dt = Math.min(0.05, raw_);
    last = now;
    const x = stick.x + (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0),
      y = stick.y + (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
    const l = Math.min(1, Math.hypot(x, y)),
      want = l > 0.12 ? (l < 0.6 ? 1.6 : 5.2) : 0;
    speed += (want - speed) * (1 - Math.exp(-dt * 7));
    let rate = 0;
    if (l > 0.12) {
      const to = Math.atan2(x, y) + yaw,
        d = wrap(to - turn);
      rate = cl(d * 9, -7, 7);
      turn += rate * dt;
    }
    if (speed > 0.05) {
      at.x += Math.sin(turn) * speed * dt;
      at.z += Math.cos(turn) * speed * dt;
      for (const [bx, bz, r] of BLOCK) {
        const dx = at.x - bx,
          dz = at.z - bz,
          q = Math.hypot(dx, dz),
          R = r + 0.3;
        if (q < R) {
          at.x = bx + (dx / q) * R;
          at.z = bz + (dz / q) * R;
        }
      }
      at.x = cl(at.x, -13, 13);
      at.z = cl(at.z, -21, 14);
    }
    place(at.x, at.z, turn);
    life.update(dt, speed, rate, {});
    her.helpers();
    const d = far * (cam.aspect < 1 ? 1.15 : 0.92),
      cy = Math.cos(pitch);
    eye.set(at.x + Math.sin(yaw) * d * cy, 1.55 + Math.sin(pitch + 0.06) * d, at.z + Math.cos(yaw) * d * cy);
    eye.x = cl(eye.x, -13.6, 13.6);
    eye.z = cl(eye.z, -23, 26);
    eye.y = Math.max(0.35, eye.y);
    cam.position.copy(eye);
    cam.lookAt(at.x - Math.sin(yaw) * 2, 1.75 - Math.sin(pitch) * 1.6 + 0.35, at.z - Math.cos(yaw) * 2);
    const info = world.draw(gl, cam, innerWidth * scale, innerHeight * scale, [
      shadow,
      ...(touch ? [her.root] : lines),
    ]);
    n++;
    sum += raw_;
    if (sum > 1) {
      const fps = n / sum;
      $("fps").textContent = `${Math.round(fps)} תמונות בשנייה`;
      globalThis.INFO = { fps, ...info, at: [at.x, at.z], yaw };
      slow = fps < 40 ? slow + 1 : 0;
      if (slow > 1 && scale > 0.8) {
        scale *= 0.82;
        size();
        slow = 0;
      }
      n = sum = 0;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
})().catch((e) => {
  console.error(e);
  const w = $("wait");
  if (w) w.textContent = "הרחוב לא נטען במכשיר הזה.";
});
