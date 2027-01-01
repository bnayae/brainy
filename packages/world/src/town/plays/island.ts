import * as T from "three";
import type { Shot, Stage } from "../live";
import { Around } from "./around";
import type { Bay } from "./bay";
import { Mark } from "./choices";
import { Craft, INK, paintFace } from "./craft";

/** The table stands beside the way, between the board of the flights and the gate, and one looks at it from the way. */
const GROUND = [-9, 1.1, Math.PI / 2] as const;
/** How wide and deep the island and its sea are, and how high each line is above the one before. */
const [WIDE, DEEP] = [5.6, 4.3] as const;
const STEP = 0.48;
/** How high the table is, where its near edge is, and how far before it the circles lie. */
const UP = 0.5;
const EDGE = 1.75;
const NEAR = 2.8;
/** As a map it stands up, so that one sees it from above. */
const LEANS = (56 * Math.PI) / 180;
const [NX, NZ] = [76, 60] as const;

/** How high a place of the island is, in lines above the sea. To the right and towards whoever looks, each from -1 to 1. */
export type Heights = (x: number, z: number) => number;
export interface IslandLook {
  /** Another name is another island. */
  name: string;
  height: Heights;
  /** It lies flat as a map, and one sees it from above. */
  flat: boolean;
  /** How high the sea stands now, in lines. */
  sea: number;
  /** Ways up, from the shore, each as points of the island. */
  ways: readonly { points: readonly (readonly [x: number, z: number])[]; says: string; color: string }[];
  /** The lines that a way goes over are counted on it. */
  counts: boolean;
  flag: readonly [x: number, z: number] | null;
}
const WAYS = 2;
const COUNTS = 6;
const LONG = 48;

