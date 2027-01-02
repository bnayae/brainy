import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Under } from "../sea/boat";
import type { PlaceScene } from "../town/scene";

/** What every way through is painted with: the same two tones, soft brush and ink as the houses beside it. */

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** From 0 to 1 between a and b, soft at both ends. */
export const soft = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Always the same number for the same i and k, from 0 to 1. */
export const chance = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 * k + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const colour = (c: string) => new T.Color().setStyle(c, T.LinearSRGBColorSpace);
export const at = <O extends T.Object3D>(o: O, x = 0, y = 0, z = 0): O => {
  o.position.set(x, y, z);
  return o;
};
const NOISE = `float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}`;
const FBM = "float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}";

type Uniforms = Record<string, T.IUniform>;
const typeOf = (v: unknown) =>
  typeof v === "number"
    ? "float"
    : v instanceof T.Vector2
      ? "vec2"
      : v instanceof T.Color || v instanceof T.Vector3
        ? "vec3"
        : v instanceof T.Matrix4
          ? "mat4"
          : v instanceof T.Vector4
            ? "vec4"
            : "sampler2D";
const declare = (all: Uniforms) =>
  Object.entries(all)
    .map(([k, { value }]) =>
      Array.isArray(value)
        ? `uniform ${typeOf(value[0])} ${k}[${value.length}];`
        : `uniform ${typeOf(value)} ${k};`,
    )
    .join("");

/**
 * How the parts of a Solid move, so that all of them are still drawn in one go. `code` changes `p` and `n`, the point and
 * the way it looks, by what each part was given in `Solid.add`. `head` declares that, and what the paint wants to know.
 */
export interface Moves {
  head: string;
  /** The same for the paint: what the vertex shader hands over. */
  tells?: string;
  code: string;
  uniforms: Uniforms;
}
/** How a part of a solid thing is painted. */
export interface Look {
  /** A painting that runs over it, and how many metres one picture of it is. */
  map?: T.Texture;
  size?: [number, number];
  tint?: string;
  metal?: number;
  shine?: number;
  /** Green on old bronze. */
  patina?: number;
  /** The painting lies on it once, as wide and as high as this. */
  once?: [number, number];
  /** The painting lies on it by its own points, and what is empty in it is cut out. */
  cut?: boolean;
  /** The boards run up and down. */
  turn?: boolean;
  /** Light of its own, and how much of it there is now. */
  glow?: string;
  glows?: T.IUniform<number>;
  /** More to paint. `c` is the colour before the light, `own` is added after it, and `vO` is where on the thing it is. */
  more?: string;
  uniforms?: Uniforms;
}

/** Paints, for one place: its lamps, its hour and its mist fall on the way through as on everything there. */
export class Kit {
  readonly time: T.IUniform<number> = { value: 0 };
  readonly #head: string;
  readonly #place: Uniforms;
  /** What the wet ground shows upside down, and how a point gets onto that picture. */
  readonly wet: Uniforms;
  readonly #flat: T.Object3D[];
  readonly #pictures: Record<string, T.Texture>;

  constructor(place: PlaceScene, pictures: Record<string, T.Texture>) {
    const m = place.painted(undefined);
    this.#head = m.fragmentShader
      .slice(0, m.fragmentShader.lastIndexOf("void main(){"))
      .replace("varying vec3 vP;", "varying vec3 vP,vO,vN,vM;");
    this.#place = m.uniforms;
    this.wet = place.wet;
    this.#flat = place.flat;
    this.#pictures = pictures;
    m.dispose();
  }
  picture(name: string): T.Texture {
    const t = this.#pictures[name];
    if (!t) throw new Error(`There is no picture ${name}`);
    return t;
  }

