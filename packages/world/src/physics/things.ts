import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Part } from "../town/data";
import { shaded, shades } from "./ground";
import { type Hour, type Orchard, paint } from "./light";

const up = new T.Vector3(0, 1, 0);
const shape = (p: Part) => {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(p.xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(p.uv, 2));
  g.setIndex(new T.BufferAttribute(p.index, 1));
  g.computeVertexNormals();
  return g;
};
/** For what is drawn many times in one go. */
const MANY =
  "varying vec2 vU;varying vec3 vP,vN;varying float one_;void main(){vU=uv;one_=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,78.2,37.7)))*43758.5);vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));gl_Position=projectionMatrix*viewMatrix*w;}";

/** So many metres away a stone is a few points of the screen. */
const FAR = 9;
/** The dry walls along the path and the arch at the end of it, stone by stone. */
function stones(parts: readonly Part[], orchard: Orchard, tex: Record<string, T.Texture>, now: Hour) {
  const m = paint(
    now,
    `vec3 w=abs(n);w/=w.x+w.y+w.z;vec3 q=vP*3.1+one_*17.;float a=vn(q.yz)*w.x+vn(q.xz)*w.y+vn(q.xy)*w.z,b=vn(q.yz*3.7)*w.x+vn(q.xz*3.7)*w.y+vn(q.xy*3.7)*w.z;
 c=mix(mix(vec3(.42,.39,.37),vec3(.60,.50,.40),step(.62,one_)),vec3(.86,.80,.70),clamp(a*.75+b*.45-.12,0.,1.))*(.84+.3*one_);
 // moss where it is damp, and its own shade in the joints
 c=mix(c,vec3(.40,.47,.22),.55*smoothstep(.56,.78,a*.6+.4*one_)*smoothstep(.1,.9,n.y+.25));
 c*=mix(1.,.55,smoothstep(.80,1.,max(abs(vU.x),abs(vU.y))));
 ink_=smoothstep(.86,.95,max(abs(vU.x),abs(vU.y)));
 // what stands beside the way and turns its back to the sun is lit by the bright path
 float path=max(0.,-sign(vP.x)*n.x)*(1.-smoothstep(4.,9.,abs(vP.x)))*(1.-night);c*=1.+.75*path*vec3(1.1,1.,.84);n=normalize(n+sun*.55*path);
 // the ground knows how much light comes to this place
 vec3 s=shades(vP.xz+n.xz*.45);open=vec2(mix(s.r,1.,.35*smoothstep(.2,1.,n.y)),.55+.45*n.y);`,
    {
      uniforms: shaded(tex),
      head: `varying float one_;float ink_;${shades(orchard)}`,
      vertex: MANY,
      after: "c=mix(c,vec3(.055,.040,.085),ink_*.75);",
    },
  );
  const shapes = [0, 1, 2].map((k) => shape(parts.find((p) => p.name === `stone-${k}`) as Part));
  const many = (g: T.BufferGeometry, mine: readonly (readonly number[])[]) => {
    const mesh = new T.InstancedMesh(g, m, mine.length);
    mine.forEach(([x = 0, y = 0, z = 0, a = 1, b = 1, c = 1, turn = 0, , lean = 0], i) => {
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, turn, lean));
      mesh.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(a, b, c)));
    });
    mesh.computeBoundingSphere();
    return mesh;
  };
  // From afar a stone is a plain block, and all of them are drawn in one go.
  const block = shape(parts.find((p) => p.name === "stone-0") as Part);
  block.computeBoundingBox();
  const { min, max } = block.boundingBox as T.Box3;
  const plain = new T.BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z);
  plain.translate((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
  const uv = plain.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1);
  const bands = [
    [12, -5.5],
    [-5.5, -14],
    [-14, -99],
  ] as const;
  const all = bands.map(([from, to]) => {
    const here = orchard.stones.filter(([, , z = 0]) => (z <= from || from > 0) && z > to);
    // Whoever looks at one side of the way doesn't draw the other, nor what is behind.
    const near = shapes.flatMap(
      (g, k) =>
      [-1, 1].map((side) => many(g, here.filter((s) => s[7] === k && (s[0] ?? 0) < 0 === side < 0))), // biome-ignore format: in a line
    );
    return { from, near: near.filter((mesh) => mesh.count), far: many(plain, here) };
  });
  return {
    meshes: all.flatMap(({ near, far }) => [...near, far]),
    /** Where one looks from, along the way. */
    seen: (z: number) => {
      for (const { from, near, far } of all) {
        far.visible = z - from > FAR;
        for (const mesh of near) mesh.visible = !far.visible;
      }
    },
  };
}

