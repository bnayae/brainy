// node pool.mjs OUT wide|phone [SECOND]   How the pool wakes: a study in motion over the paintings, with the glass that the game uses. Without a browser.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import create from "gl";
import * as T from "three";
import { glassMolecules } from "./glass.js";

const [out, form, only] = process.argv.slice(2),
  phone = form === "phone",
  [W, H] = phone ? [720, 1560] : [1280, 714],
  LONG = 20,
  FPS = 30,
  DIR = process.env.PICTURES;
const px = async (f, w = 1920, h = 1071) => {
  const i = await loadImage(f),
    c = createCanvas(w, h),
    x = c.getContext("2d");
  x.drawImage(i, 0, 0, w, h);
  const t = new T.DataTexture(new Uint8Array(x.getImageData(0, 0, w, h).data.buffer), w, h);
  t.flipY = true;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
};
const [street, asleep, awake] = await Promise.all(
  ["chem-street-drawing", "chem-pool-asleep", "chem-pool-light"].map((n) => px(`${DIR}/${n}.jpg`)),
);
const context = create(W, H, { preserveDrawingBuffer: true, createWebGL2Context: true }),
  gl = new T.WebGLRenderer({
    canvas: { width: W, height: H, style: {}, addEventListener() {}, removeEventListener() {} },
    context,
  });
gl.setSize(W, H, false);
gl.outputColorSpace = T.LinearSRGBColorSpace;
gl.autoClear = false;
const back = new T.WebGLRenderTarget(W, H, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
// the painted water: its middle at 960, 764, 265 pixels to a metre, and seen from 15 degrees above
const PX = 265,
  UP = (14.6 * Math.PI) / 180,
  FAR = 60,
  F = PX * FAR,
  cam = new T.PerspectiveCamera((2 * Math.atan(1071 / 2 / F) * 180) / Math.PI, 1920 / 1071, 1, 200);
cam.position.set(0, FAR * Math.sin(UP), FAR * Math.cos(UP));
cam.rotation.x = -(UP - Math.atan((764 - 535.5) / F));
const ease = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * t * (t * (6 * t - 15) + 10);
  },
  mix = (a, b, t) => a + (b - a) * t;
const spread = phone ? 0.56 : 1,
  CLOUD = phone ? new T.Vector3(-0.66, 1.74, 0) : new T.Vector3(-1.75, 1.5, 0),
  LEAVE = 16.6;
const page = new T.Scene(),
  U = {
    street: { value: street },
    A: { value: asleep },
    B: { value: awake },
    view: { value: new T.Vector4() },
    view2: { value: new T.Vector4() },
    into: { value: 0 },
    wake: { value: 0 },
    time: { value: 0 },
    rings: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -9, 0)) },
    cloud: { value: new T.Vector4() },
    lit: { value: new T.Vector3() },
  };