  /** What something with a painting and ink of its own needs, to stand in the light of this place. */
  get under(): Under {
    const head = this.#head.replace(/varying (vec3 vP,vO,vN,vM|vec2 vU|float vS);/g, "");
    return {
      head: `${head}vec3 lit(vec3 c,vec3 n,vec3 p,float wet,float soft){n=normalize(n);float b=(vn(p.xy*2.3+p.z*3.1)-.5)*.2,d=dot(n,normalize(vec3(.45,.75,.5)))+b,s=smoothstep(.12,.34,d);if(soft>.5)s=.55+.45*s;c*=mix(vec3(.46,.42,.62),vec3(.90,.86,.90),s);return lamps(grade(c,1.),p,n);}`,
      uniforms: this.#place,
    };
  }
  /** A solid thing, painted for this place. `moves`: its parts move against each other. */
  solid(moves?: Moves): Solid {
    return new Solid((pictures, kinds) => this.#paint(pictures, kinds, moves));
  }

  /** One paint for all the parts of a solid thing: every point says how it is painted there. And its ink. */
  #paint(pictures: readonly T.Texture[], kinds: readonly Look[], moves?: Moves): T.ShaderMaterial {
    const own: Uniforms = Object.assign({}, ...kinds.map((k) => k.uniforms ?? {}));
    pictures.forEach((value, i) => {
      own[`skin${i}`] = { value };
    });
    const extra = kinds.map(({ glow, glows, more }, i) => {
      if (glows) own[`glows${i}`] = glows;
      const light = glow
        ? `own+=vec3(${colour(glow)
            .toArray()
            .map((v) => v.toFixed(4))})${glows ? `*glows${i}` : ""};`
        : "";
      return `if(kind==${i + 1}){${light}${more ?? ""}}`;
    });
    const pick = pictures.map((_, i) =>
      i + 1 < pictures.length
        ? `if(i<${i}.5)return textureGrad(skin${i},u,a,b);`
        : `return textureGrad(skin${i},u,a,b);`,
    );
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...this.#place, ...own, ...moves?.uniforms },
      vertexShader: `attribute vec3 was,face;attribute vec4 tone,sort,look;varying vec3 vP,vO,vN,vM;varying vec2 vU;varying float vS;varying vec4 vTone,vSort,vLook;${moves ? `${declare(moves.uniforms)}${moves.head}${moves.tells ?? ""}` : ""}
void main(){vec3 p=position,n=normal;${moves?.code ?? ""}vO=was;vM=face;vN=mat3(modelMatrix)*n;vU=uv;vS=1.;vTone=tone;vSort=sort;vLook=look;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;w=viewMatrix*w;w.xyz+=mat3(viewMatrix)*vN*sort.w*clamp(-w.z/4.5,.5,3.);gl_Position=projectionMatrix*w;}`,
      fragmentShader: `${this.#head}varying vec4 vTone,vSort,vLook;${declare(own)}${moves?.tells ?? ""}
${pictures.length ? `vec4 pic(float i,vec2 u,vec2 a,vec2 b){${pick.join("")}}${WEAR}` : ""}
void main(){${pictures.length ? "vec3 pa=dFdx(vO),pb=dFdy(vO);vec2 ua=dFdx(vU),ub=dFdy(vU);" : ""}if(vP.y<low)discard;int kind=int(floor(vTone.w+.5));
 if(kind<0){if(gl_FrontFacing)discard;gl_FragColor=vec4(${INK},1.);return;}
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 V=normalize(cameraPosition-vP),own=vec3(0.),tint=vTone.rgb,c=tint;float metal=vSort.x,shine=vSort.y,patina=vSort.z;
 ${pictures.length ? "if(vLook.x>-.5)c*=wear(vO,normalize(vM),pa,pb,ua,ub);" : ""}
 float brush=vn(vO.xy*2.3+vO.z*3.1)*.6+vn(vO.zy*7.+vO.x*5.)*.4;c*=.88+.24*brush;
 vec3 K=normalize(vec3(-.55,.62,-.56));float d=dot(n,K)+(brush-.5)*.34,lit=smoothstep(-.02,.10,d);
 c*=mix(vec3(.50,.46,.66),vec3(1.),lit)*(1.+.16*smoothstep(.52,.62,d));vec3 R=reflect(-V,n);
 if(metal>0.){float band=smoothstep(.55,.95,R.y*.5+.5+(brush-.5)*.3),under=smoothstep(.15,-.25,R.y),hot=smoothstep(.86,.93,dot(R,K)+(brush-.5)*.06);
  c=mix(c,c*(.55+.9*band+.5*under),metal)+tint*hot*.9*metal+vec3(1.,.8,.55)*pow(1.-max(0.,dot(n,V)),3.)*.35*metal;}
 if(shine>0.)c+=vec3(1.,.92,.82)*smoothstep(.93,.965,dot(R,K)+(brush-.5)*.04)*shine;
 if(patina>0.){float g=smoothstep(.45,.75,vn(vec2(vO.x*5.+vO.z*4.,vO.y*1.3))*.7+brush*.4-vO.y*.12);c=mix(c,vec3(.20,.42,.36)*(.7+.5*brush),g*patina);}
 ${extra.join("\n ")}
 c=lamps(grade(c,1.),vP,n);float hi=max(c.r,max(c.g,c.b));c*=mix(1.,(.72+.24*(1.-exp(-(hi-.72)*2.2)))/max(hi,1e-3),step(.72,hi));
 gl_FragColor=vec4(mist(c+own,vP),1.);}`,
    });
  }

  /** A surface that shows something of its own, such as glass, water or a way out. `body` is the whole main(). */
  pane(
    g: T.BufferGeometry,
    body: string,
    uniforms: Uniforms = {},
    o: Partial<T.ShaderMaterialParameters> = {},
  ) {
    const all = { time: this.time, low: this.#place.low as T.IUniform<number>, ...uniforms };
    return new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        ...o,
        uniforms: all,
        vertexShader:
          o.vertexShader ??
          "varying vec3 vP,vO,vN;varying vec2 vU;void main(){vO=position;vU=uv;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
        fragmentShader: `precision highp float;varying vec3 vP,vO,vN;varying vec2 vU;${declare(all)}${NOISE}${FBM}${body}`,
      }),
    );
  }

  /** For a pane that lies on the ground and shows the mirror of the place (`wet`). */
  lies(o: T.Object3D) {
    this.#flat.push(o);
    return o;
  }

  /** Light that falls from an opening on the wet stones in front of it. */
  spill(wide: number, far: number, c: string) {
    const u = { value: 0 };
    const mesh = this.pane(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
      `void main(){float side=1.-smoothstep(.45,1.,abs(vU.x*2.-1.)),down=pow(vU.y,1.7);vec2 b=vP.xz/vec2(.306,.168);b.x+=.5*mod(floor(b.y),2.);vec2 e=abs(fract(b)-.5);float joint=1.-smoothstep(.40,.5,max(e.x,e.y))*.6;gl_FragColor=vec4(c*side*down*power*joint*(.75+.5*hash(floor(b)))*(.85+.3*vn(vP.xz*2.+time*.2)),1.);}`,
      { power: u, c: { value: colour(c) } },
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    // It opens out as it falls.
    const p = mesh.geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++)
      p.setXYZ(i, p.getX(i) * 2 * wide * (1 + p.getZ(i) * 1.2), 0, p.getZ(i) * far);
    mesh.position.y = 0.016;
    mesh.renderOrder = 2;
    mesh.visible = false;
    return {
      mesh,
      /** How strong it is. */
      set power(k: number) {
        u.value = k;
        mesh.visible = k > 0;
      },
    };
  }

  /** Small lights that drift. `place` tells where each one is, and how much of it there is. */
  sparks(
    n: number,
    place: (i: number, t: number) => readonly [number, number, number, number],
    c: string,
    size = 0.05,
  ) {
    const g = new T.BufferGeometry();
    const xyz = new T.BufferAttribute(new Float32Array(n * 3), 3);
    const much = new T.BufferAttribute(new Float32Array(n), 1);
    g.setAttribute("position", xyz);
    g.setAttribute("much", much);
    const high = { value: 1000 };
    const mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { c: { value: colour(c) }, high, size: { value: size } },
        vertexShader:
          "attribute float much;varying float k;uniform float high,size;void main(){k=much;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=high*projectionMatrix[1][1]*size*(.5+.5*k)/max(.1,-q.z);gl_Position=projectionMatrix*q;}",
        fragmentShader:
          "varying float k;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float v=smoothstep(.35,.0,r)+.5*pow(max(0.,1.-r),2.);gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.3,.0,r)*.7)*v*k,1.);}",
      }),
    );
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 6;
    return {
      mesh,
      step(t: number, pixels: number, on = true) {
        mesh.visible = on;
        if (!on) return;
        high.value = pixels;
        for (let i = 0; i < n; i++) {
          const [x, y, z, k] = place(i, t);
          xyz.setXYZ(i, x, y, z);
          much.setX(i, Math.max(0, k));
        }
        xyz.needsUpdate = true;
        much.needsUpdate = true;
      },
    };
  }
}

