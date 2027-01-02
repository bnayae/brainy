import * as T from "three";
import { INK as ELEMENTS } from "../lab/elements";
import { bead, hueOfLink, LIGHTS, type LightName, ring } from "./beads";
import { INK, KIND, type Letter, tube } from "./garden";
import { FITS, fading, GLASS, half, halo, type LabSpot, OUT, PER, STRIP, see, strand } from "./lab";
import { sign } from "./paint";
import { drawn, flat } from "./things";

type Draw = CanvasRenderingContext2D;
const LETTERS = 9;
/** From one letter to the next, and how much more between two words of three letters. */
const EACH = 0.56;
const BETWEEN = 0.15;
const letterX = (i: number) => (i - (LETTERS - 1) / 2) * EACH + (Math.floor(i / 3) - 1) * BETWEEN;
const wordX = (i: number) => letterX(i * 3 + 1);
/** The links lie on the glass, closer together than the letters that build them. */
const linkX = (i: number) => (i - 1) * 1.12;
/** The chain of links: how wide and high its picture is, where its middle is, and in it, from above, its links. */
const CHAIN = { wide: 5.9, high: 1.94, y: 3.69, link: 0.36, round: 0.27 };

/** A low picture has room at its sides, and needs larger letters for the same size on the screen. */
export const SIDEWAYS = 1.35;

const goal = new T.Color();