page.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: U,
      vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `precision highp float;varying vec2 q;uniform sampler2D street,A,B;uniform vec4 view,view2,rings[4],cloud;uniform vec3 lit;uniform float into,wake,time;
 float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
 float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
 // light that the moving surface gathers on the bottom
 float caustic(vec2 p,float t){float v=1.;for(int k=0;k<2;k++){vec2 e=p*(k==0?1.7:2.6)+vec2(t*.10,-t*.07)*(k==0?1.:-1.4);e+=.35*vec2(vn(e*1.3+t*.2),vn(e*1.3-t*.17+7.));vec2 i=floor(e),f=fract(e);float d=1.,d2=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h(i+g),h(i+g+31.));o=.5+.42*sin(t*.55+6.28*o);float r=length(g+o-f);if(r<d){d2=d;d=r;}else d2=min(d2,r);}v*=smoothstep(.30,.0,d2-d);}return v;}
 void main(){vec2 s=mix(view.xy,view.zw,vec2(q.x,1.-q.y));vec2 o=(s-vec2(960.,764.))/${PX}.;vec2 w=vec2(o.x,o.y/.252);float r=length(w),in_=smoothstep(2.70,2.62,r);
  vec2 bend=vec2(0.);float line=0.;
  for(int i=0;i<4;i++){float a=time-rings[i].z;if(a<0.||a>3.2)continue;vec2 e=w-rings[i].xy;float d=length(e),R=a*.52+.03,k=exp(-pow((d-R)*13.,2.))*exp(-a*1.15)*rings[i].w,k2=exp(-pow((d-R*.62)*15.,2.))*exp(-a*1.7)*.5*rings[i].w;bend+=normalize(e+1e-4)*(k+k2)*vec2(9.,3.);line+=k+k2;}
  bend+=(vec2(vn(w*2.1+time*.35),vn(w*2.1-time*.3+9.))-.5)*vec2(7.,2.2)*(.35+.65*wake);
  vec2 u=(s+bend*in_)/vec2(1920.,1071.);u.y=1.-u.y;vec3 a=texture2D(A,u).rgb,b=texture2D(B,u).rgb,c;
  // only the light of the painted water is taken, and its rings are left to the moving ones
  float deep=exp(-r*r*.42);vec3 glow=vec3(.10,.62,.68);
  vec3 water=a*mix(1.,.62,wake)+glow*wake*(.07+.36*deep);water+=vec3(.42,.95,.92)*pow(caustic(w,time),1.4)*wake*(.04+.17*deep)*(.6+.4*in_);water+=vec3(.75,1.,1.)*line*.34;
  c=mix(mix(a,b,wake*(1.-in_)),water,in_);
  c*=mix(1.,.86,wake*(1.-in_)*smoothstep(250.,1100.,length(s-vec2(960.,764.))));
  // a small flash where something leaves the water
  vec2 f=(s-lit.xy)/${PX}.;c+=vec3(.70,1.,.98)*lit.z*(exp(-dot(f*vec2(2.6,9.),f*vec2(2.6,9.)))*.42+exp(-dot(f*vec2(9.,26.),f*vec2(9.,26.)))*.45);
  // a thin cloud at the side. It is made by what comes up from the water, and comes apart when nobody is near
  vec2 g=(s-cloud.xy)/vec2(178.,92.)*${phone ? 0.74 : "1."};float body=-1.,grow=cloud.z;
  body=max(body,1.-length((g-vec2(-.50,.22))*vec2(1.75,1.9)));body=max(body,1.-length((g-vec2(-.12,-.10))*vec2(1.55,1.35)));body=max(body,1.-length((g-vec2(.34,.02))*vec2(1.7,1.6)));body=max(body,1.-length((g-vec2(.66,.27))*vec2(2.1,2.3)));body=max(body,.9-length((g-vec2(.06,.30))*vec2(1.0,2.6)));
  float n=fbm(g*2.0+vec2(time*.05,time*.012)),n2=fbm(g*5.2+vec2(-time*.04,3.)),den=smoothstep(.0,.55,body*1.15+(n-.5)*1.15+(n2-.5)*.35-(1.-grow)*1.25)*smoothstep(0.,.25,grow);
  float top=clamp(.60-g.y*.95+(n-.5)*1.3+(n2-.5)*.5,0.,1.);c=mix(c,mix(vec3(.38,.44,.74),vec3(.97,.98,1.),top)*(.90+.20*cloud.w),den*(.50+.10*cloud.w));c+=vec3(.55,.92,1.)*den*(1.-den)*(.12+.40*cloud.w);
  if(into<1.){vec2 m=mix(view2.xy,view2.zw,vec2(q.x,1.-q.y))/vec2(1920.,1071.);m.y=1.-m.y;c=mix(texture2D(street,m).rgb,c,into);}
  gl_FragColor=vec4(c,1.);}`,
    }),
  ),
);
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  show = new T.Scene();
const copy = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.MeshBasicMaterial({ map: back.texture, depthTest: false, depthWrite: false }),
);
show.add(copy);
const glass = glassMolecules({ behind: back.texture }),
  room = new T.Scene().add(glass.group);

// who comes up: [shape, x, z, size, when, how it turns, what it does]
const lead = 0.235,
  small = 0.15;
