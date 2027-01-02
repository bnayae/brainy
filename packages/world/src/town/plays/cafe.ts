import * as T from "three";
import { SLATE } from "../../ways/slate";
import type { Shot, Stage } from "../live";
import { sign as letters } from "./paint";

/** The board of the café in the square, as large as it stands there (`larger` in places.ts). */
const AT = { x: 9.4, z: 9.6, turn: -0.45 };
/** Its side, as the camera of the street counts it. */
export const CAFE_SIDE = AT.turn;
/** From the board: to its right for whoever looks at it, and towards them. */
export const cafeAt = (right: number, near: number): [x: number, z: number] => {
  const [c, s] = [Math.cos(AT.turn), Math.sin(AT.turn)];
  return [AT.x + right * c + near * s, AT.z - right * s + near * c];
};
/** The same the other way round. */
export const fromCafe = (x: number, z: number): [right: number, near: number] => {
  const [c, s] = [Math.cos(AT.turn), Math.sin(AT.turn)];
  const [a, b] = [x - AT.x, z - AT.z];
  return [a * c - b * s, a * s + b * c];
};
/** So small are the circles of the numbers that no two of them meet. */
export const SMALL = 0.86;
export const NUMBERS = [-1, 0, 1].map((i) => cafeAt(i * 1.85, 2.75));
export const LINES = [-1, 1].map((i) => cafeAt(i * 1.4, 2.85));

const CHALK = "#f4f1e6";
const GOLD = "#ffd05c";
const RED = "#ff9a80";
const GREEN = "#9be38a";
/** How strong a line is that waits for its turn. */
const WAITS = 0.34;
type Draw = CanvasRenderingContext2D;

/** Of a fruit: a short line that leans, and a leaf beside it. */
function stalk(c: Draw, y: number) {
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(0, y);
  c.quadraticCurveTo(2, y - 18, 12, y - 32);
  c.stroke();
  c.beginPath();
  c.moveTo(14, y - 8);
  c.bezierCurveTo(22, y - 34, 46, y - 36, 60, y - 28);
  c.bezierCurveTo(52, y - 8, 34, y, 14, y - 8);
  c.fill();
}
/** The things of the café in chalk, and the fruit of the help, each in a square from -100 to 100. */
const things: Readonly<Record<string, (c: Draw) => void>> = {
  cup(c) {
    c.beginPath();
    c.moveTo(-86, -62);
    c.lineTo(62, -62);
    c.bezierCurveTo(60, 10, 34, 46, 8, 50);
    c.lineTo(-32, 50);
    c.bezierCurveTo(-58, 46, -84, 10, -86, -62);
    c.fill();
    c.lineWidth = 15;
    c.beginPath();
    c.ellipse(72, -22, 30, 27, 0, -1.9, 2.1);
    c.stroke();
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(-98, 72);
    c.quadraticCurveTo(-12, 86, 74, 72);
    c.stroke();
  },
  cookie(c) {
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, 80, 0, 7);
    c.stroke();
    for (const [a, b, r] of [
      [-34, -30, 13],
      [24, -40, 10],
      [44, 6, 12],
      [-6, 8, 11],
      [-44, 24, 10],
      [16, 46, 13],
    ] as const) {
      c.beginPath();
      c.arc(a, b, r, 0, 7);
      c.fill();
    }
  },
  // Full as the cup is, with a stalk and a leaf.
  apple(c) {
    c.beginPath();
    c.moveTo(0, -38);
    c.bezierCurveTo(-26, -60, -82, -50, -82, 8);
    c.bezierCurveTo(-82, 54, -46, 92, -22, 88);
    c.bezierCurveTo(-10, 86, -8, 82, 0, 82);
    c.bezierCurveTo(8, 82, 10, 86, 22, 88);
    c.bezierCurveTo(46, 92, 82, 54, 82, 8);
    c.bezierCurveTo(82, -50, 26, -60, 0, -38);
    c.fill();
    stalk(c, -46);
  },
  pear(c) {
    c.beginPath();
    c.moveTo(0, -58);
    c.bezierCurveTo(-34, -58, -30, -18, -46, 4);
    c.bezierCurveTo(-64, 26, -66, 90, 0, 90);
    c.bezierCurveTo(66, 90, 64, 26, 46, 4);
    c.bezierCurveTo(30, -18, 34, -58, 0, -58);
    c.fill();
    stalk(c, -64);
  },
};
function write(c: Draw, text: string, x: number, y: number, size: number, hue: string) {
  c.fillStyle = hue;
  c.direction = "ltr";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `700 ${size}px ${letters.font}`;
  c.fillText(text, x, y + size * 0.05);
}
function put(c: Draw, what: string, x: number, y: number, size: number, hue: string) {
  const thing = things[what];
  if (!thing) return write(c, what, x, y, size * 1.15, hue);
  c.save();
  c.translate(x, y);
  c.scale(size / 200, size / 200);
  c.fillStyle = c.strokeStyle = hue;
  c.lineCap = c.lineJoin = "round";
  thing(c);
  c.restore();
}

