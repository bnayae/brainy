import * as T from "three";
import { bytes } from "../../street/load";
import { Wave } from "../globe/wave";
import type { Stage } from "../live";
import { ON_GROUND } from "../reflected";
import { farFrom, PICTURES } from "./around";
import type { Ground } from "./grounds";

/** How long the place takes to open and to close, in seconds. */
const [OPENS, CLOSES] = [1.5, 0.8] as const;

/** Where the circle that calls lies before it, and from how near it opens and how far it closes, in metres. */
const DOOR = 2.6;
const CALLS = [3.7, 4.6] as const;
/** How many times as wide as the painting it goes on to both sides. */
const TIMES = 2.6;
/** It stands in an arc around a point so far before the middle, and its sky goes on over it by so much of its height. */
export const MIDST = 9;
const OVER = 0.45;

/** A painting, and nothing else done to it. */
export const FLAT =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
/** What a place is painted with. Each of them has a name, and comes once. */
export type Sheets = Readonly<Record<string, string>>;
export const NOISE = `float rnd(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}
float soft(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(p),rnd(p+vec2(1,0)),f.x),mix(rnd(p+vec2(0,1)),rnd(p+1.),f.x),f.y);}`;

export interface Lent {
  map: T.Texture;
  dispose(): void;
}

/** Something that stands on the ground and looks at whoever plays: where it is on its sheet, and where it stands. */
export interface Stood {
  /** Left, top, width and height, on the sheet of 1024 by 512. */
  cut: readonly [number, number, number, number];
  x: number;
  z: number;
  /** How wide it is, in metres. */
  wide: number;
  /** The other way round. */
  back?: boolean;
  /** It moves a little in the wind. */
  sways?: boolean;
}

/**
 * The place that an activity belongs to. It opens around it when somebody begins, out of the street, and closes when they
 * go. Its pictures come when one is near, and until they are here one sees the street. Its code comes by itself too,
 * through `Around`.
 *
 * Inside of it to the right is x, and z comes nearer, as in the activity itself.
 */
export abstract class Setting {
  /** All the places of a street. A phone has room for the pictures of one of them, so only the nearest has any. */
  static readonly #all = new WeakMap<T.Object3D, Set<Setting>>();
  readonly #others: Set<Setting>;
  #far = Number.POSITIVE_INFINITY;

  /** Everything of this place. */
  protected readonly group = new T.Group();
  protected readonly time = { value: 0 };
  protected readonly calm: boolean;
  readonly #scene = new T.Scene();
  readonly #guests = new T.Group();
  readonly #wave = new Wave();
  readonly #foot: T.Vector3;
  readonly #ground: Ground;
  readonly #off = new AbortController();
  readonly #tex = new Map<string, T.Texture>();
  /** A picture that belongs to the street, and is only used here. */
  #lent: Lent | null = null;
  #state: "not yet" | "on its way" | "here" | "ready" = "not yet";
  #upright: boolean | null = null;
  #share = 0;
  #called = false;
  /** The last picture of the street is kept, and the place opens over it. */
  #kept = false;
  #opens = false;
  /** What of the activity belongs to the street, and isn't there in this place. */
  readonly leaves: T.Object3D[] = [];

  constructor(stage: Stage, ground: Ground) {
    this.calm = stage.calm;
    this.#ground = ground;
    const street = stage.scene.scene;
    this.#others = Setting.#all.get(street) ?? new Set();
    Setting.#all.set(street, this.#others.add(this));
    this.group.position.set(ground[0], 0, ground[1]);
    this.group.rotation.y = ground[2];
    this.#foot = new T.Vector3(ground[0], 0.5, ground[1]);
    this.#scene.add(this.group, this.#guests);
  }
  /** The pictures that it needs, upright or on its side. */
  protected abstract sheets(upright: boolean): Sheets;
  /** A picture that the street has anyway. It comes to `build` as `lent`. */
  protected borrow(): Promise<Lent> | null {
    return null;
  }
  protected abstract build(tex: Readonly<Record<string, T.Texture>>, upright: boolean): void;
  protected abstract moves(dt: number): void;