const CAST = [
  {
    shape: "water",
    x: phone ? -0.1 : -0.15,
    z: 0.35,
    size: lead,
    from: 4.3,
    end: "cloud",
    label: true,
    spin: 0.2,
  },
  {
    shape: "carbon",
    x: phone ? 0.2 : 0.55,
    z: 0.1,
    size: lead * 0.92,
    from: 8.4,
    end: "air",
    label: true,
    spin: 1.7,
  },
  { shape: "water", x: 0.85, z: -0.7, size: small * 0.9, from: 3.4, end: "cloud", spin: 3.3 },
  { shape: "water", x: -1.7, z: 0.2, size: small, from: 4.9, end: "stay", rest: -0.2, spin: 2.4 },
  { shape: "carbon", x: 1.5, z: -0.2, size: small, from: 5.6, end: "stay", rest: -0.26, spin: 0.9 },
  { shape: "water", x: 1.75, z: 0.75, size: small * 1.05, from: 6.4, end: "stay", rest: -0.17, spin: 4.1 },
  { shape: "water", x: -0.6, z: -0.6, size: small * 0.95, from: 7.3, end: "cloud", spin: 5.4 },
  { shape: "carbon", x: -1.05, z: 0.55, size: small * 0.95, from: 6.0, end: "air", spin: 5.0 },
  { shape: "water", x: -0.75, z: 1.1, size: small, from: 9.6, end: "stay", rest: -0.3, spin: 1.2 },
  { shape: "water", x: -1.3, z: 0.7, size: small * 0.95, from: 8.9, end: "cloud", spin: 0.4 },
];
const RISE = 3.0; // seconds from the bottom to the surface
const surface = (m) => m.from + RISE;
const turn = (m, t) =>
  new T.Quaternion().setFromEuler(
    new T.Euler(
      0.35 * Math.sin(t * 0.5 + m.spin),
      0.9 * Math.sin(t * 0.33 + m.spin * 2),
      m.spin * 0.7 + t * 0.16 * (m.spin > 2.5 ? -1 : 1),
    ),
  );
const state = (t) => {
  const list = [],
    dots = [],
    tags = [];
  for (const m of CAST) {
    const a = t - m.from;
    if (a < 0) continue;
    const x = m.x * spread,
      stay = m.end === "stay",
      up = ease(0, RISE * 1.12, a);
    let y = mix(-1.05, stay ? m.rest : 0.02, up),
      px_ = x + 0.05 * Math.sin(a * 0.9 + m.spin),
      z = m.z,
      size = m.size * mix(0.55, 1, ease(0.3, RISE, a)) * (1 + 0.1 * m.z),
      show = ease(0, 1.1, a) * (stay ? 0.8 : 1),
      blur = 1 - ease(0.7, RISE * 0.96, a) * (stay ? 0.86 : 1),
      deep = stay ? 0.72 : 1 - ease(RISE * 0.82, RISE * 1.12, a);
    if (stay) y += 0.035 * Math.sin(a * 1.1 + m.spin);
    const b = a - RISE;
    if (!stay && b > 0) {
      const l = m.end === "cloud" ? 3.7 : 4.0,
        k = Math.min(1, b / l),
        e = k * k * (1.6 - 0.6 * k);
      if (m.end === "cloud") {
        px_ =
          mix(px_, CLOUD.x - 0.05 + 0.12 * Math.sin(m.spin), ease(0.08, 1, k)) +
          Math.sin(k * Math.PI) * 0.22 * spread;
        y = mix(y, CLOUD.y - 0.04, e * (2 - e) * 0.35 + e * 0.65);
      } else {
        px_ += 0.14 * Math.sin(b * 0.9) * spread;
        y += 1.35 * e;
      }
      z = mix(z, 0, ease(0, 1, k));
      size *= mix(1, m.end === "cloud" ? 0.42 : 0.5, ease(0.25, 1, k));
      show *= 1 - ease(m.end === "cloud" ? 0.8 : 0.5, 1, k);
      blur = 0.75 * ease(m.end === "cloud" ? 0.8 : 0.55, 1, k);
      // what is left of it in the air: a few glints
      if (m.end === "air")
        for (let i = 0; i < 9; i++) {
          const s = ease(0.5 + i * 0.03, 0.72 + i * 0.02, k) * (1 - ease(0.78, 1, k));
          if (s > 0.01)
            dots.push({
              at: new T.Vector3(
                px_ + Math.sin(i * 2.4 + b * 0.3) * (0.08 + 0.3 * k) * 0.8,
                y + Math.cos(i * 1.9) * 0.14 + 0.25 * (k - 0.5) * (i % 3),
                0,
              ),
              size: 0.012 + 0.006 * (i % 3),
              colour: [0.8, 0.95, 1],
              show: s * 0.8,
            });
        }
      if (m.label)
        tags.push({
          m,
          at: new T.Vector3(px_, y, z),
          size,
          show:
            ease(0.35, 1.0, b) * (1 - ease(m.end === "cloud" ? 2.0 : 1.9, m.end === "cloud" ? 2.8 : 2.7, b)),
        });
    }
    // under water a thing looks less deep than it is. When nobody is near they sink back and fade
    const gone = ease(LEAVE, LEAVE + 1.5, t);
    y -= gone * (y < 0.1 ? 0.5 : 0);
    if (y < 0) y *= 0.34;
    show *= 1 - gone;
    blur = Math.max(blur, gone * 0.8);
    if (gone && tags.at(-1)?.m === m) tags.at(-1).show *= 1 - gone;
    list.push({
      shape: m.shape,
      at: new T.Vector3(px_, y, z),
      turn: turn(m, t),
      size,
      show,
      blur,
      deep,
      light: 1,
    });
  }
  // the floor of the pool: only glints that come and go
  const w = ease(2.6, 4.4, t) * (1 - ease(LEAVE, LEAVE + 1.6, t));
  for (let i = 0; i < 20; i++) {
    const an = i * 2.399,
      R = 0.3 + 1.75 * Math.sqrt((i + 0.5) / 20);
    dots.push({
      at: new T.Vector3(
        Math.cos(an) * R * spread + 0.06 * Math.sin(t * 0.3 + i),
        -0.24 + 0.04 * Math.sin(t * 0.4 + i * 1.7),
        Math.sin(an) * R * 0.8,
      ),
      size: 0.03 + 0.022 * (i % 3),
      colour: i % 4 ? [0.7, 0.98, 1] : [1, 0.5, 0.42],
      show: w * (0.28 + 0.24 * Math.sin(t * 0.8 + i * 2.1)),
    });
  }
  return { list, dots, tags };
};
GlobalFonts.registerFromPath(`${DIR}/rubik.woff2`, "RubikV");
// a label as every text over the world: no frame, a soft shadow. Every letter wears the colour of its element
const INK = { H: "#ffffff", O: "#ff8272", C: "#d3d7de" },
  NAME = {
    water: [
      ["H", "H"],
      ["2", "H"],
      ["O", "O"],
    ],
    carbon: [
      ["C", "C"],
      ["O", "O"],
      ["2", "O"],
    ],
  };