/** The lamps of the city stand here as well. Their light comes with the night. */
function lamps(parts: readonly Part[], orchard: Orchard, tex: Record<string, T.Texture>, now: Hour) {
  const part = parts.find((p) => p.name === "lamp") as Part;
  const m = paint(
    now,
    "c=texture2D(map,vU).rgb*1.25;float glass=smoothstep(.10,.30,c.r-c.b)*smoothstep(.55,.9,c.r);open=vec2(.85,.8);",
    { uniforms: { map: { value: tex.things } }, head: "uniform sampler2D map;varying float one_;", vertex: MANY, side: T.DoubleSide, after: "c+=glass*max(night,dusk*.7)*vec3(.9,.55,.2);" }, // biome-ignore format: in a line
  );
  const mesh = new T.InstancedMesh(shape(part), m, orchard.lamps.length);
  orchard.lamps.forEach(([x, y, z], i) => {
    mesh.setMatrixAt(i, new T.Matrix4().makeRotationY(part.spots[i]?.[3] ?? 0).setPosition(x, y - 0.02, z));
  });
  mesh.frustumCulled = false;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(orchard.lamps.flatMap(([x, y, z]) => [x, y + 2.45, z]), 3)); // biome-ignore format: in a line
  const halo = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { ...now, high: { value: 1 } },
      vertexShader:
        "uniform float high;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(high*2.6/max(.1,-p.z),high*.7);p.z+=.3;gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "uniform float night,dusk;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.72,.43,.17)*(pow(max(0.,1.-r),2.6)+.8*smoothstep(.16,.04,r))*max(night,dusk*.6),1.);}",
    }),
  );
  halo.frustumCulled = false;
  halo.renderOrder = 5;
  return { mesh, halo };
}
export const built = (
  parts: readonly Part[],
  orchard: Orchard,
  tex: Record<string, T.Texture>,
  now: Hour,
) => ({
  stones: stones(parts, orchard, tex, now),
  lamps: lamps(parts, orchard, tex, now),
});

/** The body of an apple, one unit from its middle to its side: a hollow above and below, a stem and a leaf. */
function appleShape(around: number, points: number, stem: boolean) {
  const line = Array.from({ length: points }, (_, i) => {
    const t = (i / (points - 1) - 0.5) * Math.PI;
    const high = Math.sin(t) * 0.92 - 0.3 * Math.max(0, (i / (points - 1) - 0.86) / 0.14) ** 1.6;
    const wide = Math.cos(t) * (1 + 0.1 * Math.sin(t)) + (i === 0 || i === points - 1 ? 0.001 : 0);
    return new T.Vector2(wide, high + (i === 0 ? 0.1 : 0));
  });
  const body = new T.LatheGeometry(line, around);
  const on = (g: T.BufferGeometry, v: number) => {
    const uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), v);
    return g;
  };
  if (!stem) return body;
  const wood = on(
    new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0.5, 0], [0.04, 0.95, 0], [0.16, 1.32, 0]].map((p) => new T.Vector3(...p))), 5, 0.06, 5), // biome-ignore format: in a line
    2,
  );
  const leaf = new T.BufferGeometry();
  leaf.setAttribute("position", new T.Float32BufferAttribute([0.1, 1.05, 0, 0.45, 1.24, 0.24, 1, 1.16, 0.05, 0.5, 1.08, -0.2], 3)); // biome-ignore format: in a line
  leaf.setAttribute("uv", new T.Float32BufferAttribute([0, 3, 0, 3, 0, 3, 0, 3], 2));
  leaf.setIndex([0, 1, 2, 0, 2, 3]);
  leaf.computeVertexNormals();
  return mergeGeometries([body, wood, leaf].map((g) => (g.index ? g.toNonIndexed() : g)));
}
/** What is round is lit from before as well, by the bright way. `o_`: which way it looks itself. */
const LIT = "vec3 o_=n;n=normalize(n+sun*.9);open=vec2(.85,.9);";
/** What an apple and a ball of iron are painted with. `own`: light of its own, so that one sees it at night. */
const APPLE = `if(vU.y<1.5){float a=vn(vec2(vU.x*26.,vU.y*3.+one_*9.)),b=vn(vec2(vU.x*7.+one_*5.,vU.y*4.));
 c=mix(vec3(.66,.06,.06),vec3(.93,.20,.10),b);c=mix(c,vec3(.98,.66,.22),.5*smoothstep(.62,.9,b)*smoothstep(.45,.95,vU.y)+.10*a);c=mix(c,vec3(.72,.66,.22),smoothstep(.90,.985,vU.y)*.8);}
 else c=vU.y<2.5?vec3(.34,.23,.14):vec3(.36,.58,.20);
 ${LIT}`;
const SHINE = `vec3 e=normalize(cameraPosition-vP),l_=normalize(e*.8+vec3(0.,.75,0.)+cross(e,vec3(0.,1.,0.))*.45);float d_=dot(o_,l_),f_=abs(dot(o_,e));
 // a hard spot of light, a low side in the shade, and ink around it
 if(vU.y<1.5){c*=mix(vec3(.58,.50,.72),vec3(1.06),smoothstep(-.02,.05,d_-.12));c=mix(c,vec3(1.,.94,.88)*(1.-.55*night),.82*smoothstep(.965,.975,d_));}
 c=mix(c,vec3(.055,.040,.085),.92*smoothstep(.34,.25,f_));`;
