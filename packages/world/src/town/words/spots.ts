import * as T from "three";
import { lettering } from "../../street/marks";

const FONT = '"Rubik Variable", "Rubik", sans-serif';
/** Metres from the middle of a circle to its line. */
export const RADIUS = 0.76;
/** The widest line of words, in dots of its canvas: beside it there is room for its shadow. */
const MOST = 950;
/** A circle has room for its light around it. */
const PLATE = 1.55;
const SIGN = { back: "#080c16", text: "#ffffff", font: FONT };
/** From one line to the next, in dots of its canvas. */
const LINE = 78;
/** What tells the time in a sentence, such as `is` and `ing`. */
const TELLS = "#ffb3a0";
/** An end of a verb has a colour of its own, so that nobody takes it for another s. It is a small letter like the others. */
export const ENDS = "#ffd23f";
/** A sentence with its braces, and without them. An end of a verb stands in `<>`, and `<_>` is the gap where it belongs. */
export const plain = (text: string) => text.replace(/[{}<>]/g, "").replace("_", "___");
/** The same sentence in two lines, as even as they can be. What was in braces stays in them on both sides. */
export function halved(line: string, wide: (text: string) => number): string {
  let best = line;
  let least = wide(plain(line));
  for (let i = line.indexOf(" "); i > 0; i = line.indexOf(" ", i + 1)) {
    const [a, b] = [line.slice(0, i), line.slice(i + 1)];
    const longer = Math.max(wide(plain(a)), wide(plain(b)));
    if (longer >= least) continue;
    least = longer;
    best = a.lastIndexOf("{") > a.lastIndexOf("}") ? `${a}}\n{${b}` : `${a}\n${b}`;
  }
  return best;
}

/**
 * A circle on the ground that is a choice: what it means is painted in it. It lights up violet under whoever stands there.
 */
