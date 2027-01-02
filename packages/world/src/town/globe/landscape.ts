import * as T from "three";
import { MIDDLE, SUN } from "./ball";
import type { Board, Landscape as Entry, Kite } from "./lands";

/** How high a picture is that the numbers in lands.ts were written for: an upright one, and one on its side. */
export const HIGH = { up: 780, wide: 360 };
/** Half of its width. */
const HALF = { up: 180, wide: 390 };
/** How far the ground goes behind the globe when there is no wall, and how far towards us, in metres. */
const FAR = 30;
const NEAR = 24;
const WIDE = 60;

/** Where one looks from, and the picture one sees there. */
export interface Eye {
  camera: T.PerspectiveCamera;
  /** To the right of the picture, along the ground, and which way the globe looks at us. */
  right: T.Vector3;
  side: number;
}

const TURN = 2 * Math.PI;

const flat =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const f = (v: number) => v.toFixed(4);
const between = ([low, high]: [number, number]) => `step(v.y,${f(high)})*step(${f(low)},v.y)`;
/** What a painting does by itself. Each part is only there where it is asked for. */
const board = ({
  part: [a, b] = [0, 1],
  water,
  wind,
  falls,
  lights,
  soft,
}: Board) => `precision highp float;varying vec2 v;uniform sampler2D t;uniform float time;
float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
float soft(vec2 p){vec2 i=floor(p),g=fract(p);g=g*g*(3.-2.*g);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),g.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),g.x),g.y);}
void main(){vec2 q=vec2(mix(${f(a)},${f(b)},v.x),v.y);vec4 c=texture2D(t,q);
${
  water
    ? `float sea=smoothstep(.02,.16,c.b-c.r)*${between(water)};q.x+=sea*(sin(v.y*420.+time*2.1)*.0011+sin(v.y*170.-time*1.3+v.x*30.)*.0013);c=texture2D(t,q);float r=rnd(floor(v*vec2(260.,420.)));c.rgb+=sea*step(.985,r)*pow(max(0.,sin(time*2.4+r*400.)),6.)*.35;`
    : ""
}${
  wind
    ? `float field=smoothstep(${f(wind[1])},${f(wind[1] * 0.72)},v.y)*step(${f(wind[0])},v.y);float gust=soft(vec2(v.x*7.-time*.55,v.y*13.+time*.12));q.x+=field*sin(v.x*90.-time*2.4+v.y*70.)*gust*.0016;c=texture2D(t,q);c.rgb*=1.+field*smoothstep(.5,.95,gust)*.17;`
    : ""
}${
  falls
    ? `float fall=smoothstep(${f(falls[0])},${f(falls[0] + 0.02)},v.x)*smoothstep(${f(falls[2])},${f(falls[2] - 0.02)},v.x)*smoothstep(${f(falls[1])},${f(falls[1] + 0.05)},v.y)*smoothstep(${f(falls[3])},${f(falls[3] - 0.03)},v.y)*smoothstep(.42,.7,min(c.r,c.b));c.rgb*=1.+fall*(soft(vec2(v.x*150.,v.y*16.+time*2.6))-.5)*.5;`
    : ""
}${
  // Curtains that hang from the sky and wander: green below, and a little violet above.
  lights === undefined
    ? ""
    : `float sky=smoothstep(${f(lights - 0.03)},${f(lights + 0.1)},v.y)*smoothstep(.03,.12,c.b-c.r);vec3 glow=vec3(0.);for(int i=0;i<3;i++){float k=float(i);float line=${f(lights + 0.09)}+k*.055+(soft(vec2(v.x*3.2+k*7.,time*.05+k))-.5)*.16;float up=v.y-line;float ray=.35+.65*soft(vec2(v.x*46.+k*31.+sin(up*9.+time*.2)*.8,time*.35));float on=smoothstep(.2,.75,soft(vec2(v.x*2.3-time*.06+k*5.,time*.04)));glow+=mix(vec3(.25,.95,.62),vec3(.50,.36,.85),smoothstep(0.,.16,up))*smoothstep(-.012,.012,up)*exp(-max(up,0.)*13.)*ray*on;}c.rgb+=(1.-c.rgb)*glow*sky*.62;`
}
${soft ? "if(c.a<.01)discard;gl_FragColor=c;" : "if(c.a<.35)discard;gl_FragColor=vec4(c.rgb,1.);"}}`;