/** One thing in a line, or what stands between two of them. `under`: a number that was tried there. */
export interface Chalk {
  what: string;
  under?: string;
  /** What is asked for, or its answer. */
  asked?: boolean;
}
/** A line of the board, and whether it came out with the number that was tried. */
export interface ChalkLine {
  all: readonly Chalk[];
  right?: boolean | null;
  /** It isn't its turn now, so it is there only softly. */
  waits?: boolean;
}
const narrow = (what: string) => /^[+−=]$/.test(what);
/** One line, in the middle of a place that is so wide. */
function row(
  c: Draw,
  { all, right }: ChalkLine,
  x: number,
  y: number,
  wide: number,
  size: number,
  hue = CHALK,
) {
  // Signs take less room than things and numbers.
  const room = all.map(
    ({ what }) => (narrow(what) ? 0.72 : things[what] ? 1.08 : 0.42 + 0.66 * what.length) * size,
  );
  const sum = room.reduce((a, b) => a + b, 0);
  const k = Math.min(1, wide / sum);
  let left = x - (sum * k) / 2;
  all.forEach(({ what, under, asked }, i) => {
    const w = (room[i] ?? 0) * k;
    const own = asked ? (right ? GREEN : GOLD) : hue;
    put(c, what, left + w / 2, y, size * 0.94 * k, own);
    if (under)
      write(
        c,
        under,
        left + w / 2,
        y + size * 0.84 * k,
        size * 0.62 * k,
        right === false ? RED : right ? GREEN : GOLD,
      );
    left += w;
  });
}
/** A line of the board in a circle on the ground. */
export const lineIn =
  (all: readonly Chalk[]) =>
  (c: Draw, size: number): void =>
    row(c, { all }, size / 2, size * 0.54, size * 0.74, size * 0.3, "#fffaf0");

const [WIDTH, HEIGHT] = [800, 1000];

/** Where one sees the whole board from, and all the circles before it, wherever one stands at them. */
export function cafeShot(x: number, z: number, aspect: number): Shot {
  const upright = aspect < 1;
  // The narrower the picture, the further away.
  const back = Math.max(12.3, 5.72 / aspect);
  const [right] = fromCafe(x, z);
  const aside = Math.max(-3, Math.min(2, right));
  const [fx, fz] = cafeAt(aside * (upright ? 0.06 : 0.14), upright ? back : 11.3);
  const [tx, tz] = cafeAt(0, 0);
  return upright
    ? { from: [fx, back * 0.463, fz], to: [tx, 2.2, tz], fov: 62 }
    : { from: [fx, 3.6, fz], to: [tx, 2.8, tz], fov: 50 };
}

/** How far the board swings open, in radians, and how thick it is, in metres. */
const [SWINGS, THICK] = [1.92, 0.1];
/** The chalk as it shines: in the lines themselves, and softly around them. What is small in `bias` is a picture of less detail. */
const WARM = `uniform sampler2D map;uniform float near,time;varying vec2 vU;float ink(float b){vec3 c=texture2D(map,vU,b).rgb;return max(c.r,c.g);}
void main(){float line=smoothstep(.45,.8,ink(0.)),round=max(0.,ink(3.)-.25)+max(0.,ink(4.2)-.24)+max(0.,ink(5.2)-.23);vec3 own=texture2D(map,vU).rgb,halo=texture2D(map,vU,3.6).rgb;gl_FragColor=vec4((mix(vec3(1.,.72,.30),halo/max(.2,max(halo.r,halo.g)),.45)*round*.50*(1.-.9*line)+own*vec3(1.,.86,.62)*line*.16)*near*(.84+.16*sin(time*2.2+vU.y*5.)),1.);}`;
/** The board as a door: what was written on it stays on its front, and its frame is of wood. */
const LEAF = `uniform sampler2D map;varying vec2 vU;varying vec3 vO,vN,vF;
void main(){vec2 e=min(vU,1.-vU)*vec2(${SLATE.wide.toFixed(2)},${SLATE.high.toFixed(2)});bool face=abs(vF.z)>.5;float rim=face?1.-smoothstep(.11,.125,min(e.x,e.y)):1.;
 vec3 wood=mix(vec3(.50,.30,.19),vec3(.70,.43,.27),.5+.5*sin((e.x<e.y?vO.y:vO.x)*3.+sin(vO.y*9.+vO.x*7.)*.6));
 vec3 c=vF.z>.5?texture2D(map,vU).rgb:vec3(.17,.21,.235);c=mix(c,wood*(face?1.:.8),rim);
 gl_FragColor=vec4(c*(.62+.38*abs(dot(normalize(vN),vec3(-.505,.303,.808))))*vec3(1.04,.95,.98),1.);}`;

/** What is written on the board. It lies over the painted one, on both of its sides, and swings open with what is on it. */
export class Cafe {
  readonly group = new T.Group();
  /** What throws no shadow. */
  readonly glow: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #leaf = new T.Group();
  readonly #near = { value: 0 };
  readonly #time = { value: 0 };
  readonly #c: Draw | null;
  readonly #map: T.CanvasTexture;
  readonly #mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #behind: T.Mesh;
  readonly #slab: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #slate: HTMLCanvasElement;
  readonly #dust: HTMLCanvasElement;
  #key = "";

