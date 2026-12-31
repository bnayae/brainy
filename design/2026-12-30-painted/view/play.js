// Walking in a painted area: the stick at the bottom left walks, a finger on the picture looks around, and the arrow keys or WASD do the same.
import * as T from "three";
import { start } from "./start.js";
import { eyeAt, follow, height, stand, steer } from "./walk.js";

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
(async () => {
  for (const [k, r] of [
    ["hebrew", "U+0590-05FF,U+20AA"],
    ["latin", "U+0000-00FF,U+2010-2044,U+2080-2089"],
  ])
    if (DATA[`rubik-${k}.woff2`])
      document.fonts?.add(
        await new FontFace("Rubik", raw(`rubik-${k}.woff2`), { weight: "300 900", unicodeRange: r }).load(),
      );
  const canvas = $("view"),
    gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const S = await start(gl, { phone: touch }),
    { life, her, cam, world, walk, from, place, shadow, lines } = S,
    calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let scale = Math.min(devicePixelRatio, touch ? 1.5 : 2),
    yaw = from[2],
    lift = height(walk, from[0], from[1]),
    pitch = 0.02,
    turn = Math.PI,
    speed = 0,
    far = 5.2,
    eye = { back: 5.2, aside: 0, goal: 0 },
    tight = 0,
    longest = 0;
  const at = new T.Vector3(from[0], 0, from[1]),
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
    if (look.id === null)
      Object.assign(look, {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        x0: e.clientX,
        y0: e.clientY,
        t: performance.now(),
      });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId === look.id) {
      yaw -= (e.clientX - look.x) * 0.0052;
      pitch = cl(pitch + (e.clientY - look.y) * 0.0032, -0.55, 0.4);
      look.x = e.clientX;
      look.y = e.clientY;
    }
  });
  // a short touch on a thing that is awake says what it is
  let told = null,
    until = 0;
  const hush = () => {
    if (told) world.wall?.choose(null);
    told = null;
    $("say").classList.add("gone");
  };
  const tell = (x, y) => {
    const t = world.tap(x / innerWidth, y / innerHeight, cam, innerWidth / innerHeight);
    if (!t) return hush();
    told = t.key;
    const b = document.createElement("b");
    b.textContent = t.name;
    $("say").replaceChildren(b, t.text);
    $("say").classList.remove("gone");
    clearTimeout(until);
    until = setTimeout(hush, 9000);
  };
  const up = (e) => {
    if (e.pointerId !== look.id) return;
    look.id = null;
    if (
      e.type === "pointerup" &&
      performance.now() - look.t < 350 &&
      Math.hypot(e.clientX - look.x0, e.clientY - look.y0) < 12
    )
      tell(e.clientX, e.clientY);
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
    ? "ג'ויסטיק להליכה, אצבע על המסך להסתכל"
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
      const to = steer(eye, x, y, yaw),
        d = wrap(to - turn);
      rate = cl(d * 9, -7, 7);
      turn += rate * dt;
    } else eye.held = undefined;
    if (speed > 0.05) {
      at.x += Math.sin(turn) * speed * dt;
      at.z += Math.cos(turn) * speed * dt;
      [at.x, at.z] = stand(walk, at.x, at.z);
    }
    // steps and bridges: she climbs them smoothly
    lift += (height(walk, at.x, at.z) - lift) * (1 - Math.exp(-dt * 14));
    at.y = lift;
    place(at.x, at.z, turn, lift);
    if (!calm) world.time.value += dt;
    life.update(dt, speed, rate, {});
    her.helpers();
    const want_ = far * (cam.aspect < 1 ? 1.15 : 0.92);
    // a chosen element comes down from behind its words, unless a finger is turning the picture
    if (told && look.id === null) pitch = cl(pitch - (world.wall?.rise(cam) ?? 0) * dt * 2.2, -0.55, 0.4);
    follow(walk, eye, at.x, lift, at.z, yaw, pitch, want_, dt);
    const { back } = eye,
      see = yaw + eye.aside;
    tight = back < 1 ? tight + dt : 0;
    longest = Math.max(longest, tight);
    cam.position.set(...eyeAt(walk, at.x, lift, at.z, see, pitch, back));
    cam.lookAt(
      at.x - Math.sin(see) * 2,
      lift + 1.75 - Math.sin(pitch) * 1.6 + 0.35,
      at.z - Math.cos(see) * 2,
    );
    world.live(calm ? 0 : dt, at, cam, innerWidth, innerHeight, scale);
    if (told && !world.near(told)) hush();
    const info = world.draw(gl, cam, innerWidth * scale, innerHeight * scale, [
      shadow,
      ...(touch ? [her.root] : lines),
    ]);
    if (globalThis.INFO) Object.assign(globalThis.INFO, { at: [at.x, at.z], yaw, back, longest });
    n++;
    sum += raw_;
    if (sum > 1) {
      const fps = n / sum;
      $("fps").textContent = `${Math.round(fps)} תמונות בשנייה`;
      globalThis.INFO = { fps, ...info, at: [at.x, at.z], yaw, back, longest, room: walk.room };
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
  if (w) w.textContent = "זה לא נטען במכשיר הזה.";
});
