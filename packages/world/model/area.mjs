// Turns a painted area of the world into the files a game loads: only what the camera of the game can see.
//
//   node packages/world/model/area.mjs geometry FROM
//
// FROM is the folder that design/2026-12-30-painted/pack.py wrote: area.json, area.bin and the paintings.
// The result is packages/world/assets/NAME/: area.bin, in the format of src/street/load.ts, and the paintings.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";

/** What a game takes from an area, and from where it is looked at. */
const games = {
  geometry: {
    // They stand where one runs, the game puts its own triangles there, or they are too busy right behind the statues.
    leave: /^(roof-\d|statue-\d|kite-stall|compass|tent-\d)$/,
    // The gate to the next game needs its place.
    drop: (name, [x]) => name === "ruler-bench" && x < 0,
    move: {
      "sign-shapes": () => [-21.6, 0.12, -4.2, 0.3, 1],
      // Two lamps stood where one runs along the statues.
      lamp: ([x, y, z, ...rest]) => [x, y, x > 18 ? -6.4 : z, ...rest],
      // The game counts the height of a stand from the street, and not from the pavement.
      "statue-stand-1": ([x, , ...rest]) => [x, 0, ...rest],
      "statue-stand-2": ([x, , ...rest]) => [x, 0, ...rest],
      "statue-stand-3": ([x, , ...rest]) => [x, 0, ...rest],
    },
    // The circles are part of the game.
    floor: (f) => ({ ...f, rings: f.rings.filter((r) => !r[3]), marks: [] }),
    // Only the part that is seen needs shadows.
    sun: ({ dir, colour, shade }) => ({ dir, middle: [10, 0, -9], wide: 45, colour, shade }),
    // Every place of the camera in street/engine.ts: across, up, and to us.
    eyes: { x: [-13, 35, 1.5], y: [3.2, 4.4], z: [11.8, 13.2, 20] },
  },
};

const [, , name, from] = process.argv;
const game = games[name];
if (!game || !from) throw new Error("node packages/world/model/area.mjs geometry FROM");
const out = new URL(`../assets/${name}/`, import.meta.url).pathname;
const list = JSON.parse(readFileSync(`${from}/area.json`, "utf8"));
const raw = readFileSync(`${from}/area.bin`);
const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);

// Everything that shares a painting becomes one mesh, so it is drawn in one go.
const sheets = {};
for (const p of list.parts) {
  if (game.leave.test(p.name)) continue;
  const kinds = { P: Float32Array, U: Float32Array, S: Uint8Array, I: p.wide ? Uint32Array : Uint16Array };
  const [P, U, S, I] = ["P", "U", "S", "I"].map((k) => new kinds[k](bin, p[k][0], p[k][1]));
  const spots = game.move[p.name] ? p.spots.map(game.move[p.name]) : p.spots;
  sheets[p.sheet] ??= { P: [], U: [], S: [], I: [], of: [] };
  const s = sheets[p.sheet];
  for (const spot of spots) {
    if (game.drop(p.name, spot)) continue;
    const [x, y, z, turn] = spot;
    const [c, n, first] = [Math.cos(turn), Math.sin(turn), s.S.length];
    for (let i = 0; i < S.length; i++) {
      const [a, b, d] = P.subarray(i * 3, i * 3 + 3);
      s.P.push(x + a * c + d * n, y + b, z - a * n + d * c);
      s.U.push(U[i * 2], U[i * 2 + 1]);
      s.S.push(S[i]);
    }
    for (let i = 0; i < I.length; i++) s.I.push(I[i] + first);
    for (let i = 0; i < I.length; i += 3) s.of.push(p.name);
  }
}

