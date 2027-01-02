import * as T from "three";
import { Pictures } from "../../street/place/place";
import { SIDE } from "../../town/globe/eye";
import type { Room, Ways } from "../inside";
import { Animal, type Beat, letGo, type Pose } from "./animal";
import { Hull } from "./hull";
import { type Large, type Round, School } from "./school";
import type { Kind } from "./shapes";

export type { Kind } from "./shapes";

const picture = (name: string) =>
  new URL(`../../../assets/town/journey/sea/${name}.avif`, import.meta.url).href;
const files = {
  tall: picture("water-tall"),
  wide: picture("water-wide"),
  floor: picture("floor"),
  jelly: picture("jelly"),
  light: picture("jelly-light"),
  dolphin: picture("dolphin"),
  "blue-shark": picture("blue-shark"),
  "whale-shark": picture("whale-shark"),
  "grey-whale": picture("grey-whale"),
} as const;

/** What one sees through the window now. */
export interface SeaSight {
  /** The two that one compares: the first one is at the left, or above. */
  pair: readonly [Kind, Kind];
  /** They show this part of them. */
  tells?: "tail" | "head" | null;
  /** One looks after these, to see who goes up. */
  follows?: readonly Kind[];
  /** Somebody large passes by far away. With `bared` one sees all of it, and otherwise only its tail. */
  large?: { kind: Kind; bared: boolean } | null;
  /** The small fish come near, and everyone else goes far away. */
  school?: boolean;
}

/** Everyone in the order of the picture: where it is, which way it looks, and how long it is next to a dolphin. */
const LONG: Record<Kind, number> = { dolphin: 1, "blue-shark": 1.1, "whale-shark": 1.22, "grey-whale": 1.2 };
/** Where the two are: in a tall picture one above the other, and in a wide one side by side. */
const SPOTS: Ways<readonly { at: readonly [number, number, number]; long: number }[]> = {
  tall: [
    { at: [-0.14, 3.36, -2.9], long: 2.6 },
    { at: [0.12, 1.98, -2.9], long: 2.6 },
  ],
  wide: [
    { at: [-2.05, 1.9, -2.9], long: 2.4 },
    { at: [2.5, 2.05, -2.9], long: 2.4 },
  ],
};
const LARGE: Ways<{
  at: readonly [number, number, number];
  shows: readonly [number, number, number];
  long: number;
}> = {
  tall: { at: [0.1, 2.75, -4.4], shows: [0, 2.7, -4.6], long: 4 },
  wide: { at: [0.2, 1.75, -4.4], shows: [0, 2.1, -4.4], long: 4.6 },
};
/** The colour of the water before somebody near the light, and before somebody deep down. */
const [WATER, DEEP] = ["#1a70a8", "#0e4a7e"];
/** Somebody far away in the blue. */
const PASSES = {
  kind: "grey-whale",
  far: 0.5,
  tall: { at: [1.85, -0.25, -9.6], turn: [-0.05, 0.72, 0.5], long: 4.6 },
  wide: { at: [3.9, -0.1, -9.6], turn: [-0.05, 0.5, 0.5], long: 6.4 },
} satisfies { kind: Kind; far: number } & Ways<Pose>;
/** In a tall picture, and in a wide one, the sea goes up so high before one is at the surface. */
const SURFACE: Ways<number> = { tall: 4.75, wide: 3.25 };
const JELLY: Ways<readonly [x: number, y: number, size: number]> = {
  tall: [-1.3, 1.12, 1.18],
  wide: [-2.45, 1.15, 1.05],
};
/** The round of the small fish: behind the animals, and near when it is about them. */
const SCHOOL: Ways<readonly [far: Round, near: Round]> = {
  tall: [
    { x: 0.1, y: 2.55, z: -6, wide: 1.75, deep: 1.1, apart: 1, long: 0.24 },
    { x: 0, y: 2.9, z: -3.1, wide: 0.55, deep: 0.4, apart: 0.95, long: 0.42 },
  ],
  wide: [
    { x: 0.1, y: 2.35, z: -6, wide: 3.2, deep: 1.1, apart: 1, long: 0.24 },
    { x: 0, y: 2.45, z: -3.1, wide: 1, deep: 0.4, apart: 0.85, long: 0.4 },
  ],
};
/** Seconds: going up to breathe, staying there, and coming back. */
const [UP, STAYS, DOWN] = [1.7, 1.2, 1.5];
export const BREATHES = UP + STAYS + DOWN;
const BUBBLES = 22;
const q = new T.Quaternion();
const one = new T.Vector3();
const place = new T.Matrix4();