/** Three letters in a circle on the ground, large enough to be read, and which of them is meant, if one is. */
export const threeOf = (three: string, meant?: number) => (c: Draw, size: number) => {
  const [w, h] = [size * 0.265, size * 0.37];
  for (const [i, l] of [...three].entries()) {
    c.save();
    // The one that is meant is larger, and the two beside it step back.
    if (meant !== undefined) c.globalAlpha = i === meant ? 1 : 0.6;
    c.translate(size / 2 + (i - (three.length - 1) / 2) * w * 1.03, size * 0.56);
    if (i === meant) c.scale(1.12, 1.12);
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, w * 0.12);
    c.rotate(-Math.PI / 2);
    c.fillStyle = tube(c, w, [KIND[l as Letter][0], KIND[l as Letter][1], KIND[l as Letter][2]]);
    c.fill();
    c.rotate(Math.PI / 2);
    c.lineWidth = w * 0.05;
    c.strokeStyle = INK;
    c.stroke();
    c.font = `800 ${w * 0.98}px ${sign.font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = sign.text;
    c.shadowColor = "rgba(6,10,20,.9)";
    for (const soft of [0.2, 0.1, 0.05]) {
      c.shadowBlur = w * soft;
      c.fillText(l, 0, h * 0.04);
    }
    c.restore();
  }
};

/** One letter in a circle on the ground. */
export const oneOf = (letter: string) => (c: Draw, size: number) => {
  c.save();
  c.beginPath();
  c.rect(size * 0.24, size * 0.18, size * 0.52, size * 0.72);
  c.clip();
  c.translate(size / 2, size * 0.53);
  c.scale(1.72, 1.72);
  c.translate(-size / 2, -size * 0.56);
  threeOf(letter)(c, size);
  c.restore();
};

/** What is shown there now. */
export interface JellyShown {
  /** The letters that are there, and after them empty places. */
  letters: string;
  /** What they build, and the one that doesn't belong there, if it was tried. */
  links: readonly string[];
  tried: string | null;
  /** The link that one reads the name of, and what it is made of. */
  named: { at: number; name: string; formula: string } | null;
  light: LightName | null;
  /** The three in the middle are the ones that one changes, and they have a frame. */
  frame?: boolean;
}

/** How it is seen now. */
export interface JellySeen {
  on: boolean;
  /** How much of the letters is seen. */
  strip: number;
  /** How far to the right the letter is that is meant now, if any, and how wide the light behind it is. */
  hot: number | null;
  wide: number;
  /** The light on its way over the glass. */
  wave: number;
  /** The picture is lower than it is wide. */
  low: boolean;
  /** Something lies over the glass, so what is on it isn't drawn. */
  behind: boolean;
}

/** Words that stand in the air, with a soft shade. */
export function soft(c: Draw, text: string, x: number, y: number, size: number, hue: string) {
  c.font = `800 ${size}px ${sign.font}`;
  c.fillStyle = hue;
  c.shadowColor = "rgba(6,10,20,.95)";
  for (const k of [0.34, 0.2, 0.1]) {
    c.shadowBlur = size * k;
    c.fillText(text, x, y);
  }
  c.shadowBlur = 0;
}
/** Each element of a formula in its own colour, as in the street of chemistry. */
export function formula(c: Draw, text: string, x: number, y: number, size: number) {
  c.save();
  c.direction = "ltr";
  c.textAlign = "left";
  const all = [...text.matchAll(/([A-Z][a-z]?)(\d*)/g)].flatMap(([, sort = "", many]) => [
    { text: sort, sort, size },
    ...(many ? [{ text: many, sort, size: size * 0.64 }] : []),
  ]);
  const wide = all.map((p) => {
    c.font = `800 ${p.size}px ${sign.font}`;
    return c.measureText(p.text).width + size * 0.03;
  });
  let at = x - wide.reduce((a, b) => a + b, 0) / 2;
  for (const [i, p] of all.entries()) {
    soft(c, p.text, at, y + (p.size < size ? size * 0.26 : 0), p.size, ELEMENTS[p.sort] ?? sign.text);
    at += wide[i] ?? 0;
  }
  c.restore();
}

function chain(c: Draw, w: number, h: number, { links, tried, named, light }: JellyShown) {
  const r = CHAIN.round * PER;
  const y = CHAIN.link * PER;
  const at = (i: number) => w / 2 + linkX(i) * PER;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineCap = "round";
  for (const [wide, hue] of [
    [17, INK],
    [9, "#a9bdd6"],
  ] as const) {
    c.lineWidth = wide;
    c.strokeStyle = hue;
    c.beginPath();
    c.moveTo(at(0) - r * 1.9, y);
    c.lineTo(at(2) + r * 1.9, y);
    c.stroke();
  }
  for (const i of [0, 1, 2]) {
    // Three letters are one word, and this is the link that it builds.
    const [x, half] = [w / 2 + wordX(i) * PER, 1.42 * EACH * PER];
    const low = h - 12;
    for (const [wide, hue] of [
      [9, INK],
      [4.5, "#e9f3ff"],
    ] as const) {
      c.globalAlpha = i <= links.length ? 1 : 0.5;
      c.lineWidth = wide;
      c.strokeStyle = hue;
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(x - half, low);
      c.lineTo(x - half, low - 15);
      c.lineTo(x + half, low - 15);
      c.lineTo(x + half, low);
      c.stroke();
    }
    c.globalAlpha = 1;
    const link = links[i] ?? (i === links.length ? tried : null);
    const there = i < links.length;
    c.beginPath();
    c.arc(at(i), y, r, 0, 7);
    c.fillStyle = "#10223a";
    if (there && light) {
      c.save();
      c.shadowColor = c.fillStyle = LIGHTS[light];
      c.shadowBlur = r * 0.9;
      c.fill();
      c.fill();
      c.restore();
    }
    c.fill();
    if (link) {
      // One that doesn't belong there is smaller than its place.
      bead(c, at(i), y, there ? r : r * 0.66, hueOfLink(link));
      ring(c, at(i), y, (there ? r : r * 0.66) * 1.22, link);
    } else if (there) {
      // It was changed, and nobody tried it yet.
      c.save();
      c.direction = "ltr";
      soft(c, "?", at(i), y + 4, 62, sign.text);
      c.restore();
    }
    c.lineWidth = 5;
    c.strokeStyle = there ? INK : "#ffffff";
    c.beginPath();
    c.arc(at(i), y, r, 0, 7);
    if (!there) c.setLineDash([13, 11]);
    c.stroke();
    c.setLineDash([]);
  }
  if (!named) return;
  // Where the glass is narrower its words stand nearer to the middle.
  const x = w / 2 + linkX(named.at) * PER * 0.6;
  soft(c, named.name, x, y + r + 42, 66, sign.text);
  // The longest of them has to stay on the glass.
  formula(c, named.formula, x, y + r + 110, named.formula.length > 8 ? 54 : 66);
}
/** The nine letters, each with the half that it fits, and the empty places after them. */
export function strip(
  c: Draw,
  w: number,
  h: number,
  letters: string,
  { many, where }: { many: number; where(i: number): number } = { many: LETTERS, where: letterX },
) {
  const [mid, out] = [h / 2, h * OUT];
  for (let i = 0; i < many; i++) {
    const x = w / 2 + where(i) * PER;
    const letter = letters[i] as Letter | undefined;
    const wide = EACH * PER * 0.88;
    if (!letter) {
      c.save();
      c.fillStyle = "rgba(12,26,46,.86)";
      c.strokeStyle = "rgba(255,255,255,.75)";
      c.lineWidth = 3.5;
      c.setLineDash([11, 9]);
      c.beginPath();
      c.roundRect(x - wide / 2, mid - out + 16, wide, 2 * out - 32, 10);
      c.fill();
      c.stroke();
      c.restore();
      continue;
    }
    const meet = mid + (KIND[letter][3] ? 1 : -1) * h * 0.045;
    half(c, FITS[letter], x, wide, mid + out, meet, 0.76);
    half(c, letter, x, wide, mid - out, meet, 0.76);
  }
  for (const s of [-1, 1])
    strand(c, [
      [34, mid + s * out],
      [w - 34, mid + s * out],
    ]);
}

/** A thin line of light around the three letters in the middle. */
function frame(c: Draw, w: number, h: number) {
  const [x, wide] = [w / 2 + wordX(1) * PER, 3 * EACH * PER + 8];
  const high = 2 * OUT * h + 44;
  c.save();
  c.strokeStyle = "#e9fbff";
  c.shadowColor = "#8feaff";
  c.lineWidth = 7;
  for (const blur of [26, 10]) {
    c.shadowBlur = blur;
    c.beginPath();
    c.roundRect(x - wide / 2, h / 2 - high / 2, wide, high, 18);
    c.stroke();
  }
  c.restore();
}

/** From the middle of a picture of it: the bell, its thin lines, its threads, and apart from it what gives light. */
const SIDE = 512;
function swimmer(c: Draw) {
  const R = 118;
  // The same each time.
  let seed = 7;
  const any = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const edge = (t: number) =>
    [Math.cos(Math.PI * (1 - t)) * R * 0.98, R * 0.22 + Math.sin(Math.PI * (1 - t)) * R * 0.2] as const;
  const bell = () => {
    c.beginPath();
    c.moveTo(-R, R * 0.22);
    c.bezierCurveTo(-R * 1.04, -R * 0.62, -R * 0.5, -R * 0.86, 0, -R * 0.86);
    c.bezierCurveTo(R * 0.5, -R * 0.86, R * 1.04, -R * 0.62, R, R * 0.22);
    c.bezierCurveTo(R * 0.6, R * 0.48, -R * 0.6, R * 0.48, -R, R * 0.22);
    c.closePath();
  };
  c.lineCap = "round";
  c.save();
  c.translate(SIDE / 2, SIDE * 0.4);
  for (let i = 0; i < 30; i++) {
    const [x, y] = edge((i + 0.5) / 30);
    const long = R * (0.7 + any() * 0.95);
    const swing = (any() - 0.5) * R * 0.28;
    c.strokeStyle = `rgba(205,232,248,${0.3 + any() * 0.35})`;
    c.lineWidth = 1 + any() * 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + swing, y + long * 0.35, x - swing, y + long * 0.7, x + swing * 0.6, y + long);
    c.stroke();
  }
  bell();
  const g = c.createRadialGradient(-R * 0.25, -R * 0.45, 0, 0, -R * 0.1, R * 1.1);
  g.addColorStop(0, "rgba(235,250,255,.5)");
  g.addColorStop(0.5, "rgba(150,205,230,.24)");
  g.addColorStop(1, "rgba(130,190,225,.46)");
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = "rgba(228,246,255,.85)";
  c.stroke();
  c.save();
  bell();
  c.clip();
  c.lineWidth = 1.3;
  c.strokeStyle = "rgba(235,250,255,.4)";
  for (let i = -9; i <= 9; i++) {
    const u = i / 9.5;
    c.beginPath();
    c.moveTo(u * R * 0.16, -R * 0.5);
    c.quadraticCurveTo(u * R * 0.95, -R * 0.45, u * R, R * 0.38);
    c.stroke();
  }
  c.restore();
  c.fillStyle = "rgba(238,250,255,.5)";
  c.beginPath();
  c.ellipse(0, -R * 0.42, R * 0.2, R * 0.12, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.moveTo(-R * 0.1, -R * 0.4);
  c.quadraticCurveTo(0, R * 0.2, R * 0.1, -R * 0.4);
  c.fill();
  c.restore();
  // Beside it the lights alone: little ones all along the edge, and what they throw on the bell.
  c.save();
  c.beginPath();
  c.rect(SIDE, 0, SIDE, SIDE);
  c.clip();
  c.translate(SIDE * 1.5, SIDE * 0.4);
  const throws = c.createRadialGradient(0, R * 0.2, 0, 0, R * 0.1, R * 1.75);
  throws.addColorStop(0, "rgba(255,255,255,.34)");
  throws.addColorStop(0.5, "rgba(255,255,255,.17)");
  throws.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = throws;
  c.fillRect(-SIDE / 2, -SIDE / 2, SIDE, SIDE);
  c.fillStyle = "#ffffff";
  c.shadowColor = "#ffffff";
  for (let i = 0; i <= 36; i++) {
    const [x, y] = edge(i / 36);
    for (const [r, blur] of [
      [2.6, 20],
      [3.2, 8],
    ] as const) {
      c.shadowBlur = blur;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
  }
  c.restore();
}
const glass = /* glsl */ `
varying vec2 vU;
uniform sampler2D map;
uniform vec3 hue;
uniform float time, lit, wave, much;
float soft(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
void main() {
  vec2 p = vU * 2. - 1.;
  float r = length(p);
  vec3 g = mix(vec3(.11, .3, .46), vec3(.02, .06, .14), smoothstep(0., 1., length(p - vec2(-.1, .25))));
  g = mix(g, g * .55 + hue * .07, lit);
  // It swims: the bell closes and opens, and the threads follow a little later.
  float beat = sin(time * 1.9);
  vec2 q = p - vec2(.03 * sin(time * .6), .27 + .03 * sin(time * 1.9 - .8));
  q.x *= 1. + .05 * beat * smoothstep(.5, -.3, q.y);
  q.x += .045 * sin(q.y * 7. + time * 1.9) * smoothstep(-.1, -.9, q.y);
  vec2 u = q / 2.14 + .5;
  u.y += .1;
  float in1 = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.);
  vec4 body = texture2D(map, vec2(clamp(u.x, .002, .998) * .5, u.y)) * in1;
  float shine = texture2D(map, vec2(.5 + clamp(u.x, .002, .998) * .5, u.y)).a * in1;
  vec3 c = mix(g, mix(vec3(.72, .86, .95), vec3(.8, .95, .95) * .6 + hue * .4, lit), body.a * mix(.72, .9, lit));
  c += lit * (hue * shine * 1.5 + vec3(1.) * smoothstep(.7, 1., shine) * .9);
  c += .22 * vec3(.8, .9, 1.) * smoothstep(.75, 1., shine) * (1. - lit);
  c *= 1. - .55 * smoothstep(.82, 1., r);
  float a = atan(p.y, p.x);
  c += .3 * soft(abs(r - .93) - .008) * (smoothstep(2., 2.1, a) * smoothstep(2.75, 2.65, a));
  c += vec3(.55, .9, 1.) * .3 * smoothstep(.22, 0., abs(distance(p, vec2(0., -1.)) - wave * 2.6)) * step(.001, wave) * (1. - wave);
  gl_FragColor = vec4(c, soft(r - .995) * much);
}`;

/** A jellyfish on the round glass of the laboratory, nine letters before it, and the links that they build. */
export class Jelly {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #glass: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;
  readonly #strip: T.Mesh;
  readonly #chain: T.Mesh;
  readonly #hot: T.Mesh;
  readonly #maps: { map: T.CanvasTexture; draw(s: JellyShown): void; key: string }[] = [];
  readonly #sea: T.Texture;
  #shown: JellyShown = { letters: "", links: [], tried: null, named: null, light: null };
  #much = 0;
  #time = 0;
  #large = 1;

  constructor(at: LabSpot, calm: boolean) {
    this.#calm = calm;
    const k = at.large;
    this.#sea = drawn(SIDE * 2, SIDE, swimmer);
    this.#glass = new T.Mesh(
      new T.CircleGeometry(GLASS.wide * k, 64),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          map: { value: this.#sea },
          hue: { value: new T.Color().setStyle(LIGHTS.green, T.LinearSRGBColorSpace) },
          time: { value: 0 },
          lit: { value: 0 },
          wave: { value: 0 },
          much: { value: 0 },
        },
        vertexShader:
          "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: glass,
      }),
    );
    this.#glass.position.set(0, GLASS.high * k, 0.325 * k);
    this.#glass.renderOrder = 7;
    const plane = (wide: number, high: number, map: T.Texture, order: number) => {
      const mesh = new T.Mesh(flat(wide, high), fading(map));
      mesh.renderOrder = order;
      return mesh;
    };
    const written = (
      [wide, high]: readonly [number, number],
      order: number,
      draw: (c: Draw, w: number, h: number, s: JellyShown) => void,
    ) => {
      const map = drawn(wide * PER, high * PER, () => {});
      this.#maps.push({
        map,
        key: "",
        draw(s) {
          const canvas = map.image as HTMLCanvasElement;
          const c = canvas.getContext("2d");
          if (!c) return;
          c.clearRect(0, 0, canvas.width, canvas.height);
          c.save();
          draw(c, canvas.width, canvas.height, s);
          c.restore();
          map.needsUpdate = true;
        },
      });
      return plane(wide, high, map, order);
    };
    this.#strip = written([CHAIN.wide, STRIP.high], 9, (c, w, h, s) => {
      strip(c, w, h, s.letters);
      if (s.frame) frame(c, w, h);
    });
    this.#chain = written([CHAIN.wide, CHAIN.high], 10, chain);
    this.#hot = plane(1, 1, halo("200,240,255"), 8);
    this.#hot.position.set(0, STRIP.y, STRIP.near - 0.02);
    this.#fit(1);
    this.group.add(this.#glass, this.#strip, this.#chain, this.#hot);
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = at.turn;
    this.group.visible = false;
    this.#draw();
  }
  /** Whether it covers the glass, so that nothing behind it has to be drawn. */
  get covers() {
    return this.#much > 0.98;
  }
  /** How far to the right a letter is. */
  xOf(i: number) {
    return letterX(i) * this.#large;
  }
  /** The chain stands on the letters, however large they are. */
  #fit(large: number) {
    this.#large = large;
    for (const m of [this.#strip, this.#chain]) m.scale.setScalar(large);
    const y = STRIP.y - (large - 1) * 0.3;
    this.#strip.position.set(0, y, STRIP.near);
    this.#chain.position.set(0, y + (CHAIN.y - STRIP.y) * large, STRIP.near + 0.02);
  }
  show(now: JellyShown) {
    this.#shown = now;
    this.#draw();
  }
  #draw() {
    const { letters, frame: framed, ...rest } = this.#shown;
    for (const [i, m] of this.#maps.entries()) {
      const key = i ? JSON.stringify(rest) : framed ? `${letters} framed` : letters;
      if (m.key === key && (i || letters)) continue;
      m.key = key;
      m.draw(this.#shown);
    }
  }
  step(dt: number, { on, strip, hot, wide, wave, low, behind }: JellySeen) {
    const large = low ? SIDEWAYS : 1;
    if (large !== this.#large) this.#fit(large);
    const go = (k: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * k));
    this.#much += ((on ? 1 : 0) - this.#much) * go(7);
    this.group.visible = this.#much > 0.01;
    if (!this.group.visible) return;
    if (!this.#calm) this.#time += dt;
    const { hue, ...u } = this.#glass.material.uniforms;
    const { light } = this.#shown;
    const set = (name: string, v: number) => {
      const one = u[name];
      if (one) one.value = v;
    };
    const was = u.lit?.value ?? 0;
    set("lit", was + ((light === "faint" ? 0.3 : light ? 1 : 0) - was) * go(3.2));
    if (light && hue)
      (hue.value as T.Color).lerp(goal.setStyle(LIGHTS[light], T.LinearSRGBColorSpace), go(4));
    set("time", this.#time);
    set("wave", wave);
    set("much", this.#much);
    see(this.#strip, this.#much * strip);
    // In a low picture the glass before it is larger than this one, and leaves nothing of it to see.
    see(this.#chain, behind ? 0 : this.#much * strip);
    this.#glass.visible = !behind;
    if (hot !== null) this.#hot.position.x += (hot - this.#hot.position.x) * go(12);
    this.#hot.scale.set(wide * large, 2.5 * large, 1);
    see(this.#hot, hot === null ? 0 : 0.8 * this.#much * strip);
  }
  dispose() {
    this.#sea.dispose();
    for (const { map } of this.#maps) map.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      (o.material as T.ShaderMaterial).uniforms.map?.value?.dispose();
      o.material.dispose();
    });
  }
}