const IRON = `vec3 r=reflect(normalize(vP-cameraPosition),n);float b=vn(vP.xz*23.+vP.y*17.);
 // the sky, the line of the mountains and the lawn are seen in it, darkly
 c=mix(vec3(.17,.20,.15),mix(vec3(.30,.33,.42),vec3(.46,.54,.72),smoothstep(.0,.7,r.y)),smoothstep(-.06,.05,r.y))*(.80+.22*b);${LIT}`;

export interface Body {
  at: T.Vector3;
  /** From its middle to its side, in metres. */
  size: number;
  /** How it lies, and how much of it is seen: the ones it leaves behind are clearer. */
  lean?: number;
  turn?: number;
  show?: number;
}
/** As many apples or balls of iron as there are now, in one go. */
export class Bodies {
  readonly mesh: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #most: number;
  /** `fine`: seen from close by. The others make way when the eye goes past them, as the leaves do. */
  constructor(kind: "apple" | "iron", most: number, now: Hour, fine = true) {
    const g =
      kind === "apple" ? appleShape(fine ? 12 : 6, fine ? 9 : 4, fine) : new T.SphereGeometry(1, 16, 10);
    const m = paint(now, kind === "apple" ? APPLE : IRON, {
      head: "varying float one_,show_;",
      vertex: MANY.replace("varying float one_;", "varying float one_,show_;attribute float shown;").replace("vU=uv;", fine ? "vU=uv;show_=shown;" : "vU=uv;show_=smoothstep(1.9,3.3,distance(cameraPosition,instanceMatrix[3].xyz));"), // biome-ignore format: in a line
      after: fine
        ? `if(vU.y<1.5&&!gl_FrontFacing)discard;${SHINE}solid=show_;`
        : `${SHINE}if(show_<.5)discard;`,
      side: kind === "apple" ? T.DoubleSide : T.FrontSide,
    });
    // Those that stay behind in the air are seen through.
    m.transparent = fine;
    this.#most = most;
    this.mesh = new T.InstancedMesh(g, m, most);
    g.setAttribute("shown", new T.InstancedBufferAttribute(new Float32Array(most).fill(1), 1));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  set(all: readonly Body[]) {
    const n = Math.min(this.#most, all.length);
    const shown = this.mesh.geometry.getAttribute("shown") as T.InstancedBufferAttribute;
    for (let i = 0; i < n; i++) {
      const { at, size, lean = 0, turn = 0, show = 1 } = all[i] as Body;
      q.setFromEuler(e.set(0, turn, lean));
      this.mesh.setMatrixAt(i, m4.compose(at, q, s.setScalar(size)));
      shown.setX(i, show);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    shown.needsUpdate = true;
  }
}
const q = new T.Quaternion();
const e = new T.Euler();
const s = new T.Vector3();
const m4 = new T.Matrix4();

/** A thin line between two points: a string, or a line of light. */
export class Line {
  readonly mesh: T.Mesh<T.CylinderGeometry, T.ShaderMaterial>;
  constructor(colour: string, wide: number, glows = false) {
    this.mesh = new T.Mesh(
      new T.CylinderGeometry(wide, wide, 1, 6, 1, true),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: !glows,
        uniforms: {
          colour: { value: new T.Color().setStyle(colour, T.LinearSRGBColorSpace) },
          show: { value: 1 },
        },
        vertexShader: "void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform vec3 colour;uniform float show;void main(){gl_FragColor=vec4(colour,show);}",
      }),
    );
    this.mesh.visible = false;
  }
  put(a: T.Vector3, b: T.Vector3, show = 1) {
    const { mesh } = this;
    mesh.visible = show > 0.01;
    mesh.position.copy(a).lerp(b, 0.5);
    s.copy(b).sub(a);
    mesh.scale.set(1, Math.max(1e-3, s.length()), 1);
    mesh.quaternion.setFromUnitVectors(up, s.normalize());
    (mesh.material.uniforms.show as T.IUniform<number>).value = show;
  }
  hide() {
    this.mesh.visible = false;
  }
}
/** As many of these lines as there are now, in one go. They all stand upright. */
export class Dashes {
  readonly mesh: T.InstancedMesh<T.CylinderGeometry, T.ShaderMaterial>;
  #n = 0;
  constructor(colour: string, wide: number, most: number) {
    const { geometry, material } = new Line(colour, wide, true).mesh;
    material.vertexShader =
      "void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}";
    this.mesh = new T.InstancedMesh(geometry, material, most);
    this.mesh.frustumCulled = false;
  }
  hide() {
    this.#n = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
  /** One more of them, `long` metres high around this point. */
  put(at: T.Vector3, long: number, show: number) {
    const { mesh } = this;
    mesh.setMatrixAt(this.#n++, m4.makeScale(1, long, 1).setPosition(at));
    mesh.count = this.#n;
    mesh.visible = show > 0.01;
    mesh.instanceMatrix.needsUpdate = true;
    (mesh.material.uniforms.show as T.IUniform<number>).value = show;
  }
}