const label = (x, name, X, Y, size, show) => {
  if (show < 0.01) return;
  const f = (t) => `600 ${/\d/.test(t) ? size * 0.62 : size}px RubikV`;
  let w = 0;
  for (const [t] of NAME[name]) {
    x.font = f(t);
    w += x.measureText(t).width;
  }
  x.save();
  x.globalAlpha = show;
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(8,14,30,.42)");
  g.addColorStop(0.55, "rgba(8,14,30,.20)");
  g.addColorStop(1, "rgba(8,14,30,0)");
  x.save();
  x.translate(X + w / 2, Y - size * 0.34);
  x.scale(w * 1.05, size * 1.1);
  x.fillStyle = g;
  x.fillRect(-1, -1, 2, 2);
  x.restore();
  x.shadowColor = "rgba(6,10,24,.85)";
  x.shadowBlur = size * 0.16;
  x.shadowOffsetY = size * 0.04;
  let q = X;
  for (const [t, k] of NAME[name]) {
    x.font = f(t);
    x.fillStyle = INK[k];
    x.fillText(t, q, Y + (/\d/.test(t) ? size * 0.16 : 0));
    q += x.measureText(t).width;
  }
  x.restore();
};
const c = createCanvas(W, H),
  x = c.getContext("2d"),
  pic = createCanvas(W, H),
  pc = pic.getContext("2d");