/** The dark that lies where a thing meets the ground. */
export function contact(wide: number, deep: number) {
  const m = new T.Mesh(
    new T.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 u;void main(){vec2 q=max(abs(u)-.55,0.)/.45;gl_FragColor=vec4(.05,.03,.09,(1.-smoothstep(0.,1.,length(q)))*.62);}",
    }),
  );
  m.position.y = 0.012;
  m.renderOrder = 1;
  m.name = CONTACT;
  return m;
}

/** What all the ways of a place have in one: the dark where they touch the ground. */
export const CONTACT = "contact";
const INK = `vec3(${colour("#120e1c")
  .toArray()
  .map((v) => v.toFixed(4))})`;
/** How a painting lies on a part: over all its sides, over them with the boards upright, once, or by its own points. */
const [TURNED, ONCE, CUT] = [1, 2, 3];
const WEAR = `vec3 wear(vec3 p,vec3 n,vec3 a,vec3 b,vec2 ua,vec2 ub){float i=vLook.x,m=vLook.w;vec2 s=1./vLook.yz;
 if(m>2.5){vec4 t=pic(i,vU,ua,ub);if(t.a<.5)discard;return t.rgb;}if(m>1.5)return pic(i,p.xy*s+.5,a.xy*s,b.xy*s).rgb;
 vec3 k=pow(abs(n),vec3(6.));k/=k.x+k.y+k.z;vec3 c=pic(i,p.xz*s,a.xz*s,b.xz*s).rgb*k.y;
 if(m>.5)return c+pic(i,p.yz*s,a.yz*s,b.yz*s).rgb*k.x+pic(i,p.yx*s,a.yx*s,b.yx*s).rgb*k.z;
 return c+pic(i,p.zy*s,a.zy*s,b.zy*s).rgb*k.x+pic(i,p.xy*s,a.xy*s,b.xy*s).rgb*k.z;}`;