// Every triangle gets a colour of its own, and is kept when that colour is seen from one of the places.
const names = Object.keys(sheets);
const span = ([a, b, step]) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);
const eyes = span(game.eyes.x).flatMap((x) => game.eyes.y.flatMap((y) => game.eyes.z.map((z) => [x, y, z])));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage();
const flat = names.flatMap((n) => sheets[n].I.map((i) => sheets[n].P.slice(i * 3, i * 3 + 3))).flat();
const seen = await page.evaluate(
  ({ flat, eyes }) => {
    const [w, h] = [4096, 2048];
    const gl = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("webgl2", {
      antialias: false,
      preserveDrawingBuffer: true,
    });
    const shader = (type, text) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp int;${text}`);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram();
    // Two pictures' width for the width of the widest screen, straight ahead like the camera of the game.
    gl.attachShader(
      program,
      shader(
        gl.VERTEX_SHADER,
        `in vec3 p;uniform vec3 eye;flat out int n;void main(){vec3 q=p-eye;n=gl_VertexID/3+1;float d=-q.z;gl_Position=vec4(q.x/1.05,q.y/.62-.35*d,d*1.002-.6,d);}`,
      ),
    );
    gl.attachShader(
      program,
      shader(
        gl.FRAGMENT_SHADER,
        "flat in int n;out vec4 c;void main(){c=vec4(float(n&255),float((n>>8)&255),float((n>>16)&255),255.)/255.;}",
      ),
    );
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(flat), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 3, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.viewport(0, 0, w, h);
    const got = new Uint8Array(flat.length / 9);
    const pixels = new Uint8Array(w * h * 4);
    for (const eye of eyes) {
      gl.uniform3f(gl.getUniformLocation(program, "eye"), ...eye);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, flat.length / 3);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      for (let i = 0; i < pixels.length; i += 4) {
        const n = pixels[i] | (pixels[i + 1] << 8) | (pixels[i + 2] << 16);
        if (n) got[n - 1] = 1;
      }
    }
    return [...got];
  },
  { flat, eyes },
);
await browser.close();

const slots = {};
const pieces = [];
let at = 0;
const put = (key, type, array) => {
  slots[key] = { at, type, size: [array.length] };
  const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const pad = Buffer.alloc((4 - (b.length % 4)) % 4);
  pieces.push(b, pad);
  at += b.length + pad.length;
};
let n = 0;
let [all, kept] = [0, 0];
const parts = {};
const used = [];
for (const name of names) {
  const s = sheets[name];
  const index = [];
  for (let i = 0; i < s.I.length; i += 3) {
    all++;
    parts[s.of[i / 3]] ??= [0, 0];
    const of = parts[s.of[i / 3]];
    of[1]++;
    if (!seen[n++]) continue;
    of[0]++;
    kept++;
    index.push(s.I[i], s.I[i + 1], s.I[i + 2]);
  }
  if (!index.length) continue;
  used.push(name);
  const box = [0, 1, 2].map((k) => {
    let [a, b] = [Infinity, -Infinity];
    for (const i of index) [a, b] = [Math.min(a, s.P[i * 3 + k]), Math.max(b, s.P[i * 3 + k])];
    return [a, b];
  });
  const move = box.map(([a, b]) => (a + b) / 2);
  const scale = Math.max(...box.map(([a, b]) => b - a)) / 2 / 32767;
  // Points that are the same after rounding are kept once.
  const where = new Map();
  const [P, U, S] = [[], [], []];
  const I = index.map((i) => {
    const p = [0, 1, 2].map((k) => Math.round((s.P[i * 3 + k] - move[k]) / scale));
    const u = [0, 1].map((k) => Math.round(Math.min(1, Math.max(0, s.U[i * 2 + k])) * 65535));
    const key = [...p, ...u, s.S[i]].join();
    if (!where.has(key)) {
      where.set(key, S.length);
      P.push(...p, 0);
      U.push(...u);
      S.push(s.S[i]);
    }
    return where.get(key);
  });
  const wide = S.length > 65535;
  slots[name] = { scale: scale * 32767, move };
  put(`${name}P`, "int16", new Int16Array(P));
  put(`${name}U`, "uint16", new Uint16Array(U));
  put(`${name}S`, "uint8", new Uint8Array(S));
  put(`${name}I`, wide ? "uint32" : "uint16", new (wide ? Uint32Array : Uint16Array)(I));
}
const { mood } = list;
const x = game.eyes.x;
const head = {
  ...slots,
  area: {
    sheets: used,
    floor: game.floor(list.floor),
    mood: {
      mist: mood.mist,
      dark: mood.dark,
      shade: mood.shade,
      top: mood.top,
      leaf: mood.leaf,
      tall: mood.tall ?? 62,
      sun: game.sun(mood.sun),
    },
    // Behind the camera nothing is seen, and it is always in front of the street.
    cards: list.cards.filter((c) => c[2] < 10 && c[1] > x[0] - 24 && c[1] < x[1] + 24),
    boxes: Object.fromEntries(Object.entries(list.boxes).filter(([k]) => list.cards.some((c) => c[0] === k))),
    towers: list.towers.filter((t) => t[1] < 0),
  },
};
let text = Buffer.from(JSON.stringify(head));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, " ")]);
const size = Buffer.alloc(4);
size.writeUInt32LE(text.length);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(`${out}area.bin`, gzipSync(Buffer.concat([size, text, ...pieces]), { level: 9 }));
for (const p of [...used, "props", "sky", "tower", "ground"]) {
  // The small ones: the game never comes close enough for more, on a computer either.
  copyFileSync(`${from}/${p}-s.webp`, `${out}${p}.webp`);
}
for (const [k, [a, b]] of Object.entries(parts)) console.log(k.padEnd(18), a, "of", b);
console.log(`${kept} of ${all} triangles are seen from the game`);
for (const f of readdirSync(out)) console.log(f.padEnd(18), Math.round(statSync(out + f).size / 1024), "KB");