const frame = (t) => {
  // walking up: across the street, and then to the rim
  const u = ease(0, 3.0, t),
    near = ease(2, 9, t) * (1 - ease(LEAVE - 0.4, LONG - 0.4, t)),
    z = phone ? 1 + 0.12 * near : 1 + 0.2 * near,
    h = 1071 / z,
    w = (h * W) / H > 1920 ? 1920 : (h * W) / H,
    cx = 960,
    cy = phone ? 535 : mix(560, 575, near),
    box = (X, Y, w, h) => {
      const a = Math.min(Math.max(X - w / 2, 0), 1920 - w),
        b = Math.min(Math.max(Y - h / 2, 0), 1071 - h);
      return [a, b, a + w, b + h];
    };
  const V = box(cx, cy, w, h);
  U.view.value.set(...V);
  const z2 = 1 + 1.5 * u,
    h2 = 1071 / z2,
    w2 = Math.min(1920, (h2 * W) / H);
  U.view2.value.set(...box(phone ? mix(1240, 1545, u) : mix(960, 1560, u), mix(535, 880, u), w2, h2));
  U.into.value = ease(2.0, 3.1, t);
  U.wake.value = ease(2.6, 5.4, t) * (1 - ease(LEAVE, LEAVE + 2.4, t));
  U.time.value = t;
  const S = state(t);
  let k = 0,
    flash = 0;
  for (const m of CAST)
    if (m.end !== "stay") {
      const s = surface(m) - 0.12;
      if (t > s && t < s + 3.2 && k < 4) U.rings.value[k++].set(m.x * spread, m.z, s, m.label ? 1 : 0.6);
      const e = t - s,
        g =
          e > -0.25 && e < 1.1
            ? (e < 0.1 ? (e + 0.25) / 0.35 : 1 - (e - 0.1) / 1.0) * (m.label ? 1 : 0.55)
            : 0;
      if (g > flash) {
        flash = g;
        U.lit.value.set(960 + m.x * spread * PX, 764 + m.z * PX * 0.252, g * g * (3 - 2 * g));
      }
    }
  if (!flash) U.lit.value.z = 0;
  for (; k < 4; k++) U.rings.value[k].z = -9;
  let fed = 0,
    grow = 0;
  const come = CAST.filter((m) => m.end === "cloud").map((m) => surface(m) + 3.1);
  come.sort((p, q) => p - q);
  come.forEach((e, i) => {
    if (e < LEAVE) grow += [0.66, 0.16, 0.1, 0.08][i] * ease(e - 0.5, e + 1.6, t);
    fed = Math.max(fed, ease(e, e + 0.6, t) * (1 - ease(e + 0.8, e + 2.6, t)));
  });
  grow *= 1 - ease(LEAVE + 0.3, LEAVE + 2.6, t);
  U.cloud.value.set(960 + CLOUD.x * PX + 40 * ease(LEAVE, LONG, t), 764 - CLOUD.y * PX * 0.968, grow, fed);
  gl.setRenderTarget(back);
  gl.render(page, flat);
  gl.setRenderTarget(null);
  gl.render(show, flat);
  cam.setViewOffset(1920, 1071, V[0], V[1], V[2] - V[0], V[3] - V[1]);
  cam.updateMatrixWorld();
  glass.set(S.list, U.into.value > 0.95 ? S.dots : [], cam, W, H);
  gl.render(room, cam);
  const p = new Uint8Array(W * H * 4),
    d = pc.createImageData(W, H);
  context.readPixels(0, 0, W, H, context.RGBA, context.UNSIGNED_BYTE, p);
  for (let y = 0; y < H; y++) d.data.set(p.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  pc.putImageData(d, 0, 0);
  x.drawImage(pic, 0, 0);
  for (const g of S.tags) {
    const v = g.at.clone().project(cam),
      q = (g.size * PX * W) / (V[2] - V[0]);
    label(
      x,
      g.m.shape,
      (v.x * 0.5 + 0.5) * W + q * (phone ? 1.15 : 1.4),
      (0.5 - v.y * 0.5) * H - q * 0.75,
      phone ? 44 : 30,
      g.show,
    );
  }
  return c;
};
if (only !== undefined) {
  for (const t of only.split(",")) writeFileSync(`${out}-${t}.png`, frame(+t).toBuffer("image/png"));
  process.exit(0);
}
const f = spawn(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-s",
    `${W}x${H}`,
    "-r",
    `${FPS}`,
    "-i",
    "-",
    "-c:v",
    "libx264",
    "-crf",
    "19",
    "-preset",
    "medium",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    out,
  ],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const [from, to] = (process.env.PART ?? `0,${LONG}`).split(",").map(Number);
for (let i = Math.round(from * FPS); i < Math.round(to * FPS); i++) {
  const d = frame(i / FPS)
    .getContext("2d")
    .getImageData(0, 0, W, H).data;
  if (!f.stdin.write(Buffer.from(d.buffer.slice(0)))) await new Promise((r) => f.stdin.once("drain", r));
}
f.stdin.end();
f.on("close", () => process.exit(0));