/** The pictures of a landscape in a picture of this shape: the other way round needs others. */
export const picturesOf = (entry: Entry, up: boolean): string[] => [
  ...new Set([
    ...entry.boards[up ? "up" : "wide"].map((b) => b.picture),
    entry.ground.picture,
    ...(entry.shadow ? [entry.shadow.picture] : []),
    ...(entry.wall ? [entry.wall.picture] : []),
    ...(entry.plants ? [entry.plants.picture] : []),
    ...Object.values(entry.told ?? {}),
  ]),
];

/** What the place around the globe becomes: paintings at several depths, a ground, and what moves between them. */
export class Landscape {
  readonly scene = new T.Scene();
  /** What stands here also in the street, such as the globe. */
  readonly guests = new T.Group();
  readonly #entry: Entry;
  readonly #up: boolean;
  readonly #time = { value: 0 };
  readonly #boards: { board: Board; mesh: T.Mesh; home: T.Vector3; unit: number }[] = [];
  readonly #falling: Falling | null = null;
  readonly #across = new T.Vector3();
  /** How far the globe went aside, in metres: its foot and its shadow go along. */
  readonly #aside = { value: 0 };
  #foot: T.Mesh | null = null;
  readonly #kites: Flying[] = [];
  readonly #eye: Eye;