/** An island on a table. It sinks into a map of itself, and the sea around it can rise. */
export class IslandTable {
  readonly craft: Craft;
  /** The bay where it stands in the sea. */
  readonly around: Around<Bay>;
  /** The bay knows which island it is. */
  #told = false;
  readonly #tray = new T.Group();
  readonly #land: T.Mesh;
  readonly #from = new Float32Array(NX * NZ);
  readonly #to = new Float32Array(NX * NZ);
  #morph = 1;
  readonly #u = {
    lift: { value: 0 },
    sea: { value: 0 },
  };
  readonly #water: T.Mesh;
  readonly #walls: { wall: T.Mesh; line: T.Mesh }[] = [];
  readonly #ways: { mesh: T.Mesh; edge: T.Mesh; name: Mark }[];
  readonly #counts: Mark[];
  readonly #flag: T.Group;
  #look: IslandLook | null = null;
  #there = 0;
  readonly #calm: boolean;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    this.around = new Around(stage, GROUND, () => import("./bay").then((m) => m.Bay));
    this.#tray.position.set(0, UP, EDGE);
    craft.group.add(this.#tray);

    const paint = craft.own(stage.scene.painted(undefined));
    Object.assign(paint.uniforms, this.#u);
    paint.vertexShader = paint.vertexShader
      .replace(
        "void main(){",
        "attribute float high;uniform float lift;varying float vH;void main(){vH=high;",
      )
      .replace("vec4(position,1.)", `vec4(position+vec3(0.,max(high,-.35)*${STEP}*lift,0.),1.)`);
    paint.fragmentShader = paint.fragmentShader
      .replace("void main(){", `${LAND}void main(){`)
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(land(vU,vH),1.);");
    const shape = new T.PlaneGeometry(WIDE, DEEP, NX - 1, NZ - 1).rotateX(-Math.PI / 2);
    shape.setAttribute("high", new T.BufferAttribute(new Float32Array(NX * NZ), 1));
    this.#land = craft.mesh(shape, paint);
    this.#land.position.set(0, 0.16, -DEEP / 2);
    this.#land.frustumCulled = false;
    this.#tray.add(this.#land);

    const sea = craft.own(
      new T.MeshBasicMaterial({ color: "#3f93c4", transparent: true, opacity: 0.78, depthWrite: false }),
    );
    this.#water = craft.mesh(new T.PlaneGeometry(WIDE, DEEP).rotateX(-Math.PI / 2), sea);
    this.#water.position.set(0, 0.17, -DEEP / 2);
    // Water that rose has sides too, as in a glass box. They are drawn from behind to before, so each is seen through the next.
    const glass = craft.own(
      new T.MeshBasicMaterial({ color: "#4f9fd0", transparent: true, opacity: 0.3, depthWrite: false }),
    );
    const edge = craft.plain("#d8f1ff", 0.75);
    [
      [0, 0, 0],
      [WIDE / 2, -DEEP / 2, Math.PI / 2],
      [-WIDE / 2, -DEEP / 2, -Math.PI / 2],
    ].forEach(([x = 0, z = 0, turn = 0], i) => {
      const long = i ? DEEP : WIDE;
      const wall = craft.mesh(new T.PlaneGeometry(long, 1).translate(0, 0.5, 0), glass);
      const line = craft.mesh(new T.BoxGeometry(long, 0.025, 0.025), edge);
      for (const m of [wall, line]) {
        m.position.set(x, 0.17, z);
        m.rotation.y = turn;
        m.renderOrder = 4;
        this.#tray.add(m);
      }
      this.#walls.push({ wall, line });
    });
    this.#water.renderOrder = 3;
    this.#tray.add(this.#water);
    this.#table();

    this.#ways = Array.from({ length: WAYS }, () => {
      const line = (color: string, order: number) => {
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.BufferAttribute(new Float32Array(LONG * 6), 3));
        const index: number[] = [];
        for (let i = 0; i < LONG - 1; i++)
          index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        g.setIndex(index);
        const mesh = craft.mesh(
          g,
          craft.plain(color, 1, {
            side: T.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -order * 2,
            polygonOffsetUnits: -order * 2,
          }),
        );
        mesh.frustumCulled = false;
        mesh.renderOrder = order;
        mesh.visible = false;
        this.#tray.add(mesh);
        return mesh;
      };
      return { edge: line(INK, 4), mesh: line("#ffffff", 5), name: new Mark("", [0, 0, 0], 0.72) };
    });
    this.#counts = Array.from({ length: COUNTS }, () => new Mark("", [0, 0, 0], 0.5));
    for (const { mesh } of this.#marks) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
    this.#flag = this.#pole();
  }
  get #marks() {
    return [...this.#ways.map((w) => w.name), ...this.#counts];
  }
  #table() {
    const { craft } = this;
    const wood = craft.painted(256, 64, (c, w, h) => {
      paintFace(c, w, h, "#8a5a38", 5, 2);
      c.strokeStyle = "rgb(60 34 22 / 0.4)";
      c.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        c.beginPath();
        c.moveTo(0, i * 11);
        c.bezierCurveTo(w * 0.3, i * 11 - 5, w * 0.6, i * 11 + 6, w, i * 11);
        c.stroke();
      }
    });
    const part = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = craft.mesh(new T.BoxGeometry(w, h, d), wood);
      m.position.set(x, y, z);
      this.#tray.add(m);
    };
    part(WIDE + 0.3, 0.12, DEEP + 0.3, 0, 0, -DEEP / 2);
    for (const z of [0.07, -DEEP - 0.07]) part(WIDE + 0.3, 0.3, 0.14, 0, 0.1, z);
    for (const x of [-1, 1]) part(0.14, 0.3, DEEP, x * (WIDE / 2 + 0.07), 0.1, -DEEP / 2);
    for (const x of [-1, 1])
      for (const z of [EDGE - 0.25, EDGE - DEEP + 0.25])
        craft.add(craft.mesh(new T.BoxGeometry(0.2, UP, 0.2), wood), x * (WIDE / 2 - 0.3), UP / 2, z);
    craft.solid(0, EDGE - DEEP / 2, WIDE + 0.3, DEEP + 0.3);
  }
  #pole() {
    const { craft } = this;
    const g = new T.Group();
    const pole = craft.mesh(
      new T.CylinderGeometry(0.022, 0.026, 0.8, 8),
      craft.painted(8, 32, (c, w, h) => {
        c.fillStyle = "#f2e8d2";
        c.fillRect(0, 0, w, h);
      }),
    );
    pole.position.y = 0.4;
    const cloth = craft.mesh(
      new T.PlaneGeometry(0.42, 0.27),
      craft.painted(84, 54, (c, w, h) => paintFace(c, w, h, "#d8402f", 7, 3)),
    );
    cloth.position.set(0.22, 0.66, 0);
    g.add(pole, cloth);
    g.visible = false;
    this.#tray.add(g);
    return g;
  }
  /** A place of the island, on the tray. */
  #on(x: number, z: number, high: number, over = 0.05): [x: number, y: number, z: number] {
    return [
      (x * WIDE) / 2,
      0.16 + Math.max(high, 0) * STEP * this.#u.lift.value + over,
      (z * DEEP) / 2 - DEEP / 2,
    ];
  }
  show(look: IslandLook) {
    const before = this.#look;
    this.#look = look;
    if (before?.name !== look.name) {
      this.#told = false;
      const high = this.#land.geometry.getAttribute("high") as T.BufferAttribute;
      this.#from.set(high.array as Float32Array);
      for (let i = 0; i < NX * NZ; i++)
        this.#to[i] = look.height(((i % NX) / (NX - 1)) * 2 - 1, (Math.floor(i / NX) / (NZ - 1)) * 2 - 1);
      this.#morph = before && !this.#calm ? 0 : 1;
      if (this.#morph === 1) {
        (high.array as Float32Array).set(this.#to);
        high.needsUpdate = true;
      }
      if (!before) this.#u.lift.value = look.flat ? 0 : 1;
    }
    this.#ways.forEach((w, i) => {
      const way = look.ways[i];
      w.mesh.visible = w.edge.visible = !!way;
      w.name.write(way?.says ?? "");
      if (way) (w.mesh.material as T.MeshBasicMaterial).color.set(way.color);
    });
    this.#flag.visible = !!look.flag;
  }
  /** A way lies on the island, however high it stands now. */
  #lay(at: number) {
    const look = this.#look;
    const way = look?.ways[at];
    const own = this.#ways[at];
    if (!look || !way || !own) return;
    const { points } = way;
    const put = Array.from({ length: LONG }, (_, i) => {
      const k = (i / (LONG - 1)) * (points.length - 1);
      const a = points[Math.floor(k)] ?? [0, 0];
      const b = points[Math.min(points.length - 1, Math.floor(k) + 1)] ?? a;
      const f = k - Math.floor(k);
      const [x, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      return { x, z, high: look.height(x, z), at: this.#on(x, z, look.height(x, z), 0.075) };
    });
    for (const [mesh, thick] of [
      [own.edge, 0.13],
      [own.mesh, 0.075],
    ] as const) {
      const p = mesh.geometry.getAttribute("position") as T.BufferAttribute;
      put.forEach(({ at: [x, y, z] }, i) => {
        const a = put[Math.max(0, i - 1)]?.at ?? [x, y, z];
        const b = put[Math.min(LONG - 1, i + 1)]?.at ?? [x, y, z];
        const d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        const [u, v] = [(-(b[2] - a[2]) / d) * (thick / 2), ((b[0] - a[0]) / d) * (thick / 2)];
        p.setXYZ(i * 2, x + u, y, z + v);
        p.setXYZ(i * 2 + 1, x - u, y, z - v);
      });
      p.needsUpdate = true;
    }
    const first = put[0];
    const next = put[6];
    if (first && next) {
      // Its name stands before its beginning, in the sea.
      const [dx, dz] = [first.x - next.x, first.z - next.z];
      const d = Math.hypot(dx, dz) || 1;
      own.name.move(this.#out(this.#on(first.x + (dx / d) * 0.12, first.z + (dz / d) * 0.12, 0, 0.16)));
    }
    if (!look.counts || at) return;
    // Where it goes over each line, its number.
    let n = 0;
    for (let i = 1; i < put.length && n < COUNTS; i++) {
      const line = n + 1;
      if ((put[i]?.high ?? 0) < line - 0.03) continue;
      const one = put[i];
      if (one) {
        this.#counts[n]?.write(`${line}`);
        this.#counts[n]?.move(this.#out([one.at[0], one.at[1] + 0.1, one.at[2] + 0.2]));
      }
      n++;
    }
    for (; n < COUNTS; n++) this.#counts[n]?.write("");
  }
  #out(p: readonly [number, number, number]): [number, number, number] {
    const v = this.#tray.localToWorld(new T.Vector3(...p));
    return [v.x, v.y, v.z];
  }
  /** `me`: where the player is, at it or not. */
  step(dt: number, cam: T.Camera, on: boolean, me?: readonly [x: number, z: number]) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    const { lift, sea } = this.#u;
    lift.value += ((look.flat ? 0 : 1) - lift.value) * k(2.6);
    // The sea rises slowly, so that one sees each line become its shore.
    const far = look.sea - sea.value;
    sea.value =
      this.#calm || Math.abs(far) < 0.01
        ? look.sea
        : sea.value + Math.sign(far) * Math.min(Math.abs(far), dt * (far > 0 ? 1.1 : 4));
    // As long as the map lies flat, the sea doesn't show what one should see in it.
    const bay = this.around.now;
    if (bay) {
      if (!this.#told) bay.shape(look.height);
      this.#told = true;
      bay.lift = look.flat ? 0 : 1;
      bay.sea = Math.max(0, sea.value);
    }
    this.around.step(dt, on, cam as T.PerspectiveCamera, me);
    this.#tray.rotation.x = LEANS * (1 - lift.value);
    this.#tray.position.y = UP + 0.18 * (1 - lift.value);
    this.#water.position.y = 0.17 + Math.max(0, sea.value) * STEP * lift.value;
    this.#water.visible = lift.value > 0.03;
    const deep = Math.max(0, sea.value) * STEP * lift.value;
    for (const { wall, line } of this.#walls) {
      wall.visible = line.visible = deep > 0.02;
      wall.scale.y = Math.max(0.001, deep);
      line.position.y = 0.17 + deep;
    }
    (this.#water.material as T.MeshBasicMaterial).opacity = 0.78 * Math.min(1, lift.value * 3);
    if (this.#morph < 1) {
      this.#morph = Math.min(1, this.#morph + dt / 0.7);
      const e = this.#morph * this.#morph * (3 - 2 * this.#morph);
      const high = this.#land.geometry.getAttribute("high") as T.BufferAttribute;
      for (let i = 0; i < NX * NZ; i++)
        high.array[i] = (this.#from[i] ?? 0) + ((this.#to[i] ?? 0) - (this.#from[i] ?? 0)) * e;
      high.needsUpdate = true;
    }
    this.#tray.updateWorldMatrix(true, false);
    for (let i = 0; i < WAYS; i++) this.#lay(i);
    if (look.flag) {
      const [x, z] = look.flag;
      this.#flag.position.set(...this.#on(x, z, look.height(x, z), 0));
      // On the map it stands up too, as a flag that was put on it.
      this.#flag.rotation.x = -LEANS * (1 - lift.value) * 0.75;
    }
    this.#there += ((on ? 1 : 0) - this.#there) * k(on ? 2.5 : 7);
    const eye = cam as T.PerspectiveCamera;
    this.#ways.forEach((w, i) => void w.name.step(look.ways[i]?.says ? this.#there : 0, eye));
    for (const m of this.#counts) m.step(look.counts && look.ways.length ? this.#there : 0, eye);
  }
  spot(x: number): [x: number, z: number] {
    return this.craft.spot(x, NEAR);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 6.1, 13.6], [0, 2.5, 0], 60)
      : this.craft.shot([0, 5, 12], [0, 1.55, 0], 44);
  }
  dispose() {
    this.around.dispose();
    for (const m of this.#marks) m.dispose();
    this.craft.dispose();
  }
}
/** The circle that calls one in. */
export const ISLAND = { ground: GROUND, line: NEAR } as const;

/** The land by its height, with a line at each step, and the sea around it. Under the water that rose it is darker. */
const LAND = `varying float vH;uniform float sea;
float rnd(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}
float soft(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(p),rnd(p+vec2(1,0)),f.x),mix(rnd(p+vec2(0,1)),rnd(p+1.),f.x),f.y);}
vec3 land(vec2 u,float h){
float n=soft(u*vec2(46.,36.))*.6+soft(u*vec2(110.,86.))*.4,e=h+(n-.5)*.18;
vec3 c=vec3(.93,.84,.6);
c=mix(c,vec3(.47,.66,.3),smoothstep(.12,.3,e));
c=mix(c,vec3(.63,.72,.38),smoothstep(.95,1.05,e));
c=mix(c,vec3(.8,.72,.44),smoothstep(1.95,2.05,e));
c=mix(c,vec3(.7,.53,.36),smoothstep(2.95,3.05,e));
c=mix(c,vec3(.58,.47,.43),smoothstep(3.95,4.05,e));
c=mix(c,vec3(.96,.97,1.),smoothstep(4.75,4.95,e));
c*=.9+.2*n;
float w=fwidth(h);
float l=abs(fract(h+.5)-.5)/max(w,1e-4),on=step(.4,h);
c=mix(c,vec3(.24,.13,.12),(1.-smoothstep(1.,2.1,l))*on*.92);
vec3 deep=mix(vec3(.2,.5,.7),vec3(.36,.68,.82),smoothstep(-.34,0.,h)*.8+.2*n);
c=mix(deep,c,smoothstep(-.02,.02,h));
c=mix(c,vec3(.24,.13,.12),(1.-smoothstep(1.,2.1,abs(h)/max(w,1e-4)))*.92);
if(sea>.02){c=mix(c,mix(c,vec3(.16,.42,.62),.55),1.-smoothstep(-.02,.02,h-sea));
c=mix(c,vec3(.97,.99,1.),(1.-smoothstep(1.4,2.8,abs(h-sea)/max(w,1e-4))));}
return c;}`;