  constructor({ scene }: Stage) {
    const canvas = (w = WIDTH, h = HEIGHT) => {
      const one = document.createElement("canvas");
      one.width = w;
      one.height = h;
      return one;
    };
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    this.#slate = canvas();
    const s = this.#slate.getContext("2d");
    if (s) {
      const g = s.createLinearGradient(0, 0, WIDTH, HEIGHT);
      g.addColorStop(0, "#2f3a3e");
      g.addColorStop(1, "#232c31");
      s.fillStyle = g;
      s.fillRect(0, 0, WIDTH, HEIGHT);
      for (let i = 0; i < 22; i++) {
        const [x, y, r] = [random() * WIDTH, random() * HEIGHT, 80 + random() * 180];
        const e = s.createRadialGradient(x, y, 0, x, y, r);
        e.addColorStop(0, "rgba(220,230,226,.06)");
        e.addColorStop(1, "rgba(220,230,226,0)");
        s.fillStyle = e;
        s.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }
    // Chalk leaves small holes, and they are in the same places whatever is written.
    this.#dust = canvas();
    const d = this.#dust.getContext("2d");
    if (d)
      for (let i = 0; i < 6500; i++) {
        d.globalAlpha = 0.1 + random() * 0.3;
        d.beginPath();
        d.arc(random() * WIDTH, random() * HEIGHT, 0.5 + random() * 1.5, 0, 7);
        d.fill();
      }
    const board = canvas();
    this.#c = board.getContext("2d");
    this.#map = new T.CanvasTexture(board);
    this.#map.colorSpace = T.NoColorSpace;
    this.#map.anisotropy = 4;
    const { wide, high, up, out, lean } = SLATE;
    const shape = new T.PlaneGeometry(wide, high);
    shape.setAttribute("shade", new T.Float32BufferAttribute([1, 1, 1, 1], 1));
    this.#mesh = new T.Mesh(shape, scene.painted(this.#map));
    const map = { value: this.#map };
    const face = new T.Group();
    face.position.set(0, up, out);
    face.rotation.x = lean;
    // Whoever comes from behind reads the same there.
    const behind = new T.Mesh(shape, this.#mesh.material);
    this.#behind = behind;
    behind.position.set(0, up, -out);
    behind.rotation.set(lean, Math.PI, 0, "YXZ");
    this.glow = new T.Mesh(
      shape,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { map, near: this.#near, time: this.#time },
        vertexShader:
          "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: WARM,
      }),
    );
    this.glow.position.z = 0.02;
    this.glow.visible = false;
    // It hangs on the side where nobody stands.
    const slab = new T.Mesh(
      new T.BoxGeometry(wide, high, THICK).translate(-wide / 2, 0, 0),
      new T.ShaderMaterial({
        uniforms: { map },
        vertexShader:
          "varying vec2 vU;varying vec3 vO,vN,vF;void main(){vU=uv;vO=position;vF=normal;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: LEAF,
      }),
    );
    this.#leaf.position.set(wide / 2, 0, THICK / 2);
    this.#leaf.visible = false;
    this.#leaf.add(slab);
    this.#slab = slab;
    face.add(this.#mesh, this.glow, this.#leaf);
    this.group.position.set(AT.x, 0, AT.z);
    this.group.rotation.y = AT.turn;
    this.group.add(face, behind);
  }
  /** `near`: how much its chalk is awake. `open`: how far it is open. Both from 0 to 1. `cam`: who looks at it. */
  step(dt: number, near: number, open: number, calm: boolean, { position }: T.PerspectiveCamera) {
    this.#behind.visible = fromCafe(position.x, position.z)[1] < 0;
    this.#near.value = near * (1 - 0.5 * open);
    if (!calm) this.#time.value += dt;
    const shut = open <= 0;
    this.#mesh.visible = shut;
    this.glow.visible = shut && near > 0.01;
    this.#leaf.visible = !shut;
    this.#leaf.rotation.y = open * open * (3 - 2 * open) * SWINGS;
  }
  show(lines: readonly ChalkLine[]) {
    const c = this.#c;
    const key = JSON.stringify(lines);
    if (!c || key === this.#key) return;
    this.#key = key;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, WIDTH, HEIGHT);
    const each = HEIGHT / lines.length;
    lines.forEach((line, i) => {
      const under = line.all.some((t) => t.under);
      c.globalAlpha = line.waits ? WAITS : 1;
      row(c, line, WIDTH / 2, (i + 0.5) * each - (under ? 34 : 0), WIDTH * 0.9, 142);
    });
    c.globalAlpha = 1;
    c.globalCompositeOperation = "destination-out";
    c.drawImage(this.#dust, 0, 0);
    c.globalCompositeOperation = "destination-over";
    c.drawImage(this.#slate, 0, 0);
    this.#map.needsUpdate = true;
  }
  dispose() {
    for (const { geometry, material } of [this.#mesh, this.glow, this.#slab]) {
      geometry.dispose();
      material.dispose();
    }
    this.#map.dispose();
  }
}