const STANDARD = ["position", "normal", "uv"];
type Own = Record<string, readonly number[]>;

/**
 * A solid thing out of many parts. All of it is drawn in one go, whatever it is painted with, and so is the ink around it:
 * the shape itself, a little bigger and seen from behind.
 */
export class Solid {
  readonly #parts: T.BufferGeometry[] = [];
  readonly #pictures: T.Texture[] = [];
  /** What is painted in a way of its own. */
  readonly #kinds: Look[] = [];
  readonly #m = new T.Matrix4();
  readonly #paint: (pictures: readonly T.Texture[], kinds: readonly Look[]) => T.ShaderMaterial;

  constructor(paint: (pictures: readonly T.Texture[], kinds: readonly Look[]) => T.ShaderMaterial) {
    this.#paint = paint;
  }

  /**
   * Puts a shape somewhere: x, height, z, and its turns around x, y and z. Without a look only its ink is there. `own` is
   * what its moves want to know of it, unless its points already say that themselves.
   */
  add(
    g: T.BufferGeometry,
    o: Look | null,
    [x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]: number[] = [],
    line = 0.012,
    own: Own = {},
  ): this {
    const { count } = g.getAttribute("position");
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    this.#m.makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
    const extra = Object.keys(g.attributes).filter((k) => !STANDARD.includes(k));
    if (line) {
      const bare = new T.BufferGeometry();
      for (const k of ["position", ...extra]) bare.setAttribute(k, g.getAttribute(k).clone());
      bare.setIndex(g.index);
      const one = mergeVertices(bare, 1e-4);
      one.computeVertexNormals();
      this.#put(one, { ...own, tone: [0, 0, 0, -1], sort: [0, 0, 0, line], look: [-1, 1, 1, 0] });
    }
    if (!o) return this;
    const mine = new T.BufferGeometry();
    mine.setIndex(g.index);
    for (const k of ["position", "normal", ...extra]) mine.setAttribute(k, g.getAttribute(k).clone());
    if (g.getAttribute("uv")) mine.setAttribute("uv", g.getAttribute("uv"));
    const [w, h] = o.once ?? o.size ?? [1, 1];
    this.#put(mine, {
      ...own,
      tone: [...colour(o.tint ?? "#ffffff").toArray(), this.#kind(o)],
      sort: [o.metal ?? 0, o.shine ?? 0, o.patina ?? 0, 0],
      look: [
        o.map ? place(this.#pictures, o.map) : -1,
        w,
        h,
        o.cut ? CUT : o.once ? ONCE : o.turn ? TURNED : 0,
      ],
    });
    return this;
  }
  #put(g: T.BufferGeometry, own: Own) {
    // Where on its own shape a point is: the painting and the brush go by that.
    g.setAttribute("was", g.getAttribute("position").clone());
    g.setAttribute("face", g.getAttribute("normal").clone());
    if (!g.getAttribute("uv")) given(g, { uv: [0, 0] });
    this.#parts.push(given(g.applyMatrix4(this.#m), own));
  }
  /** 0 for what is painted like everything else. */
  #kind(o: Look): number {
    if (!o.more && !o.glow) return 0;
    const same = this.#kinds.findIndex((k) => k.more === o.more && k.glow === o.glow && k.glows === o.glows);
    return 1 + (same < 0 ? this.#kinds.push(o) - 1 : same);
  }
  build(): T.Mesh {
    const it = new T.Mesh(mergeGeometries(this.#parts), this.#paint(this.#pictures, this.#kinds));
    // Its parts may be elsewhere than their points say. What is out of the picture as a whole isn't drawn anyway (index.ts).
    it.frustumCulled = false;
    return it;
  }
}
const place = <V>(all: V[], v: V) => (all.includes(v) ? all.indexOf(v) : all.push(v) - 1);

/** What a whole part is told: the same for all of its points. */
function given(g: T.BufferGeometry, own: Own) {
  const { count } = g.getAttribute("position");
  for (const [k, v] of Object.entries(own))
    g.setAttribute(
      k,
      new T.BufferAttribute(
        new Float32Array(count * v.length).map((_, i) => v[i % v.length] as number),
        v.length,
      ),
    );
  return g;
}

/** A box whose edges are a little round, as stone and wood are. */
export function block(w: number, h: number, d: number, r = 0.03) {
  const [a, b] = [w / 2 - r, h / 2 - r];
  const s = new T.Shape();
  s.moveTo(-a, -b - r);
  s.lineTo(a, -b - r);
  s.quadraticCurveTo(a + r, -b - r, a + r, -b);
  s.lineTo(a + r, b);
  s.quadraticCurveTo(a + r, b + r, a, b + r);
  s.lineTo(-a, b + r);
  s.quadraticCurveTo(-a - r, b + r, -a - r, b);
  s.lineTo(-a - r, -b);
  s.quadraticCurveTo(-a - r, -b - r, -a, -b - r);
  return new T.ExtrudeGeometry(s, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelSize: r * 0.9,
    bevelThickness: r,
    bevelSegments: 1,
    curveSegments: 2,
  }).translate(0, 0, -(d - 2 * r) / 2);
}
/** A balloon full of air, one piece, from its round end to its open mouth along x. The mouth is .56 from its middle. */
export function balloon() {
  const at = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI * 0.94;
    return new T.Vector2(Math.sin(a) * 0.36 * (1 - 0.12 * Math.cos(a)), -Math.cos(a) * 0.46);
  });
  at.push(new T.Vector2(0.06, 0.47), new T.Vector2(0.062, 0.53), new T.Vector2(0.095, 0.555));
  at.push(new T.Vector2(0.085, 0.575), new T.Vector2(0.05, 0.56));
  return new T.LatheGeometry(at, 26).rotateZ(-Math.PI / 2);
}
type Outline = readonly (readonly [number, number])[];
/** A board that is cut out along an outline, and may have a hole in it. */
export function framed(outline: Outline, hole: Outline | null, depth: number, bevel = 0) {
  const points = (o: Outline) => o.map(([a, b]) => new T.Vector2(a, b));
  const s = new T.Shape(points(outline));
  if (hole) s.holes.push(new T.Path(points(hole)));
  return new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  });
}
/** A shape turned around the y axis, from its outline: how far from the axis, and how high. */
export const turned = (outline: readonly (readonly [number, number])[], around: number) =>
  new T.LatheGeometry(
    outline.map(([a, b]) => new T.Vector2(a, b)),
    around,
  );
/** Lets go of everything in a group. */
export function letGo(o: T.Object3D) {
  o.traverse((x) => {
    if (!(x instanceof T.Mesh || x instanceof T.Points)) return;
    x.geometry.dispose();
    for (const m of [x.material].flat()) m.dispose();
  });
  o.removeFromParent();
}
