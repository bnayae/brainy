import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EVENING, NOISE, type Now } from "./ice";
import { HOLE, LANTERN, SLUSH } from "./place";
import { poleShape } from "./pole";

type At = readonly [x: number, y: number, z: number];
/** A rod from here to there. */
const rod = (from: At, to: At, thick: number): T.BufferGeometry => {
  const way = new T.LineCurve3(new T.Vector3(...from), new T.Vector3(...to));
  return new T.TubeGeometry(way, 1, thick, 10);
};
/** Turned on a lathe: how far from its middle, and how high. Between the points it is round. */
const turned = (
  line: readonly (readonly [r: number, y: number])[],
  at: At,
  round = true,
): T.BufferGeometry => {
  const points = line.map(([r, y]) => new T.Vector2(r, y));
  const all = round ? new T.SplineCurve(points).getPoints(line.length * 6) : points;
  return new T.LatheGeometry(all, 40).translate(...at);
};
/** A block whose edges are worn: a box whose points were drawn in a little at its corners. */
const worn = ([a, b, c]: At, soft: number): T.BufferGeometry => {
  const g = new T.BoxGeometry(a, b, c, 10, 8, 8);
  const p = g.getAttribute("position") as T.BufferAttribute;
  const half = new T.Vector3(a / 2 - soft, b / 2 - soft, c / 2 - soft);
  const [v, core] = [new T.Vector3(), new T.Vector3()];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    core.copy(v).clamp(half.clone().negate(), half);
    v.sub(core);
    if (v.lengthSq() > 0) v.setLength(soft);
    v.add(core);
    const wave = 0.006 * Math.sin(v.x * 23 + v.z * 31) + 0.004 * Math.sin(v.y * 40 + v.x * 17);
    p.setXYZ(i, v.x + wave, v.y + wave * 0.8, v.z + wave);
  }
  g.computeVertexNormals();
  return g;
};

/** The low light of the evening, from the left. */
const SUN = "normalize(vec3(-.55,.62,.42))";
const VERTEX =
  "varying vec3 vN,vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}";
const LIT = `varying vec3 vN,vP;${NOISE}${EVENING}`;
const PAINT = { dark: "vec3(.20,.11,.13)", light: "vec3(.66,.41,.26)" };

/** How thick the ice is where it was cut. */
const THICK = 0.42;
/** Ice swims with one part of ten over the water, so that is how low the water stands in the hole. */
const WATER = -THICK / 10;

export interface Things {
  group: T.Group;
  pole: T.Group;
  /** The block that was cut out and swims in the hole. */
  block: T.Group;
  /** Heat on its way. */
  spark: T.Mesh;
  step(): void;
  dispose(): void;
}
/** Where a square of the water is, one of twelve: from the far left, as the water freezes. */
export const square = (i: number) =>
  new T.Vector3(
    HOLE.x + ((i % 4) / 2 - 0.75) * HOLE.w,
    0,
    HOLE.z + ((Math.floor(i / 4) * 2 + 1) / 3 - 1) * HOLE.l,
  );