// The light of the surface moves, and long rays come down and sway.
const waterFragment = `uniform sampler2D map;uniform float time,wide;varying vec2 v;
float ray(float x,float k){float f=fract(sin(k*91.7)*437.5),c=(k-5.)*.055/wide+.5,lean=(k-5.)*.13/wide+.02*sin(time*.21+k*2.),y=1.-v.y;
 float d=(v.x-c-lean*y)*wide*(1.9-y),w=.018+.03*f;return smoothstep(w,0.,abs(d))*(.05+.045*f)*(.7+.3*sin(time*.37+k*1.7));}
void main(){float top=smoothstep(.55,1.,v.y);vec2 p=v+vec2(sin(v.y*46.+time*.8)*.0026,sin(v.x*22.+time*.6)*.0034)*top;
 vec3 c=texture2D(map,p).rgb;float s=0.;for(int i=0;i<11;i++)s+=ray(v.x,float(i));
 s*=smoothstep(.06,.5,v.y)*smoothstep(1.02,.86,v.y);c+=(1.-c)*s*vec3(.62,.9,1.);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
const plain =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const netFragment = `uniform float time;varying vec2 v;
float net(vec2 p){vec2 q=p;float c=0.;for(int i=0;i<3;i++){float k=float(i)+1.;q+=vec2(sin(q.y*1.7+time*.5*k),cos(q.x*1.9-time*.4*k))*.35;c+=1./(1.+34.*abs(sin(q.x+q.y*.6*k)));}return c/3.;}
void main(){float a=net(v*vec2(13.,8.))*.19*smoothstep(0.,.9,v.y)*smoothstep(0.,.2,v.x)*smoothstep(1.,.8,v.x);gl_FragColor=vec4(vec3(.68,.95,1.)*a,1.);
 #include <colorspace_fragment>
}`;

/** A small picture that is drawn here, in lines and without any soft edge. */
function small(wide: number, high: number, draw: (c: CanvasRenderingContext2D) => void): T.Texture {
  const c = document.createElement("canvas");
  c.width = wide;
  c.height = high;
  draw(c.getContext("2d") as CanvasRenderingContext2D);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const bubble = (c: CanvasRenderingContext2D) => {
  c.strokeStyle = "rgba(235,252,255,.95)";
  c.lineWidth = 4;
  c.fillStyle = "rgba(190,240,255,.28)";
  c.beginPath();
  c.arc(32, 32, 26, 0, 7);
  c.fill();
  c.stroke();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(22, 22, 6, 0, 7);
  c.fill();
};
/** An arrow with two ends: this way and back. */
const arrow = (c: CanvasRenderingContext2D) => {
  for (const [wide, ink] of [
    [26, "rgba(8,20,40,.55)"],
    [13, "#ffe9a8"],
  ] as const) {
    c.strokeStyle = ink;
    c.lineWidth = wide;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(36, 64);
    c.lineTo(220, 64);
    c.moveTo(66, 32);
    c.lineTo(34, 64);
    c.lineTo(66, 96);
    c.moveTo(190, 32);
    c.lineTo(222, 64);
    c.lineTo(190, 96);
    c.stroke();
  }
};

/**
 * The window under the sea. The ship lets it down into the water, and one stands behind it: animals pass by, and one finds
 * out who of them has to go up to breathe.
 */
export class SeaWindow implements Room {
  readonly group = new T.Group();
  readonly behind = "#0a3f72";
  readonly shot = {
    tall: { from: [0, 3, 7.6], to: [0, 1.66, 0], fov: 46 },
    wide: { from: [0, 2.5, 7], to: [0, 1.6, 0], fov: 32 },
  } satisfies Room["shot"];
  readonly start = { tall: [0, -0.17], wide: [-0.68, 0.05] } satisfies Room["start"];
  readonly floor = { tall: [-1.8, 1.8, -0.54, 2], wide: [-4.2, 4.2, -0.54, 1.8] } satisfies Room["floor"];
  readonly light = {
    sun: "#eefaff",
    shade: "#8d93c8",
    edge: "#b8f0ff",
    from: [-0.2, 0.7, -0.35],
  } satisfies Room["light"];
  readonly #pictures: Pictures;
  readonly #calm: boolean;
  readonly #sun = new T.Vector3(-0.25, 1, 0.42).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), SIDE);
  readonly #room = new T.Vector3(-0.35, 0.8, 0.8).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), SIDE);
  #tex: Partial<Record<keyof typeof files, T.Texture>> = {};
  #made: { tall: boolean; water: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; hull: Hull } | null = null;
  #rest: { dispose(): void }[] = [];
  #net: T.ShaderMaterial | null = null;
  #jelly: { body: T.Sprite; light: T.Sprite } | null = null;
  #touched = 0;
  #school: School | null = null;
  #bubbles: T.InstancedMesh | null = null;
  #air: { at: T.Vector3; age: number; size: number; top: number }[] = [];
  #next = 0;
  #arrows: T.Mesh[] = [];
  #shows = 0;
  readonly #animals = new Map<Kind, Animal>();
  #sight: SeaSight | null = null;
  #tall = true;
  /** How long one follows them already, in seconds. */
  #gone = 0;
  #puffed = false;
  /** How near the small fish are, from 0 to 1. */
  #near = 0;

  constructor(signal: AbortSignal, calm: boolean) {
    this.#pictures = new Pictures(signal);
    this.#calm = calm;
  }
  static files = () => Object.values(files);
  async bring(tall: boolean) {
    const names = (Object.keys(files) as (keyof typeof files)[]).filter(
      (k) => k !== (tall ? "wide" : "tall") && !this.#tex[k],
    );
    await Promise.all(
      names.map(async (k) => {
        const map = await this.#pictures.get(files[k], 2048);
        map.minFilter = T.LinearMipmapLinearFilter;
        this.#tex[k] = map;
      }),
    );
  }
  has(tall: boolean) {
    return !!this.#tex[tall ? "tall" : "wide"] && !!this.#tex.light && !!this.#tex["grey-whale"];
  }
  show(sight: SeaSight) {
    const was = this.#sight;
    this.#sight = sight;
    if (was?.follows?.join() !== sight.follows?.join()) {
      this.#gone = 0;
      this.#puffed = false;
    }
    if (this.#made) this.#goes(!was);
  }
  /** Somebody touched the jelly: its edge lights up. */
  touch() {
    this.#touched = 1;
  }
  /** Where the middle of the jelly is, and how wide it is. */
  jelly(tall: boolean): { at: T.Vector3; size: number } {
    const [x, y, size] = JELLY[tall ? "tall" : "wide"];
    return { at: new T.Vector3(x, y, -1.75), size };
  }

  /** What is the same in every picture, and then what isn't. */
  #builds(tall: boolean) {
    const t = this.#tex;
    if (!this.#net) this.#furnish();
    this.#made?.hull.dispose();
    const old = this.#made?.water;
    old?.removeFromParent();
    old?.geometry.dispose();
    old?.material.dispose();
    const [wide, high, y] = tall ? [11.2, 16, 1.4] : [26, 13, 1.05];
    const water = new T.Mesh(
      new T.PlaneGeometry(wide, high),
      new T.ShaderMaterial({
        depthWrite: false,
        uniforms: {
          map: { value: t[tall ? "tall" : "wide"] },
          time: { value: 0 },
          wide: { value: wide / high },
        },
        vertexShader: plain,
        fragmentShader: waterFragment,
      }),
    );
    water.position.set(0, y, -13);
    water.renderOrder = -9;
    const hull = new Hull(tall, this.#room);
    this.group.add(water, hull.group);
    this.#made = { tall, water, hull };
    this.#tall = tall;
    this.#goes(true);
  }
  #furnish() {
    const t = this.#tex;
    const floor = t.floor as T.Texture;
    floor.wrapS = T.RepeatWrapping;
    floor.wrapT = T.MirroredRepeatWrapping;
    const own = <D extends { dispose(): void }>(d: D): D => {
      this.#rest.push(d);
      return d;
    };
    const ground = own(new T.PlaneGeometry(18, 8));
    const uv = ground.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 2);
    const planks = new T.Mesh(ground, own(new T.MeshBasicMaterial({ map: floor, color: "#e6dcdc" })));
    planks.rotation.x = -Math.PI / 2;
    planks.position.z = 3.1;
    // The light of the waves lies on the floor too.
    this.#net = own(
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time: { value: 0 } },
        vertexShader: plain,
        fragmentShader: netFragment,
      }),
    );
    const net = new T.Mesh(own(new T.PlaneGeometry(9, 3.6)), this.#net);
    net.rotation.x = -Math.PI / 2;
    net.position.set(0, 0.008, 1);
    net.renderOrder = 1;

    const sprite = (map: T.Texture, order: number) => {
      const s = new T.Sprite(own(new T.SpriteMaterial({ map, transparent: true, depthWrite: false })));
      s.renderOrder = order;
      return s;
    };
    this.#jelly = { body: sprite(t.jelly as T.Texture, 2), light: sprite(t.light as T.Texture, 3) };
    const many = (map: T.Texture, n: number, size: [number, number], order: number, opacity: number) => {
      const m = new T.InstancedMesh(
        own(new T.PlaneGeometry(...size)),
        own(new T.MeshBasicMaterial({ map: own(map), transparent: true, depthWrite: false, opacity })),
        n,
      );
      m.frustumCulled = false;
      m.renderOrder = order;
      own(m);
      return m;
    };
    this.#school = own(new School(this.#sun, -5));
    this.#bubbles = many(small(64, 64, bubble), BUBBLES, [1, 1], 4, 1);
    const both = own(small(256, 128, arrow));
    this.#arrows = [0, 1].map(() => {
      const m = new T.Mesh(
        own(new T.PlaneGeometry(1, 0.5)),
        own(new T.MeshBasicMaterial({ map: both, transparent: true, depthTest: false, depthWrite: false })),
      );
      m.renderOrder = 5;
      return m;
    });
    this.group.add(
      planks,
      net,
      this.#jelly.body,
      this.#jelly.light,
      this.#school.mesh,
      this.#bubbles,
      ...this.#arrows,
    );
  }
  #animal(kind: Kind): Animal {
    let a = this.#animals.get(kind);
    if (!a) {
      a = new Animal(kind, this.#tex[kind] as T.Texture, this.#sun, {
        at: [0, 2, -40],
        turn: [0, 0, 0],
        long: 1,
      });
      this.#animals.set(kind, a);
      this.group.add(a.group);
    }
    return a;
  }
  /** Sends everyone to where they belong in what is shown now. */
  #goes(at: boolean) {
    const s = this.#sight;
    if (!s) return;
    const now = this.#tall ? "tall" : "wide";
    const there = new Set<Kind>();
    const { large } = s;
    s.pair.forEach((kind, i) => {
      if (large) return;
      there.add(kind);
      const a = this.#animal(kind);
      a.veil = 0;
      const pose = this.#pose(kind, i, s.tells ?? null);
      const beat: Beat = s.tells === "tail" ? { much: 0.55, often: 0.5 } : { much: 0.42, often: 0.42 };
      if (at) a.jump(pose);
      const [x, y, z] = pose.at;
      if (s.school) a.go({ ...pose, at: [x * 1.4, y, z - 6] }, beat, 0.82);
      else a.go(pose, beat);
    });
    if (large) {
      there.add(large.kind);
      const isNew = !this.#animals.has(large.kind) || !this.#animals.get(large.kind)?.group.visible;
      const a = this.#animal(large.kind);
      const { at: from, shows, long } = LARGE[now];
      const size = long * (LONG[large.kind] / 1.2);
      const { flat } = a.shape;
      // First it swims away from us, so that its tail is all that is near.
      const pose: Pose = large.bared
        ? { at: shows, turn: flat ? [-0.08, 0.5, 0.55] : [0.02, 0.42, 0.06], long: size * 0.86 }
        : { at: from, turn: [0.02, -0.92, 0], long: size };
      if (isNew || at)
        a.jump({ ...pose, at: [pose.at[0] + (at ? 0 : 3.5), pose.at[1], pose.at[2] - 3] }, at ? 0 : 0.9);
      a.veil = large.bared ? 0 : 0.97;
      a.go(pose, { much: large.bared ? 0.4 : 0.7, often: 0.3 }, large.bared ? 0.08 : 0.1);
    }
    // Far away somebody large goes its way. Who that is one finds out later.
    if (!there.has(PASSES.kind) && !s.school) {
      there.add(PASSES.kind);
      const a = this.#animal(PASSES.kind);
      a.veil = 0;
      a.sea = DEEP;
      const pose = PASSES[now];
      if (at || !a.group.visible) a.jump(pose, PASSES.far);
      a.go(pose, { much: 0.5, often: 0.22 }, PASSES.far);
    }
    for (const [kind, a] of this.#animals) {
      if (kind !== PASSES.kind || large?.kind === kind || s.pair.includes(kind)) a.sea = WATER;
      a.group.visible = there.has(kind);
    }
    this.#shows = s.tells === "tail" ? 1 : 0;
  }
  #pose(kind: Kind, i: number, tells: "tail" | "head" | null): Pose {
    const spot = SPOTS[this.#tall ? "tall" : "wide"][i] as (typeof SPOTS)["tall"][number];
    const { flat } = this.#animal(kind).shape;
    const long = spot.long * LONG[kind];
    // The first one looks to the left, and the other one to the right.
    const way = i ? 1 : -1;
    const yaw = (a: number) => (i ? Math.PI - a : a);
    const { at } = spot;
    if (tells === "tail") return { at, turn: [-0.1, yaw(-0.86), 0], long };
    if (tells === "head")
      return { at, turn: [-0.05, yaw(0.95), flat ? -way * 0.55 : way * 0.05], long: long * 1.06 };
    return flat
      ? { at, turn: [-0.2, yaw(0.45), -way * 0.98], long }
      : { at, turn: [0.05, yaw(0.42), way * 0.1], long };
  }

  step(dt: number, time: number, tall: boolean) {
    if (this.has(tall) && this.#made?.tall !== tall) this.#builds(tall);
    if (!this.#made) return;
    const calm = this.#calm;
    this.#made.water.material.uniforms.time = { value: time };
    if (this.#net) this.#net.uniforms.time = { value: time };
    this.#follow(dt);
    for (const a of this.#animals.values()) if (a.group.visible) a.step(dt, time, calm);
    this.#breathes(dt);
    this.#swarm(time, dt);
    this.#glows(dt, time);
    this.#points(time, dt);
  }
  /** Whoever breathes air goes up, blows, and comes back. Whoever doesn't swims on as before. */
  #follow(dt: number) {
    const s = this.#sight;
    if (!s?.follows) return;
    this.#gone += dt;
    const t = this.#gone;
    const top = SURFACE[this.#tall ? "tall" : "wide"];
    const list: [Kind, Pose][] = s.large
      ? [[s.large.kind, this.#largePose(s.large.kind)]]
      : s.pair.map((k, i) => [k, this.#pose(k, i, null)]);
    for (const [kind, pose] of list) {
      if (!s.follows.includes(kind)) continue;
      const a = this.#animal(kind);
      if (!a.shape.flat) {
        a.go(pose, { much: 0.6, often: 0.6 });
        continue;
      }
      const [x, y, z] = pose.at;
      if (t < UP)
        a.go(
          { ...pose, at: [x, y + (top - y) * 1.15, z + 0.9], turn: [-0.5, pose.turn[1], pose.turn[2] * 0.6] },
          { much: 0.7, often: 0.9 },
        );
      else if (t < UP + STAYS)
        a.go(
          // While it is up there it goes further away, so that it comes down behind the other one.
          {
            ...pose,
            at: [x, top, z + (t < UP + STAYS * 0.4 ? 0.9 : -1.5)],
            turn: [-0.04, pose.turn[1], pose.turn[2] * 0.5],
          },
          { much: 0.3, often: 0.4 },
        );
      else a.go({ ...pose, at: [x, y, z - 1.5] }, { much: 0.45, often: 0.5 });
      if (t > UP && !this.#puffed) {
        this.#puffed = true;
        const from = a.point(0.187, 0.088);
        for (let i = 0; i < 14; i++) this.#blow(from, 0.9);
      }
    }
  }
  #largePose(kind: Kind): Pose {
    const { shows, long } = LARGE[this.#tall ? "tall" : "wide"];
    const { flat } = this.#animal(kind).shape;
    return {
      at: shows,
      turn: flat ? [-0.08, 0.5, 0.55] : [0.02, 0.42, 0.06],
      long: (long * LONG[kind] * 0.86) / 1.2,
    };
  }
  #blow(from: T.Vector3, wild = 0.2) {
    if (this.#air.length >= BUBBLES) this.#air.shift();
    this.#air.push({
      at: from.clone().add(one.set((Math.random() - 0.5) * wild * 0.5, Math.random() * wild * 0.2, 0)),
      age: 0,
      size: 0.04 + Math.random() * 0.07,
      top: SURFACE[this.#tall ? "tall" : "wide"] + 0.9,
    });
  }
  #breathes(dt: number) {
    const s = this.#sight;
    if (s && !s.large && !this.#calm) {
      this.#next -= dt;
      if (this.#next < 0) {
        this.#next = s.tells === "head" ? 0.16 : 0.34;
        for (const k of s.pair) {
          const a = this.#animal(k);
          if (a.shape.flat) this.#blow(a.point(0.187, 0.084));
        }
      }
    }
    const m = this.#bubbles;
    if (!m) return;
    this.#air = this.#air.filter((b) => b.at.y < b.top && b.age < 4);
    let i = 0;
    for (const b of this.#air) {
      b.age += dt;
      b.at.y += dt * (0.34 + b.size * 3);
      b.at.x += Math.sin(b.age * 5 + b.size * 90) * dt * 0.06;
      const size = b.size * Math.min(1, b.age * 6);
      m.setMatrixAt(i++, place.compose(b.at, q.identity(), one.set(size, size, 1)));
    }
    m.count = i;
    m.instanceMatrix.needsUpdate = true;
  }
  #swarm(time: number, dt: number) {
    if (!this.#school) return;
    const k = this.#sight?.school ? 1 : -1;
    this.#near = Math.min(1, Math.max(0, this.#near + (this.#calm ? k : (k * dt) / 1.6)));
    const near = this.#near * this.#near * (3 - 2 * this.#near);
    const [far, close] = SCHOOL[this.#tall ? "tall" : "wide"];
    const now = (of: keyof Round) => far[of] + (close[of] - far[of]) * near;
    const large: Large[] = [];
    for (const [kind, a] of this.#animals) {
      const long = a.group.scale.x;
      // Nobody has to go round who is far behind them.
      if (!a.group.visible || kind === PASSES.kind || a.group.position.z < -7) continue;
      large.push({ nose: a.point(0.05), tail: a.point(0.95), away: 0.17 * long + 0.06 });
    }
    const round: Round = {
      x: now("x"),
      y: now("y"),
      z: now("z"),
      wide: now("wide"),
      deep: now("deep"),
      apart: now("apart"),
      long: now("long"),
    };
    const { from } = this.shot[this.#tall ? "tall" : "wide"];
    this.#school.step(dt, time, round, one.set(...from), near > 0.5 ? [] : large, this.#calm);
  }
  #glows(dt: number, time: number) {
    const j = this.#jelly;
    if (!j) return;
    const [x, y, size] = JELLY[this.#tall ? "tall" : "wide"];
    const t = this.#calm ? 0 : time;
    this.#touched = Math.max(0, this.#touched - dt / 5);
    // Its bell closes and opens, and that carries it.
    const pulse = Math.sin(t * 1.5);
    for (const s of [j.body, j.light]) {
      s.position.set(x + Math.sin(t * 0.33) * 0.05, y + Math.sin(t * 1.5 - 0.9) * 0.03, -1.75);
      s.scale.set(size * 0.78 * (1 - pulse * 0.025), size * (1 + pulse * 0.03), 1);
      s.material.rotation = -0.2 + Math.sin(t * 0.4) * 0.05;
    }
    j.light.material.opacity = 0.62 + 0.14 * Math.sin(t * 0.8) + 0.38 * Math.min(1, this.#touched * 3);
  }
  /** Beside each tail, which way it goes: up and down, or from side to side. */
  #points(time: number, dt: number) {
    const s = this.#sight;
    const on = this.#shows;
    this.#arrows.forEach((m, i) => {
      const mat = m.material as T.MeshBasicMaterial;
      mat.opacity = Math.max(0, Math.min(1, mat.opacity + (on ? dt * 1.6 : -dt * 4)));
      m.visible = mat.opacity > 0.02;
      const kind = s?.pair[i];
      if (!kind || !m.visible) return;
      const a = this.#animal(kind);
      const { flat } = a.shape;
      const long = a.group.scale.x;
      const tail = a.point(1);
      m.scale.setScalar(0.8);
      const sway = this.#calm ? 0 : Math.sin(time * 3.1) * 0.04;
      m.position.set(
        tail.x + (flat ? (i ? -1 : 1) * 0.17 * long : (i ? 0.05 : -0.05) * long + sway),
        tail.y + (flat ? 0.05 * long + sway : -0.15 * long),
        tail.z + 0.3,
      );
      m.rotation.z = flat ? Math.PI / 2 : 0;
    });
  }
  dispose() {
    this.#made?.hull.dispose();
    this.#made?.water.geometry.dispose();
    this.#made?.water.material.dispose();
    for (const a of this.#animals.values()) a.dispose();
    for (const d of this.#rest) d.dispose();
    letGo();
    this.#pictures.dispose();
  }
}