  /** `stand` is the foot of the globe, in the painting `wears`. */
  constructor(
    entry: Entry,
    tex: (url: string) => T.Texture,
    up: boolean,
    eye: Eye,
    stand: T.Mesh | undefined,
    wears: T.Texture | undefined,
  ) {
    this.#entry = entry;
    this.#up = up;
    this.#eye = eye;
    this.scene.add(this.guests);
    for (const b of entry.boards[up ? "up" : "wide"]) {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.ShaderMaterial({
          // What goes to and fro turns its back too.
          side: b.goes ? T.DoubleSide : T.FrontSide,
          transparent: !!b.soft,
          depthWrite: !b.soft,
          uniforms: { t: { value: tex(b.picture) }, time: this.#time },
          vertexShader: flat,
          fragmentShader: board(b),
        }),
      );
      this.#boards.push({ board: b, mesh, home: new T.Vector3(), unit: 1 });
      this.scene.add(mesh);
    }
    this.scene.add(this.#ground(tex));
    if (entry.wall) this.scene.add(this.#wall(entry.wall, tex(entry.wall.picture)));
    if (entry.wall && entry.plants)
      this.scene.add(
        this.#wall({ ...entry.plants, behind: entry.wall.behind - 0.12 }, tex(entry.plants.picture), true),
      );
    if (stand && wears) {
      this.#foot = foot(stand, wears);
      this.scene.add(this.#foot);
    }
    for (const k of entry.kites?.[up ? "up" : "wide"] ?? []) {
      const kite = new Flying(k, this.#kites.length);
      this.#kites.push(kite);
      this.scene.add(kite.group);
    }
    if (entry.falling) {
      this.#falling = new Falling(entry.falling, eye);
      this.scene.add(this.#falling.mesh);
    }
    this.lay();
  }
  #behind(m: T.Object3D, by: number) {
    const { side } = this.#eye;
    m.position.set(MIDDLE.x - Math.sin(side) * by, m.position.y, MIDDLE.z - Math.cos(side) * by);
  }
  #ground(tex: (url: string) => T.Texture) {
    const { ground, shadow, wall } = this.#entry;
    const far = wall?.behind ?? FAR;
    const [w, d] = ground.tile;
    const t = tex(ground.picture);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.needsUpdate = true;
    const [x, y] = shadow?.[this.#up ? "up" : "wide"] ?? [0, 0];
    const m = new T.Mesh(
      new T.PlaneGeometry(WIDE, far + NEAR).translate(0, (far - NEAR) / 2, 0),
      new T.ShaderMaterial({
        uniforms: {
          t: { value: t },
          leaf: { value: shadow ? tex(shadow.picture) : null },
          aside: this.#aside,
        },
        vertexShader:
          "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        // The globe itself throws a shadow on it too.
        fragmentShader: `precision highp float;varying vec2 q;uniform sampler2D t,leaf;uniform float aside;void main(){vec3 c=mix(texture2D(t,vec2(q.x/${w.toFixed(3)},(q.y+8.8)/${d.toFixed(3)})).rgb,vec3(.80,.72,.60),.30);
 vec2 a=(q-vec2(.9+aside,-.35))/vec2(3.6,2.3);float s=smoothstep(1.,.55,length(a))*.9;${shadow ? `s=max(s,texture2D(leaf,(q-vec2(${x.toFixed(2)},${y.toFixed(2)}))/9.+.5).a*.62);` : ""}
 c*=mix(vec3(1.),vec3(.52,.50,.68),s)*mix(1.,.93,smoothstep(3.,15.,abs(q.x)));gl_FragColor=vec4(c*vec3(1.03,.99,.93),1.);}`,
      }),
    );
    m.rotation.set(-Math.PI / 2, this.#eye.side, 0, "YXZ");
    m.position.y = 0.01;
    this.#behind(m, 0);
    return m;
  }
  #wall({ behind, high, tile }: NonNullable<Entry["wall"]>, t: T.Texture, soft = false) {
    t.wrapS = T.RepeatWrapping;
    t.needsUpdate = true;
    const m = new T.Mesh(
      new T.PlaneGeometry(WIDE, high),
      new T.ShaderMaterial({
        transparent: soft,
        depthWrite: !soft,
        uniforms: { t: { value: t } },
        vertexShader: flat,
        fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t;void main(){vec4 c=texture2D(t,vec2(v.x*${(WIDE / tile).toFixed(3)},v.y));${soft ? "if(c.a<.01)discard;gl_FragColor=c;" : "if(c.a<.4)discard;gl_FragColor=vec4(c.rgb,1.);"}}`,
      }),
    );
    m.rotation.y = this.#eye.side;
    m.position.y = high / 2;
    this.#behind(m, behind);
    return m;
  }
  #point: (x: number, y: number, behind: number) => readonly [T.Vector3, number] = () => [new T.Vector3(), 1];
  /** Where a point of the picture is that lies so far behind the globe, and how long a step in the picture is there, in metres. */
  point(x: number, y: number, behind: number) {
    return this.#point(x, y, behind);
  }
  /** The globe is so far to the right of its place, in metres. */
  slide(by: number) {
    this.#aside.value = by;
    this.#foot?.position.copy(this.#across).multiplyScalar(by);
  }
  /** Puts everything where it is seen at its place in the picture. After the picture has got another size it runs again. */
  lay() {
    const { camera } = this.#eye;
    const which = this.#up ? "up" : "wide";
    const high = HIGH[which];
    const half = (camera.aspect * high) / 2;
    const forward = camera.getWorldDirection(new T.Vector3());
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const unit = (2 * Math.tan((camera.fov * T.MathUtils.DEG2RAD) / 2)) / high;
    const globe = camera.position.distanceTo(MIDDLE);
    /** Where a point of the picture is at this depth, and how long there a step in the picture is. */
    const at = (x: number, y: number, behind: number) => {
      const d = globe + behind;
      const p = camera.position
        .clone()
        .addScaledVector(forward, d)
        .addScaledVector(right, x * d * unit)
        .addScaledVector(up, (high / 2 - y) * d * unit);
      return [p, d * unit] as const;
    };
    this.#across.copy(right);
    // What belongs to a side stays there when the picture is wider.
    this.#point = (x, y, behind) => at(x + Math.sign(x) * Math.max(0, half - HALF[which]), y, behind);
    for (const shown of this.#boards) {
      const { board: b, mesh } = shown;
      let [x, y] = b.at;
      let [w, h] = b.size;
      if (b.fills) {
        // Larger around the line of the water, until it reaches both sides and a little more for the swaying.
        const k = Math.max(1, (half * 1.12) / Math.min(-x, x + w));
        const line = y + h * (1 - (b.water?.[1] ?? 0.5));
        [x, y, w, h] = [x * k, line - (line - y) * k, w * k, h * k];
      } else x += Math.sign(x + w / 2) * Math.max(0, half - HALF[which]);
      const [p, k] = at(x + w / 2, y + h / 2, b.behind);
      shown.home.copy(p);
      shown.unit = k;
      mesh.position.copy(p);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.set(w * k, h * k, 1);
    }
    for (const kite of this.#kites) {
      const [x, y] = kite.o.at;
      const [p, k] = at(x + Math.sign(x) * Math.max(0, half - HALF[which]) * 0.7, y, kite.o.behind);
      kite.home(p, k, right, camera.quaternion);
    }
  }
  step(time: number) {
    this.#time.value = time;
    for (const k of this.#kites) k.step(time);
    this.#falling?.step(time);
    for (const { board: b, mesh, home, unit } of this.#boards) {
      if (!b.goes) continue;
      const { far, high, seconds, looks } = b.goes;
      const a = (time / seconds) * TURN;
      mesh.position.copy(home).addScaledVector(this.#across, Math.sin(a) * far * unit);
      mesh.position.y += Math.sin(a * 2.3) * high * unit;
      // At each end it turns round, in a short while.
      const to = Math.max(-1, Math.min(1, Math.cos(a) * 7)) * (looks === "right" ? 1 : -1);
      mesh.scale.x = b.size[0] * unit * (Math.abs(to) < 0.06 ? 0.06 : to);
    }
  }
  dispose() {
    this.guests.removeFromParent();
    this.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o instanceof T.InstancedMesh) o.dispose();
      // The foot of the globe belongs to the street.
      if (!o.userData.lent) o.geometry.dispose();
      o.material.dispose();
    });
  }
}

/** The foot of the globe in the light of the landscape: its painting is the same, and the lamps of the street aren't here. */
function foot(stand: T.Mesh, wears: T.Texture) {
  const m = new T.Mesh(
    stand.geometry,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { t: { value: wears }, sun: { value: SUN } },
      vertexShader:
        "varying vec2 v;varying vec3 p;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:
        "precision highp float;varying vec2 v;varying vec3 p;uniform sampler2D t;uniform vec3 sun;void main(){vec4 c=texture2D(t,v);if(c.a<.3)discard;vec3 n=normalize(cross(dFdx(p),dFdy(p)));gl_FragColor=vec4(c.rgb*mix(vec3(.62,.60,.78),vec3(1.06,1.02,.95),smoothstep(-.1,.3,dot(n,sun))),1.);}",
    }),
  );
  m.userData.lent = true;
  return m;
}

/** What the wind brings: small leaves that sink, sway and turn, and begin again above. */
class Falling {
  readonly mesh: T.InstancedMesh;
  readonly #o: NonNullable<Entry["falling"]>;
  readonly #eye: Eye;
  readonly #dummy = new T.Object3D();

  constructor(o: NonNullable<Entry["falling"]>, eye: Eye) {
    this.#o = o;
    this.#eye = eye;
    // Pointed at both ends, like a petal.
    const leaf = new T.CircleGeometry(0.5, 6).scale(1, 0.62, 1);
    this.mesh = new T.InstancedMesh(leaf, new T.MeshBasicMaterial({ side: T.DoubleSide }), o.many);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < o.many; i++)
      this.mesh.setColorAt(i, new T.Color(o.colours[i % o.colours.length] ?? "#ffffff"));
    this.step(0);
  }
  step(time: number) {
    const { many, size } = this.#o;
    const { right, side } = this.#eye;
    const d = this.#dummy;
    const part = (v: number) => v - Math.floor(v);
    for (let i = 0; i < many; i++) {
      const [a, b, c] = [part(i * 0.618), part(i * 0.7549), part(i * 0.5698)];
      const t = part(b + time * (0.035 + c * 0.03));
      const x = (part(a + time * 0.012) - 0.5) * 22 + Math.sin(time * 0.9 + i) * 0.4;
      // Some before the globe, most behind it.
      const back = -2.5 + c * 12;
      d.position.set(
        MIDDLE.x + right.x * x - Math.sin(side) * back,
        9.5 * (1 - t),
        MIDDLE.z + right.z * x - Math.cos(side) * back,
      );
      d.rotation.set(time * (0.9 + a) + i, time * (0.6 + b) + i * 2, i);
      d.scale.setScalar(size * (0.7 + a * 0.6) * Math.min(1, t * 12, (1 - t) * 12));
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const TAIL = 20;
/** A kite in the wind, with a tail. */
class Flying {
  readonly group = new T.Group();
  readonly o: Kite;
  readonly #i: number;
  readonly #tail = new T.BufferGeometry();
  readonly #home = new T.Vector3();
  readonly #right = new T.Vector3();
  readonly #way = new T.Quaternion();
  #unit = 1;

  constructor(o: Kite, i: number) {
    this.o = o;
    this.#i = i;
    const [c1, c2] = o.colours;
    const three = (points: [number, number][], colour: string, z = 0) => {
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          points.flatMap(([a, b]) => [a, b, z]),
          3,
        ),
      );
      return new T.Mesh(g, new T.MeshBasicMaterial({ color: colour, side: T.DoubleSide }));
    };
    const line = "#3a2a34";
    this.group.add(
      three(
        [
          [-1.13, 0.1],
          [1.13, 0.1],
          [0, 1.5],
        ],
        line,
      ),
      three(
        [
          [-1.13, 0.18],
          [1.13, 0.18],
          [0, -1.65],
        ],
        line,
      ),
      ...([1.35, -1.5] as const).flatMap((y, k) =>
        ([-1, 1] as const).map((x) =>
          three(
            [
              [x, 0.15],
              [0, 0.15],
              [0, y],
            ],
            x < 0 === (k === 0) ? c1 : c2,
            0.02,
          ),
        ),
      ),
    );
    this.#tail.setAttribute("position", new T.BufferAttribute(new Float32Array(TAIL * 18), 3));
    const tail = new T.Mesh(this.#tail, new T.MeshBasicMaterial({ color: c1, side: T.DoubleSide }));
    tail.frustumCulled = false;
    this.group.add(tail);
  }
  home(at: T.Vector3, unit: number, right: T.Vector3, way: T.Quaternion) {
    this.#home.copy(at);
    this.#unit = unit;
    this.#right.copy(right);
    this.#way.copy(way);
    this.group.scale.setScalar(unit * this.o.size);
  }
  step(time: number) {
    const a = time * 0.9 + this.#i * 2.1;
    const g = this.group;
    g.position.copy(this.#home).addScaledVector(this.#right, Math.sin(a) * 9 * this.#unit);
    g.position.y += Math.sin(a * 1.7) * 5 * this.#unit;
    g.quaternion
      .copy(this.#way)
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.sin(a * 1.3) * 0.28 + 0.2));
    const at = this.#tail.getAttribute("position") as T.BufferAttribute;
    const point = (i: number) =>
      [Math.sin(i * 0.75 - time * 5 + this.#i) * (0.12 + i * 0.03), -1.5 - i * 0.24] as const;
    let j = 0;
    for (let i = 0; i < TAIL; i++) {
      const [[a0, b0], [a1, b1]] = [point(i), point(i + 1)];
      for (const [x, y] of [
        [a0 - 0.09, b0],
        [a0 + 0.09, b0],
        [a1 + 0.09, b1],
        [a0 - 0.09, b0],
        [a1 + 0.09, b1],
        [a1 - 0.09, b1],
      ] as const)
        at.setXYZ(j++, x, y, 0);
    }
    at.needsUpdate = true;
  }
}