  /**
   * Whoever comes to the circle that calls is there already, so that one never stands before a house that has nothing to
   * do with it. It opens for one who comes close and looks there, and closes when they turn away.
   */
  #comes(cam: T.PerspectiveCamera, me: readonly [x: number, z: number]) {
    const [x, z, turn] = this.#ground;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const far = Math.hypot(me[0] - x - s * DOOR, me[1] - z - c * DOOR);
    const e = cam.matrixWorld.elements;
    const looks = (e[8] as number) * s + (e[10] as number) * c;
    this.#called = this.#called ? far < CALLS[1] && looks > 0.5 : far < CALLS[0] && looks > 0.72;
    return this.#called;
  }
  /** How much of it is there, from 0 to 1. */
  get share() {
    return this.#share;
  }
  /** The street isn't drawn: one sees only the place, or what the street was like when it began to open. */
  get whole() {
    return this.#share >= 1 || this.#kept;
  }
  /** `on`: somebody is at it. `me`: where the player is. */
  step(dt: number, at: boolean, cam: T.PerspectiveCamera, me?: readonly [x: number, z: number]) {
    const on = at || (!!me && this.#comes(cam, me));
    const upright = cam.aspect < 1;
    const far = farFrom(this.#ground, cam, me);
    this.#far = on ? 0 : far;
    /** How much nearer another one is. */
    const nearer = this.#far - Math.min(...[...this.#others].map((o) => o.#far));
    // The phone was turned, so others are needed. They come when nobody would see it.
    if (this.#upright !== null && this.#upright !== upright && this.#state !== "on its way")
      this.#state = "not yet";
    if ((far < PICTURES.come || on) && nearer <= 0 && this.#state === "not yet") void this.#bring(upright);
    else if (
      (far > PICTURES.go || nearer > PICTURES.nearer) &&
      !on &&
      this.#share <= 0 &&
      this.#state === "ready"
    )
      this.#letGo();
    const goal = on && this.#state === "ready" ? 1 : 0;
    this.#opens = goal === 1;
    if (!goal) this.#kept = false;
    const k = this.calm ? 1 : dt / (goal ? OPENS : CLOSES);
    this.#share = goal ? Math.min(1, this.#share + k) : Math.max(0, this.#share - k);
    if (this.#share <= 0 || this.#share >= 1) this.#wave.rest();
    if (this.#share <= 0) return;
    if (!this.calm) this.time.value += dt;
    this.moves(dt);
  }
  async #bring(upright: boolean) {
    this.#state = "on its way";
    this.#upright = upright;
    try {
      const all = Object.entries(this.sheets(upright));
      this.#lent ??= await this.borrow();
      await Promise.all(
        all.map(async ([, url]) => {
          if (this.#tex.has(url)) return;
          const image = await createImageBitmap(new Blob([await bytes(url, undefined, this.#off.signal)]), {
            imageOrientation: "flipY",
            premultiplyAlpha: "none",
          });
          const t = new T.Texture(image);
          t.flipY = false;
          t.userData = { width: image.width, height: image.height };
          t.colorSpace = T.NoColorSpace;
          t.anisotropy = 4;
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.needsUpdate = true;
          // It is on the graphics chip after this, and doesn't need a second place in memory.
          t.onUpdate = () => image.close();
          this.#tex.set(url, t);
        }),
      );
      if (this.#off.signal.aborted) return this.#letGo();
      this.#empty();
      this.build(
        {
          ...Object.fromEntries(all.map(([name, url]) => [name, this.#tex.get(url) as T.Texture])),
          ...(this.#lent && { lent: this.#lent.map }),
        },
        upright,
      );
      this.#state = "here";
    } catch {
      // Without its place the activity is as it was, in the street.
      this.#state = this.#off.signal.aborted ? "on its way" : "not yet";
    }
  }
  /** Over the picture of the street, or instead of it. `guests` is what one plays with, and who plays. */
  draw(gl: T.WebGLRenderer, cam: T.PerspectiveCamera, guests: readonly T.Object3D[]) {
    if (this.#state === "here") {
      // Its programs are made and its pictures are on the chip before it is seen for the first time.
      this.#state = "on its way";
      for (const t of this.#tex.values()) gl.initTexture(t);
      void gl.compileAsync(this.#scene, cam).then(() => {
        if (this.#state === "on its way") this.#state = "ready";
      });
    }
    if (this.#share <= 0) return;
    if (this.#share < 1 && !this.#kept) {
      this.#wave.keep(gl);
      // Both of them in every picture would be too much for a phone, just when it has the most to do.
      this.#kept = this.#opens;
    }
    const homes = guests.map((o) => o.parent);
    this.#guests.add(...guests);
    const seen = this.leaves.map((o) => o.visible);
    for (const o of this.leaves) o.visible = false;
    // The circles and their words lie on the ground here too.
    cam.layers.enable(ON_GROUND);
    gl.render(this.#scene, cam);
    this.leaves.forEach((o, i) => {
      o.visible = seen[i] as boolean;
    });
    guests.forEach((o, i) => {
      homes[i]?.add(o);
    });
    if (this.#share < 1) this.#wave.draw(gl, this.#share, this.#foot, cam);
  }

  /**
   * The painting behind everything, so wide and so far away, in metres. `line`: how high in the painting the plain ends,
   * from its top, and `high` how high that is over the ground. `glows`: what is hot in it, and how much. To both sides
   * it goes on as in a mirror, for whoever looks there.
   *
   * `middle`: what stands between its sky and its land. `land` is a picture that is white where the land is. `code`
   * changes `c` at `v`, which goes from 0 to 1 over the painting, and `uniforms` are what it needs.
   */
  protected behind(
    map: T.Texture,
    o: {
      wide: number;
      far: number;
      shift?: number;
      line: number;
      high: number;
      falls?: boolean;
      middle?: { land: T.Texture; head: string; code: string; uniforms: Record<string, T.IUniform> };
    },
    glows = { value: 0 },
  ) {
    const { width, height } = map.userData as { width: number; height: number };
    const { middle } = o;
    // One never sees it smaller than it is painted, so it needs no smaller pictures of itself.
    for (const t of [map, middle?.land])
      if (t)
        Object.assign(t, {
          wrapS: T.MirroredRepeatWrapping,
          wrapT: T.ClampToEdgeWrapping,
          generateMipmaps: false,
          minFilter: T.LinearFilter,
        });
    const high = (o.wide * height) / width;
    const g = new T.PlaneGeometry(o.wide * TIMES, high * (1 + OVER), 48, 1).translate(
      0,
      (high * OVER) / 2,
      0,
    );
    // As far away on each side, so that the land ends as high wherever one looks.
    const round = o.far + MIDST;
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) / round;
      p.setX(i, Math.sin(a) * round);
      p.setZ(i, round * (1 - Math.cos(a)));
    }
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        depthWrite: false,
        uniforms: {
          t: { value: map },
          time: this.time,
          glows,
          land: { value: middle?.land ?? null },
          ...middle?.uniforms,
        },
        vertexShader: `varying vec2 v;void main(){v=vec2((uv.x-.5)*${TIMES.toFixed(1)}+.5,uv.y*${(1 + OVER).toFixed(2)});gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        // What is as hot as lava goes on glowing, and water that falls goes on falling.
        fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float time,glows;${NOISE}${middle ? `uniform sampler2D land;${middle.head}` : ""}
void main(){vec3 all=texture2D(t,v).rgb,c=all;float solid=1.;
${middle ? `solid=smoothstep(.55,.98,texture2D(land,v).g);${middle.code}c=mix(c,all,solid);` : ""}
float hot=smoothstep(.62,.8,c.r)*smoothstep(.34,.12,c.b)*smoothstep(.2,.42,c.r-c.b);
c+=hot*vec3(.34,.16,.04)*(.5+.5*sin(time*1.7+v.y*60.))*(.35+glows);
${
  o.falls
    ? `float fall=smoothstep(.56,.72,min(c.r,c.b))*smoothstep(.16,.05,c.r-c.b)*solid*step(.32,v.y)*step(v.y,.62);
c*=1.+fall*(soft(vec2(v.x*240.,v.y*34.+time*3.))-.5)*.34;`
    : ""
}gl_FragColor=vec4(c,1.);}`,
      }),
    );
    m.position.set(o.shift ?? 0, o.high + high * (o.line - 0.5), -o.far);
    m.renderOrder = -2;
    this.group.add(m);
    return m;
  }
  /** What stands on the ground, each with its shadow, all of them in one go. They look where the camera comes from. */
  protected stand(
    map: T.Texture,
    all: readonly Stood[],
    height: (x: number, z: number) => number,
    /** What else is done to their colour `c`, such as the light of the hour. */
    light?: { head: string; code: string; uniforms: Record<string, T.IUniform> },
  ) {
    const xyz: number[] = [];
    const uv: number[] = [];
    const sways: number[] = [];
    const index: number[] = [];
    const dark = { xyz: [] as number[], uv: [] as number[], index: [] as number[] };
    // From behind to before, so that each is seen through the leaves of the next.
    for (const s of [...all].sort((a, b) => a.z - b.z)) {
      const [x, y, w, h] = s.cut;
      const tall = (s.wide * h) / w;
      const base = height(s.x, s.z) - tall * (s.sways ? 0.07 : 0.03);
      const [l, r] = s.back ? [x + w, x] : [x, x + w];
      const o = xyz.length / 3;
      const turn = Math.atan2(-s.x, 12 - s.z) * 0.6;
      const [c, n] = [Math.cos(turn) * s.wide * 0.5, Math.sin(turn) * s.wide * 0.5];
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ] as const) {
        xyz.push(s.x + a * c, base + b * tall, s.z - a * n);
        uv.push((a < 0 ? l : r) / 1024, 1 - (b ? y : y + h) / 512);
        sways.push(s.sways ? b : 0);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
      const d = dark.xyz.length / 3;
      const [wide, deep] = [s.wide * 0.62, Math.min(1.1, 0.2 + s.wide * 0.16)];
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ] as const) {
        const [X, Z] = [s.x + 0.12 * s.wide + a * wide, s.z + b * deep];
        dark.xyz.push(X, height(X, Z) + 0.03, Z);
        dark.uv.push(a, b);
      }
      dark.index.push(d, d + 1, d + 2, d, d + 2, d + 3);
    }
    const shape = (p: number[], u: number[], i: number[]) => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
      g.setIndex(i);
      return g;
    };
    const shade = new T.Mesh(
      shape(dark.xyz, dark.uv, dark.index),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: FLAT,
        fragmentShader:
          "varying vec2 v;void main(){gl_FragColor=vec4(.10,.10,.16,.5*smoothstep(1.,.25,length(v)));}",
      }),
    );
    shade.renderOrder = 1;
    const g = shape(xyz, uv, index);
    g.setAttribute("sways", new T.Float32BufferAttribute(sways, 1));
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        side: T.DoubleSide,
        uniforms: { t: { value: map }, time: this.time, ...light?.uniforms },
        vertexShader:
          "attribute float sways;uniform float time;varying vec2 v;void main(){v=uv;vec3 p=position;p.x+=sways*.05*sin(time*1.1+p.x*.7+p.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
        fragmentShader: `varying vec2 v;uniform sampler2D t;${light?.head ?? ""}void main(){vec4 c=texture2D(t,v);if(c.a<.06)discard;${light?.code ?? ""}gl_FragColor=c;}`,
      }),
    );
    m.renderOrder = 2;
    this.group.add(shade, m);
  }
  #empty() {
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    this.group.clear();
  }
  /** Nobody is near any more, so all of it makes room. It comes again when somebody does. */
  #letGo() {
    this.#empty();
    for (const t of this.#tex.values()) t.dispose();
    this.#tex.clear();
    this.#lent?.dispose();
    this.#lent = null;
    this.#state = "not yet";
  }
  dispose() {
    this.#off.abort();
    this.#others.delete(this);
    this.#letGo();
    this.#wave.dispose();
  }
}