export class Choice {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  x: number;
  z: number;
  readonly #u = {
    map: { value: null as T.Texture | null },
    /** Where its picture is in the painting: from u, from v, and how wide and high. */
    on: { value: new T.Vector4(0, 0, 1, 1) },
    lit: { value: 0 },
    call: { value: 0 },
    off: { value: 0 },
    show: { value: 0 },
    drawn: { value: 1 },
  };
  /** Whether it is there, lights up and calls. They follow softly. */
  shown = false;
  calls = false;
  off = false;
  /** Its picture stands over it, and lies in it only under whoever is there. */
  lies = false;
  /** Its picture went away. */
  bare = false;
  #t = 0;

  constructor(x: number, z: number, turn = 0) {
    this.x = x;
    this.z = z;
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(2 * PLATE * RADIUS, 2 * PLATE * RADIUS).rotateX(-Math.PI / 2).rotateY(turn),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: this.#u,
        vertexShader: `varying vec2 q;void main(){q=(uv-.5)*${(2 * PLATE).toFixed(3)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D map;uniform vec4 on;uniform float lit,call,off,show,drawn;varying vec2 q;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){float r=length(q),px=fwidth(r)*.8;
 #define BAND(at,w) (smoothstep(at-w-px,at-w+px,r)*smoothstep(at+w+px,at+w-px,r))
 float disc=smoothstep(.97+px,.97-px,r),line=BAND(.955,mix(.028,.045,lit)),thin=BAND(.87,.009)*(1.-lit);
 float worn=mix(.82+.18*noise(q*17.),1.,lit);
 vec3 fill=mix(vec3(.114,.498,.525),vec3(.416,.184,.816),lit);
 float a=disc*mix(.86,.93,lit)*worn;vec3 c=fill*a;
 vec2 s=q/1.3+.5;vec2 dx=dFdx(s)*on.zw,dy=dFdy(s)*on.zw;
 vec4 t=textureGrad(map,on.xy+clamp(s,0.,1.)*on.zw,dx,dy)*step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.);t.a*=mix(1.,.45,off)*drawn;
 c=mix(c,t.rgb,t.a);a=mix(a,1.,t.a);
 float w=max(line,thin*.8)*worn;c=mix(c,vec3(1.,.98,.94),w);a=mix(a,1.,w);
 float g=max(lit,call)*(exp(-max(0.,r-.97)*7.)*.75)*smoothstep(${PLATE.toFixed(2)},1.1,r)*(1.-disc);
 c+=mix(vec3(1.,.95,.8),vec3(.62,.3,1.),lit)*g*(1.-a);a+=g*.55*(1.-a);
 gl_FragColor=vec4(c,a)*show*mix(1.,.62,off);}`,
      }),
    );
    this.mesh.position.set(x, 0.02, z);
    this.mesh.renderOrder = 2;
  }
  /** It lies somewhere else from now on. */
  put(x: number, z: number) {
    this.x = this.mesh.position.x = x;
    this.z = this.mesh.position.z = z;
  }
  /** The picture in it: a piece of a painting. */
  paint(map: T.Texture, [u, v, w, h]: readonly [number, number, number, number]) {
    this.#u.map.value = map;
    this.#u.on.value.set(u, v, w, h);
  }
  has({ x, z }: { x: number; z: number }) {
    return this.shown && Math.hypot(x - this.x, z - this.z) < RADIUS + 0.12;
  }
  step(dt: number, inside: boolean, calm: boolean) {
    this.#t += dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 9);
    const to = (u: { value: number }, v: number) => {
      u.value += (v - u.value) * k;
    };
    to(this.#u.lit, inside && !this.off ? 1 : 0);
    to(this.#u.off, this.off ? 1 : 0);
    to(this.#u.show, this.shown ? 1 : 0);
    to(this.#u.drawn, !this.bare && (!this.lies || inside) ? 1 : 0);
    to(this.#u.call, this.calls ? (calm ? 0.8 : 0.55 + 0.45 * Math.sin(this.#t * 3.4)) : 0);
    this.mesh.visible = this.#u.show.value > 0.01;
  }
}

/** Where a name stands on the page, in dots, and how far off its place is. */
export interface Name {
  x: number;
  y: number;
  /** Half of how wide it is, and half of how high. */
  half: readonly [number, number];
  far: number;
  shown: boolean;
}
/** Which names are written. Of two that would lie on one another only the nearer is, and it changes only with room to spare. */
export function apart<N extends Name>(names: readonly N[]): Set<N> {
  const kept = new Set<N>();
  const order = [...names].sort((a, b) => a.far - (a.shown ? 1 : 0) - (b.far - (b.shown ? 1 : 0)));
  for (const a of order) {
    const more = a.shown ? 4 : 14;
    const free = [...kept].every(
      (b) =>
        Math.abs(a.x - b.x) > a.half[0] + b.half[0] + more ||
        Math.abs(a.y - b.y) > a.half[1] + b.half[1] + more,
    );
    if (free) kept.add(a);
  }
  return kept;
}

/** Words that stand in the world and look at whoever plays, always as high on the page as they can be read. */
export class Words {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #canvas: HTMLCanvasElement;
  readonly #map: T.Texture;
  readonly #u: Record<"map" | "show" | "wide", T.IUniform>;
  #text = "";
  /** Half of how wide it is next to how high its letters are. */
  #half = 0;
  /** The gap for an end, from the middle of its words, in dots of its canvas. */
  #gap: readonly [x: number, y: number, tall: number, wide: number] = [0, 0, 1, 1];
  shown = false;
  /** How strong it is while it is shown. */
  much = 1;
  /** How many dots of the page its letters are high. */
  readonly #size: number;
  readonly #lines: number;

  /** `lines`: how many of them it has room for, one under the other. */
  constructor(size: number, lines = 1) {
    this.#size = size;
    this.#lines = lines;
    this.#canvas = Object.assign(document.createElement("canvas"), {
      width: 1024,
      height: 160 + (lines - 1) * LINE,
    });
    this.#map = new T.CanvasTexture(this.#canvas);
    this.#u = { map: { value: this.#map }, show: { value: 0 }, wide: { value: new T.Vector2(1, 1) } };
    this.#map.colorSpace = T.NoColorSpace;
    this.#map.premultiplyAlpha = true;
    // It is shown nearly as big as it was drawn.
    this.#map.generateMipmaps = false;
    this.#map.minFilter = T.LinearFilter;
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader:
          "uniform vec2 wide;varying vec2 q;void main(){q=uv;vec4 p=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*wide*p.w;gl_Position=p;}",
        fragmentShader:
          "uniform sampler2D map;uniform float show;varying vec2 q;void main(){gl_FragColor=texture2D(map,q)*show;}",
      }),
    );
    this.mesh.renderOrder = 24;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  /** Half of how wide and how high it is on the page, in dots. */
  get half() {
    return [this.#half * this.#size, this.#size * 0.7] as const;
  }
  /** What stands in braces is another colour, in a language that is written from the left. */
  write(marked: string, dir: "ltr" | "rtl" = "ltr") {
    if (marked === this.#text) return;
    this.#text = marked;
    const { width: w, height: h } = this.#canvas;
    const c = this.#canvas.getContext("2d") as CanvasRenderingContext2D;
    c.clearRect(0, 0, w, h);
    c.font = `700 64px ${FONT}`;
    c.direction = dir;
    const long = (text: string) => c.measureText(text).width;
    const room = this.#lines > 1;
    // A gap is as wide as what belongs there, so the lines don't change when it comes.
    const gap = marked.includes("<_>");
    const all = marked
      .replace("<_>", "<s>")
      .split("\n")
      .flatMap((line) =>
        room && !marked.includes("\n") && long(plain(line)) > MOST ? halved(line, long).split("\n") : line,
      )
      .map((line) => (gap ? line.replace("<s>", "<_>") : line));
    this.#half = 0;
    all.forEach((line, n) => {
      const text = plain(line);
      const y = h / 2 + (n - (all.length - 1) / 2) * LINE;
      if (line.includes("<")) {
        this.#ends(c, line, y);
        return;
      }
      const long = c.measureText(text).width;
      this.#half = Math.max(this.#half, long / 2 / 64);
      lettering(c, text, [w / 2, y, Math.min(w, long + 150), 160], 64, SIGN);
      c.textAlign = "left";
      c.textBaseline = "middle";
      c.fillStyle = TELLS;
      let before = "";
      line.split(/[{}]/).forEach((part, i) => {
        const shown = plain(part);
        if (i % 2) c.fillText(shown, (w - long) / 2 + c.measureText(before).width, y + 64 * 0.06);
        before += shown;
      });
    });
    this.#map.needsUpdate = true;
  }
  /** A line with the end of a verb in it, or with the gap for that end. Both are as wide, so nothing moves when it comes. */
  #ends(c: CanvasRenderingContext2D, line: string, y: number) {
    const w = this.#canvas.width;
    const parts = line.split(/(\{[^}]*\}|<[^>]*>)/).filter(Boolean);
    c.save();
    c.font = `700 64px ${FONT}`;
    c.textBaseline = "middle";
    const wides = parts.map((part) => c.measureText(part[0] === "<" ? "s" : plain(part)).width);
    const small = c.measureText("s");
    const long = wides.reduce((a, b) => a + b, 0);
    this.#half = Math.max(this.#half, long / 2 / 64);
    lettering(c, "", [w / 2, y, Math.min(w, long + 150), 160], 64, SIGN);
    c.font = `700 64px ${FONT}`;
    c.textAlign = "center";
    c.lineJoin = "round";
    c.strokeStyle = `${SIGN.back}d9`;
    for (const under of [true, false]) {
      let x = (w - long) / 2;
      parts.forEach((part, i) => {
        const wide = wides[i] as number;
        const middle = x + wide / 2;
        x += wide;
        const end = part[0] === "<";
        const on = y + 64 * 0.06;
        if (end) {
          const [up, down] = [small.actualBoundingBoxAscent, small.actualBoundingBoxDescent];
          const high = on + (down - up) / 2 - this.#canvas.height / 2;
          this.#gap = [middle - w / 2, high, up + down, wide];
        }
        c.fillStyle = end ? ENDS : part[0] === "{" ? TELLS : SIGN.text;
        if (part === "<_>") return;
        c.lineWidth = 10;
        if (under) c.strokeText(plain(part), middle, on);
        else c.fillText(plain(part), middle, on);
      });
    }
    c.restore();
  }
  /** Where the gap for an end is in the world, and how high and how wide the letter is there, in metres. */
  gap(cam: T.PerspectiveCamera, [wide, tall]: readonly [number, number]) {
    const k = this.#size / 64;
    const at = this.mesh.position.clone().project(cam);
    at.x += (this.#gap[0] * k * 2) / wide;
    at.y -= (this.#gap[1] * k * 2) / tall;
    at.unproject(cam);
    const far = at.clone().applyMatrix4(cam.matrixWorldInverse).z;
    const dot = (2 * -far * Math.tan(T.MathUtils.degToRad(cam.fov / 2))) / tall;
    return { at, tall: this.#gap[2] * k * dot, wide: this.#gap[3] * k * dot };
  }
  /** `at`: the middle of its words. `tall` and `wide`: the page, in dots. It always stays whole on the page. */
  step(
    dt: number,
    at: T.Vector3,
    cam: T.PerspectiveCamera,
    [wide, tall]: readonly [number, number],
    calm: boolean,
  ) {
    const { show } = this.#u;
    show.value += ((this.shown ? this.much : 0) - show.value) * (calm ? 1 : 1 - Math.exp(-dt * 9));
    const was = this.mesh.visible;
    this.mesh.visible = show.value > 0.01;
    // What nobody reads now takes no room on the graphics chip, and it is there again once it is shown.
    if (was && !this.mesh.visible) this.#map.dispose();
    if (!this.mesh.visible) return;
    const k = this.#size / 64;
    this.#u.wide.value.set((1024 * k * 2) / wide, (this.#canvas.height * k * 2) / tall);
    const on = at.clone().project(cam);
    const most = 1 - ((this.#half * this.#size + 24) * 2) / wide;
    on.x = most > 0 ? T.MathUtils.clamp(on.x, -most, most) : 0;
    this.mesh.position.copy(on.unproject(cam));
  }
  dispose() {
    this.#map.dispose();
  }
}

/** Evening comes over the upper part of the picture, so that the words there stand before something quiet and dark. */
export class Dusk {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly much = { value: 0 };

  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { much: this.much },
        vertexShader: "varying float h;void main(){h=uv.y;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:
          "uniform float much;varying float h;void main(){gl_FragColor=vec4(.09,.05,.13,.7*much*smoothstep(.5,.82,h));}",
      }),
    );
    this.mesh.renderOrder = 20;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  step(much: number) {
    this.much.value = much;
    this.mesh.visible = much > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const SIDE = 256;
/** Pictures for circles beside each other, each in a square of 24. */
export function drawn(all: readonly ((c: CanvasRenderingContext2D) => void)[]) {
  const canvas = Object.assign(document.createElement("canvas"), { width: SIDE * all.length, height: SIDE });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  all.forEach((draw, i) => {
    c.save();
    c.translate(SIDE * (i + 0.14), SIDE * 0.14);
    c.scale((SIDE * 0.72) / 24, (SIDE * 0.72) / 24);
    c.strokeStyle = c.fillStyle = "#fffaf0";
    c.lineWidth = 2.6;
    c.lineCap = c.lineJoin = "round";
    draw(c);
    c.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.NoColorSpace;
  return { map, at: (i: number) => [i / all.length, 0, 1 / all.length, 1] as const };
}

/** A letter as a picture for a circle. */
export function letters(all: readonly string[]) {
  const S = 256;
  const canvas = Object.assign(document.createElement("canvas"), { width: S * all.length, height: S });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#fffaf0";
  c.font = `800 190px ${FONT}`;
  all.forEach((t, i) => {
    c.fillText(t, S * (i + 0.5), S * 0.54);
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.NoColorSpace;
  return { map, at: (i: number) => [i / all.length, 0, 1 / all.length, 1] as const };
}