/** What stands on the ice: the hole that was cut, with its block and the measure, and the lantern that holds the heat. */
export function things(now: Now): Things {
  const group = new T.Group();
  const all: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  const add = (g: T.BufferGeometry, m: T.Material, into: T.Object3D = group) => {
    const mesh = new T.Mesh(g, m);
    into.add(mesh);
    all.push(mesh);
    return mesh;
  };
  const paint = (fragmentShader: string, more: T.ShaderMaterialParameters = {}) =>
    new T.ShaderMaterial({
      uniforms: { ...now },
      vertexShader: VERTEX,
      fragmentShader: LIT + fragmentShader,
      ...more,
    });
  /** The same shape again behind it, a little bigger: its line of ink, in a dark tone of its own colour. */
  const ink = (colour: string, wide: number) =>
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: `void main(){vec3 n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz+n*${wide.toFixed(4)},1.);}`,
      fragmentShader: `void main(){gl_FragColor=vec4(${colour},1.);}`,
    });
  const inked = (g: T.BufferGeometry, m: T.Material, colour: string, wide = 0.006, into?: T.Object3D) => {
    add(g, m, into);
    add(g, ink(colour, wide), into);
  };
  const joined = (parts: T.BufferGeometry[]) => {
    const g = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    return g;
  };
  /** Wood: its light goes round it softly, and its grain runs along it. */
  const wood = (along: string) =>
    paint(
      `void main(){vec3 n=normalize(vN);float l=dot(n,${SUN})*.5+.5,g=vn(${along})-.5;vec3 c=mix(${PAINT.dark},${PAINT.light},smoothstep(.15,.95,l+g*.28));c=evening(c);c+=c*vec3(2.6,1.5,.5)*lantern(vP,n);gl_FragColor=vec4(c,1.);}`,
    );
  const { x, z, w, l } = HOLE;
  const put = (v: number) => `(${v.toFixed(3)})`;

  // The walls of the hole show how thick the ice is: white on top, and clear below. Under them it is dark.
  add(
    new T.BoxGeometry(2 * w, 1.1, 2 * l).translate(x, -0.55, z),
    paint(
      `void main(){if(vP.y>-.002&&abs(vN.y)>.5)discard;float d=-vP.y/${put(THICK)},n=vn(vP.xy*vec2(9.,26.)+vP.z*9.)-.5,n2=vn((vP.xz+vP.y)*vec2(31.))-.5;vec3 c=mix(vec3(.86,.90,.98),vec3(.50,.70,.86),smoothstep(.10,.55,d+n*.25));c=mix(c,vec3(.20,.46,.64),smoothstep(.45,1.,d+n*.2));c*=1.+n2*.10;
c*=abs(vN.x)>.5?(vN.x>0.?.74:1.0):.90;c=mix(c,mix(vec3(.02,.12,.23),vec3(.006,.035,.09),smoothstep(1.,1.9,d)),smoothstep(.97,1.05,d+n*.06));c=evening(c);c+=c*vec3(.9,.45,.0)*lantern(vP,-normalize(vN));gl_FragColor=vec4(c,1.);}`,
      { side: T.BackSide },
    ),
  );
  // The block that was cut out swims in it. One sees through the water how much of it is below.
  const block = new T.Group();
  const size: At = [0.45, THICK, 0.3];
  group.add(block);
  const wet = put(WATER);
  inked(
    worn(size, 0.022),
    paint(
      `void main(){vec3 n=normalize(vN);float l=dot(n,${SUN})*.5+.5,g=vn(vP.xz*vec2(13.,19.)+vP.y*17.)-.5,g2=vn(vP.xy*41.+vP.z*23.)-.5;vec3 c=mix(vec3(.50,.58,.80),vec3(.97,.97,1.),smoothstep(.28,.92,l+g*.14));c=mix(c,vec3(.72,.88,.97),(1.-abs(n.y))*.45);c*=1.+g2*.06;
float over=vP.y-(${wet}+.004*sin(vP.x*40.+time*2.)),low=smoothstep(.004,-.004,over);c=mix(c,mix(vec3(.50,.76,.88),vec3(.17,.45,.62),smoothstep(0.,-.30,over))*(.75+.4*l),low);c=mix(c,vec3(.97,1.,1.),smoothstep(.010,.003,abs(over-.004))*(1.-smoothstep(.7,.9,n.y))*.85);
c=evening(c);c+=c*vec3(1.25,.55,.0)*lantern(vP,n)*(1.-.6*low);gl_FragColor=vec4(c,1.);}`.replace(
        "void main",
        "uniform float time;void main",
      ),
    ),
    "vec3(.20,.25,.44)",
    0.0045,
    block,
  );
  // Its water freezes square by square, twelve of them, and each grows from crystals.
  const water = add(
    new T.PlaneGeometry(2 * w, 2 * l).rotateX(-Math.PI / 2).translate(x, WATER, z),
    paint(
      `uniform float time,frozen,counts;void main(){vec2 q=vP.xz-vec2(${put(x)},${put(z)}),p=q/vec2(${put(w)},${put(l)});float side=(1.-abs(p.x))*${put(w)};side=min(side,(1.-abs(p.y))*${put(l)});
float v=vn(q*vec2(7.,13.)+time*.35)*.6+vn(q*vec2(16.,27.)-time*.5)*.4;vec3 see=normalize(vP-cameraPosition);float sky=pow(1.+see.y,2.2);
vec3 c=mix(vec3(.02,.20,.34),vec3(.34,.52,.72),sky*.7);float shine=smoothstep(.66,.76,v)*.35+smoothstep(.022,.006,side+.008*(v-.5))*.7;vec3 warmly=vec3(1.,.66,.28)*lantern(vP,vec3(0.,1.,0.))*smoothstep(.45,.75,v)*1.1;vec4 o=vec4(evening(mix(c,vec3(.82,.93,1.),shine))+warmly,clamp(.24+sky*.20+shine*.6,0.,1.));
if(counts>0.){vec2 g=(p*.5+.5)*vec2(4.,3.),id=floor(g),f=fract(g);float n=id.x+4.*id.y,k=clamp(frozen-n,0.,1.),edge=min(min(f.x,1.-f.x)*${put(w / 2)},min(f.y,1.-f.y)*${put((2 * l) / 3)}),e=fwidth(edge);
float grain=vn(q*46.)*.55+vn(q*119.)*.45,needle=abs(sin(atan(f.y-.5,f.x-.5)*3.+n)),ice=smoothstep(grain*.8+.1,grain*.8-.06,1.05-k*1.25+length(f-.5)*.30*(1.-k)*needle);
o.rgb=mix(o.rgb,evening(vec3(.62,.82,.95)),smoothstep(.0045+e,.002,edge)*counts*.55*(1.-ice));o.a=max(o.a,smoothstep(.0045+e,.002,edge)*counts*.7);
float bevel=smoothstep(.004,.022,edge),lit=dot(normalize(vec2(-.7,-.7)),f-.5)*(1.-bevel)*1.6;vec3 cube=mix(vec3(.60,.79,.94),vec3(.90,.95,1.),smoothstep(.30,.72,vn(q*19.+n)*.6+grain*.4));cube+=lit*.22;cube=mix(cube,vec3(.98,1.,1.),smoothstep(.62,.70,vn(q*vec2(60.,24.)+n*3.))*.5);cube=mix(vec3(.10,.34,.52),cube,smoothstep(.003,.003+e+.003,edge));
cube=evening(cube);cube+=cube*vec3(1.1,.55,.05)*lantern(vP,vec3(0.,1.,0.))*1.2;o=mix(o,vec4(cube,1.),ice*counts);}
gl_FragColor=o;}`,
      { transparent: true },
    ),
  );
  water.renderOrder = 1;

  // Crumbs of ice swim in the slush: small, grey and wet, and most of each is under the water.
  const many = 170;
  const crumb = new T.IcosahedronGeometry(1, 0);
  const crumbs = new T.InstancedMesh(
    crumb,
    new T.ShaderMaterial({
      uniforms: { ...now },
      vertexShader:
        "uniform float time;varying vec3 vN,vP;varying float vH;void main(){vec3 o=instanceMatrix[3].xyz;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);float far=o.x*5.+o.z*3.;p.y+=.020*sin(time*1.5+far);p.x+=.012*sin(time*1.1+far*1.7);vP=p.xyz;vH=fract(o.x*7.3+o.z*3.1);vN=normal;gl_Position=projectionMatrix*viewMatrix*p;}",
      fragmentShader: `varying float vH;${LIT}void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float l=dot(n,${SUN})*.5+.5;vec3 c=mix(vec3(.30,.38,.60),vec3(.72,.77,.90),smoothstep(.25,.95,l))*(.84+.28*vH);c=mix(c,vec3(.24,.36,.55),smoothstep(.035,-.01,vP.y)*.75);gl_FragColor=vec4(evening(c),1.);}`,
    }),
    many,
  );
  const by = new T.Object3D();
  let seed = 7;
  const chance = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < many; i++) {
    const a = chance() * 2 * Math.PI;
    const r = chance() ** 0.55 * 0.94;
    by.position.set(SLUSH.x + Math.cos(a) * r * SLUSH.w, 0, SLUSH.z + Math.sin(a) * r * SLUSH.l);
    by.rotation.set(chance() * 6, chance() * 6, chance() * 6);
    const big = 0.03 + 0.055 * chance() ** 2 * (1.2 - r);
    by.scale.set(big * 1.6, big * 0.55, big * 1.2);
    by.updateMatrix();
    crumbs.setMatrixAt(i, by.matrix);
  }
  crumbs.frustumCulled = false;
  group.add(crumbs);
  all.push(crumbs);

  // The measure stands in it, with a mark for every step.
  const [mx, mz] = [x + w - 0.075, z - l + 0.1];
  inked(rod([mx, -0.5, mz], [mx, 0.66, mz], 0.015), wood("vec2(vP.y*6.,vP.x*90.)"), "vec3(.11,.07,.12)");
  inked(
    joined(
      Array.from({ length: 11 }, (_, i) =>
        rod(
          [mx - (i % 2 ? 0.034 : 0.05), -0.36 + i * 0.094, mz + 0.006],
          [mx + (i % 2 ? 0.034 : 0.05), -0.36 + i * 0.094, mz + 0.006],
          0.0065,
        ),
      ),
    ),
    wood("vP.xy*30."),
    "vec3(.11,.07,.12)",
    0.004,
  );

  // The pole that one knocks with. Whoever holds it moves it (pole.ts).
  const pole = new T.Group();
  group.add(pole);
  const shape = poleShape();
  inked(shape.wood, wood("vec2(vP.y*4.,(vP.x+vP.z)*60.)"), "vec3(.10,.06,.11)", 0.006, pole);
  inked(
    shape.iron,
    paint(
      `void main(){vec3 n=normalize(vN);float l=dot(n,${SUN})*.5+.5;vec3 c=mix(vec3(.16,.17,.28),vec3(.80,.84,.94),smoothstep(.3,.98,l));c=evening(c);c+=vec3(1.,.6,.25)*lantern(vP,n)*.5;gl_FragColor=vec4(c,1.);}`,
    ),
    "vec3(.10,.08,.14)",
    0.005,
    pole,
  );
  for (const m of pole.children) m.frustumCulled = false;

  // The lantern. Its brass mirrors the dark trees, the pale sky and the snow, and its own fire from below.
  const at: At = [LANTERN.x, 0, LANTERN.z];
  const rods = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 + 0.26;
    const [c, s] = [Math.cos(a) * 0.136, Math.sin(a) * 0.136];
    return rod([at[0] + c, 0.05, at[2] + s], [at[0] + c, 0.385, at[2] + s], 0.0075);
  });
  const ring = new T.TorusGeometry(0.084, 0.0105, 10, 40).translate(at[0], 0.598, at[2]);
  const brass = paint(
    `void main(){vec3 n=normalize(vN),e=normalize(vP-cameraPosition),r=reflect(e,n);float g=(vn(vP.xy*vec2(34.,80.)+vP.z*30.)-.5)*.10;
float h=r.y+g;vec3 c=mix(vec3(.24,.105,.07),vec3(.58,.29,.10),smoothstep(-.75,-.05,h));c=mix(c,vec3(.23,.11,.085),smoothstep(-.05,.12,h)*smoothstep(.55,.25,h)*.85);c=mix(c,vec3(.93,.62,.26),smoothstep(.30,.80,h));
float s=max(0.,dot(r,normalize(vec3(-.60,.66,.45))));c+=vec3(1.,.90,.66)*(smoothstep(.955,.992,s)*.85+pow(s,9.)*.26);float s2=max(0.,dot(r,normalize(vec3(.75,.35,.55))));c+=vec3(.50,.52,.75)*pow(s2,14.)*.30;
c=evening(c);float fire=warm*smoothstep(.16,.02,abs(vP.y-.25)-.11)*smoothstep(-.2,.5,-n.y+.45);c+=vec3(1.,.55,.16)*fire*.42;c+=vec3(1.,.60,.2)*warm*smoothstep(.10,.0,vP.y)*max(0.,n.y)*.35;gl_FragColor=vec4(c,1.);}`,
  );
  inked(
    joined([
      turned([[0.001, 0.001], [0.14, 0.001], [0.163, 0.012], [0.166, 0.028], [0.15, 0.048], [0.125, 0.06], [0.11, 0.068], [0.001, 0.07]], at), // biome-ignore format: in a line
      turned([[0.118, 0.368], [0.15, 0.372], [0.166, 0.384], [0.16, 0.404], [0.138, 0.436], [0.104, 0.468], [0.062, 0.492], [0.028, 0.506], [0.02, 0.518], [0.001, 0.522]], at), // biome-ignore format: in a line
      ...rods,
      ring,
    ]),
    brass,
    "vec3(.17,.075,.07)",
    0.0055,
  );
  // The heat in it stands as high as there is of it, and turns slowly like something that lives.
  add(
    turned([[0.001, 0.07], [0.1, 0.07], [0.112, 0.082], [0.113, 0.35], [0.1, 0.362], [0.001, 0.364]], at, false), // biome-ignore format: in a line
    paint(
      `uniform float time;void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float f=clamp(dot(n,e),0.,1.),h=(vP.y-.07)/.29,a=atan(vP.x-${put(at[0])},vP.z-${put(at[2])});
float q=vn(vec2(a*2.2+time*.25,vP.y*17.-time*.5))*.6+vn(vec2(a*5.-time*.3,vP.y*41.-time*.9))*.4,top=warm*.96+.012*sin(a*6.+time*2.);
vec3 hot=mix(vec3(.94,.42,.07),vec3(1.,.74,.27),smoothstep(.10,.62,f+(q-.5)*.5));hot=mix(hot,vec3(1.,.95,.70),smoothstep(.50,.98,f*.8+q*.42));hot*=mix(.90,1.06,smoothstep(0.,.5,h));
vec3 r=reflect(-e,n);vec3 glass=mix(vec3(.17,.16,.27),vec3(.40,.37,.50),pow(1.-f,1.6));glass+=vec3(1.,.52,.16)*warm*smoothstep(.45,.0,h-top)*.45;glass=evening(glass);
vec3 c=mix(glass,hot,smoothstep(top+.012,top-.012,h));c=mix(c,vec3(1.,.98,.84),smoothstep(.035,.0,abs(h-top))*.75*step(.03,warm));
c+=vec3(.85,.90,1.)*smoothstep(.90,.985,dot(r,normalize(vec3(-.62,.10,.78))))*.34;c=mix(c,c*vec3(.72,.50,.40),smoothstep(.34,.05,f)*.7);gl_FragColor=vec4(c,1.);}`,
    ),
  );
  // And its light in the air.
  const halo = add(
    new T.PlaneGeometry(2.3, 2.3),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { ...now },
      vertexShader: `varying vec2 q;void main(){q=uv*2.-1.;vec4 p=viewMatrix*vec4(${put(at[0])},.22,${put(at[2])},1.);p.xy+=position.xy;p.z+=.2;gl_Position=projectionMatrix*p;}`,
      fragmentShader:
        "varying vec2 q;uniform float warm;void main(){float r=length(q);gl_FragColor=vec4(vec3(1.,.58,.22)*(exp(-r*r*38.)*.50+exp(-r*4.6)*.30)*smoothstep(1.,.5,r)*warm,1.);}",
    }),
  );
  halo.frustumCulled = false;
  halo.renderOrder = 4;
  // What goes from the water into the lantern when a square of it freezes.
  const spark = add(
    new T.PlaneGeometry(0.34, 0.34),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: T.AdditiveBlending,
      vertexShader:
        "varying vec2 q;void main(){q=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(mix(vec3(1.,.50,.12),vec3(1.,.95,.72),smoothstep(.30,.0,r))*(exp(-r*r*34.)*1.2+exp(-r*5.)*.55)*smoothstep(1.,.5,r),1.);}",
    }),
  );
  spark.renderOrder = 5;
  spark.visible = false;
  const float = () => {
    const t = now.time.value;
    // Its top is as high over the water as a tenth of it, and it rocks a little.
    block.position.set(x - 0.105, WATER + THICK * 0.17 - THICK / 2 + 0.011 * Math.sin(t * 1.5), z - 0.14);
    block.rotation.set(0.045 + 0.028 * Math.sin(t * 1.1), 0.14, 0.035 + 0.03 * Math.sin(t * 1.35 + 1));
  };
  float();
  return {
    group,
    pole,
    block,
    spark,
    step: float,
    dispose() {
      for (const m of new Set(all)) {
        m.geometry.dispose();
        m.material.dispose();
      }
      crumbs.dispose();
    },
  };
}
