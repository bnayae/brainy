import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Now } from "./ice";
import { HOLE, LANTERN, SLUSH } from "./place";
import { poleShape } from "./pole";

type At = readonly [x: number, y: number, z: number];
/** A rod from here to there. */
const rod = (from: At, to: At, thick: number): T.BufferGeometry => {
  const way = new T.LineCurve3(new T.Vector3(...from), new T.Vector3(...to));
  return new T.TubeGeometry(way, 1, thick, 10);
};
const box = (at: At, size: At): T.BufferGeometry => new T.BoxGeometry(...size).translate(...at);
/** Turned on a lathe: how far from its middle, and how high. */
const turned = (line: readonly (readonly [r: number, y: number])[], at: At): T.BufferGeometry =>
  new T.LatheGeometry(
    line.map(([r, y]) => new T.Vector2(r, y)),
    28,
  ).translate(...at);

/** The light of the morning, from behind and the right. */
const SUN = "normalize(vec3(-.55,.62,.42))";
const VERTEX =
  "varying vec3 vN,vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}";
/** Two colours with an edge between them, and a shine. */
export const skin = (dark: string, light: string, shine: number) =>
  new T.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: `varying vec3 vN,vP;void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float l=dot(n,${SUN}),s=smoothstep(-.25,-.10,l)*.55+smoothstep(.38,.50,l)*.45;
vec3 c=mix(${dark},${light},s);c+=vec3(1.,.90,.70)*smoothstep(.45,.62,pow(max(0.,dot(reflect(-e,n),${SUN})),12.))*${shine.toFixed(2)};gl_FragColor=vec4(c,1.);}`,
  });
/** The same shape again behind it, a little bigger: its line of ink. */
export const ink = (wide = 0.011) =>
  new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: `void main(){vec3 n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz+n*${wide.toFixed(4)},1.);}`,
    fragmentShader: "void main(){gl_FragColor=vec4(.085,.06,.12,1.);}",
  });
const BRASS = () => skin("vec3(.45,.21,.09)", "vec3(.98,.68,.28)", 0.8);
/** How thick the ice is where it was cut. */
const THICK = 0.3;
/** Ice swims with nine parts of ten under the water, so that is how high the water stands in the hole. */
const WATER = -THICK / 10;

/** What stands on the ice: the hole that was cut, with its block and the measure, and the lantern that holds the heat. */
export function things(now: Now): { group: T.Group; pole: T.Group; dispose(): void } {
  const group = new T.Group();
  const all: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  const add = (g: T.BufferGeometry, m: T.Material, into: T.Object3D = group) => {
    const mesh = new T.Mesh(g, m);
    into.add(mesh);
    all.push(mesh);
    return mesh;
  };
  const inked = (parts: T.BufferGeometry[], m: T.Material, into?: T.Object3D, wide?: number) => {
    const g = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    add(g, m, into);
    add(g, ink(wide), into);
  };
  /** A box has corners, so its line of ink is a box as well, a little bigger. */
  const inkedBox = (at: At, [a, b, c]: At, m: T.Material, into?: T.Object3D, wide = 0.009) => {
    add(box(at, [a, b, c]), m, into);
    add(box(at, [a + 2 * wide, b + 2 * wide, c + 2 * wide]), ink(0), into);
  };
  const { x, z, w, l } = HOLE;

  // The walls of the hole show how thick the ice is: white on top, and clear below. Under them it is dark.
  const where = `(vP.xz-vec2(${x.toFixed(3)},${z.toFixed(3)}))/vec2(${w.toFixed(3)},${l.toFixed(3)})`;
  add(
    new T.BoxGeometry(2 * w, 0.9, 2 * l).translate(x, -0.45, z),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: VERTEX,
      fragmentShader: `varying vec3 vN,vP;void main(){if(vP.y>-.002&&abs(vN.y)>.5)discard;float d=-vP.y/${THICK.toFixed(3)};vec3 c=mix(vec3(.93,.96,1.),vec3(.70,.87,.96),smoothstep(.30,.33,d));c=mix(c,vec3(.45,.74,.86),smoothstep(.62,.65,d));c*=abs(vN.x)>.5?(vN.x>0.?.84:1.02):.95;c=mix(c,vec3(.05,.12,.24),smoothstep(.955,.975,d));c=mix(c,mix(vec3(.02,.13,.22),vec3(.01,.06,.12),smoothstep(1.,2.,d)),smoothstep(1.,1.02,d));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  // The block that was cut out swims in it, and one sees through the water how much of it is below.
  const block = new T.Group();
  const size: At = [0.4, THICK, 0.27];
  block.position.set(x - 0.11, WATER + THICK * 0.1 - THICK / 2 + 0.012, z - 0.13);
  block.rotation.set(0.05, 0.13, 0.035);
  group.add(block);
  const ice = new T.ShaderMaterial({
    vertexShader: `varying vec3 vN,vP,vO;void main(){vO=position;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 vN,vP,vO;void main(){float up=step(.5,abs(vN.y)),d=.5-vO.y/${THICK.toFixed(3)};vec3 c=mix(vec3(.90,.95,1.),vec3(.66,.85,.95),smoothstep(.30,.33,d));c=mix(c,vec3(.45,.74,.86),smoothstep(.62,.65,d));c=mix(c,vec3(.96,.98,1.),up);if(up<.5&&abs(vN.x)>.5)c*=.88;
float a=abs(vO.x*.7+vO.z*.5-.03+.02*sin(vO.z*30.));c=mix(c,vec3(.60,.80,.94),smoothstep(.006,.003,a)*up*.9);gl_FragColor=vec4(c,1.);}`,
  });
  inkedBox([0, 0, 0], size, ice, block, 0.007);
  const water = add(
    new T.PlaneGeometry(2 * w, 2 * l).rotateX(-Math.PI / 2).translate(x, WATER, z),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { time: now.time },
      vertexShader: VERTEX,
      fragmentShader: `varying vec3 vN,vP;uniform float time;void main(){vec2 p=${where};float side=1.-max(abs(p.x),abs(p.y)),v=sin(p.x*5.+time*.9+sin(p.y*4.+time*.6)*1.3)*.5+.5;float line=max(smoothstep(.95,.985,v)*.55,smoothstep(.055,.03,side)*.8);gl_FragColor=vec4(mix(vec3(.03,.30,.44),vec3(.80,.96,1.),line),max(.40,line));}`,
    }),
  );
  water.renderOrder = 1;

  // Crumbs of ice swim in the slush, and lie on one another.
  const many = 420;
  const crumb = new T.IcosahedronGeometry(1, 0);
  crumb.computeVertexNormals();
  const swims = { uniforms: { time: now.time } };
  const sways =
    "uniform float time;varying vec3 vN,vP;void main(){vec3 o=instanceMatrix[3].xyz;vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);p.y+=.012*sin(time*1.1+o.x*5.+o.z*3.);vP=p.xyz;vN=normalize(mat3(instanceMatrix)*normal);p.xyz+=GROW;gl_Position=projectionMatrix*viewMatrix*p;}";
  const faces = `varying vec3 vN,vP;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float l=dot(n,${SUN});vec3 c=mix(vec3(.47,.58,.84),vec3(.72,.82,.97),smoothstep(-.1,.05,l));c=mix(c,vec3(.97,.98,1.),smoothstep(.45,.55,l));gl_FragColor=vec4(c,1.);}`;
  const crumbs = [
    new T.ShaderMaterial({
      ...swims,
      vertexShader: sways.replace("GROW", "vec3(0.)"),
      fragmentShader: faces,
    }),
    new T.ShaderMaterial({
      ...swims,
      side: T.BackSide,
      vertexShader: sways.replace("GROW", "normalize(p.xyz-(modelMatrix*vec4(o,1.)).xyz)*.013"),
      fragmentShader: "void main(){gl_FragColor=vec4(.10,.15,.32,1.);}",
    }),
  ].map((m) => new T.InstancedMesh(crumb, m, many));
  const by = new T.Object3D();
  let seed = 7;
  const chance = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < many; i++) {
    const a = chance() * 2 * Math.PI;
    const r = Math.sqrt(chance()) * 0.86;
    by.position.set(SLUSH.x + Math.cos(a) * r * SLUSH.w, 0.0, SLUSH.z + Math.sin(a) * r * SLUSH.l);
    by.rotation.set(chance() * 6, chance() * 6, chance() * 6);
    const big = 0.05 + 0.13 * chance() ** 2.2 * (1.15 - r);
    by.scale.set(big * 1.3, big * 0.8, big);
    by.updateMatrix();
    for (const m of crumbs) m.setMatrixAt(i, by.matrix);
  }
  for (const m of crumbs) {
    m.frustumCulled = false;
    group.add(m);
    all.push(m);
  }

  // The measure stands in it, with a mark for every step.
  const [mx, mz] = [x + w - 0.1, z - l + 0.1];
  inkedBox([mx, 0.24, mz], [0.055, 0.86, 0.022], skin("vec3(.52,.27,.14)", "vec3(.90,.62,.34)", 0.2));
  inked(
    Array.from({ length: 8 }, (_, i) =>
      box([mx + (i % 2 ? 0.009 : 0), 0.0 + i * 0.085, mz + 0.013], [i % 2 ? 0.03 : 0.05, 0.011, 0.004]),
    ),
    skin("vec3(.14,.08,.10)", "vec3(.16,.09,.11)", 0),
    undefined,
    0.001,
  );

  // The pole that one knocks with. Whoever holds it moves it (pole.ts).
  const pole = new T.Group();
  group.add(pole);
  const { wood, iron } = poleShape();
  inked([wood], skin("vec3(.30,.15,.11)", "vec3(.72,.43,.24)", 0.25), pole, 0.009);
  inked([iron], skin("vec3(.26,.27,.38)", "vec3(.76,.80,.90)", 0.9), pole, 0.009);
  for (const m of pole.children) m.frustumCulled = false;

  // The lantern.
  const at: At = [LANTERN.x, 0, LANTERN.z];
  const rods = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 + 0.26;
    const [c, s] = [Math.cos(a) * 0.135, Math.sin(a) * 0.135];
    return rod([at[0] + c, 0.05, at[2] + s], [at[0] + c, 0.39, at[2] + s], 0.0095);
  });
  const ring = new T.TorusGeometry(0.082, 0.012, 8, 32).translate(at[0], 0.6, at[2]);
  inked(
    [
      turned([[0.001, 0], [0.155, 0], [0.165, 0.028], [0.135, 0.06], [0.11, 0.07], [0.001, 0.07]], at), // biome-ignore format: in a line
      turned([[0.13, 0.372], [0.163, 0.385], [0.155, 0.405], [0.105, 0.465], [0.05, 0.505], [0.022, 0.52], [0.001, 0.522]], at), // biome-ignore format: in a line
      ...rods,
      ring,
    ],
    BRASS(),
  );
  const light = (fragmentShader: string, more: T.ShaderMaterialParameters = {}) =>
    new T.ShaderMaterial({ uniforms: { ...now }, vertexShader: VERTEX, fragmentShader, ...more });
  // The heat in it stands as high as there is of it.
  add(
    turned([[0.001, 0.07], [0.108, 0.07], [0.112, 0.09], [0.112, 0.36], [0.001, 0.362]], at), // biome-ignore format: in a line
    light(`varying vec3 vN,vP;uniform float warm,time;void main(){float h=(vP.y-.07)/.29,top=warm+.018*sin(vP.x*60.+time*2.2);vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float f=clamp(dot(n,e),0.,1.);
float s=sin(vP.y*42.-time*1.6+sin(vP.x*38.+time)*1.4);vec3 hot=mix(vec3(1.,.50,.12),vec3(1.,.80,.34),smoothstep(.15,.65,f));hot=mix(hot,vec3(1.,.95,.70),smoothstep(.55,.9,f)*.8+.25*smoothstep(.6,.9,s)*f);
vec3 glass=mix(vec3(.38,.40,.58),vec3(.22,.22,.36),f);vec3 c=mix(glass,hot,step(h,top));c=mix(c,vec3(1.,.97,.78),smoothstep(.035,.015,abs(h-top))*step(.03,warm));c=mix(c,vec3(1.),smoothstep(.02,.008,abs(dot(n,normalize(vec3(-.5,0.,1.)))-.86))*.6);gl_FragColor=vec4(c,1.);}`),
  );
  // And its glow in the air.
  const halo = add(
    new T.PlaneGeometry(1.5, 1.5),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { ...now },
      vertexShader: `varying vec2 q;void main(){q=uv*2.-1.;vec4 p=viewMatrix*vec4(${at[0].toFixed(3)},.23,${at[2].toFixed(3)},1.);p.xy+=position.xy;p.z+=.2;gl_Position=projectionMatrix*p;}`,
      fragmentShader:
        "varying vec2 q;uniform float warm;void main(){float r=length(q);gl_FragColor=vec4(vec3(1.,.62,.24)*exp(-r*4.2)*smoothstep(1.,.6,r)*.55*warm,1.);}",
    }),
  );
  halo.frustumCulled = false;
  halo.renderOrder = 4;
  return {
    group,
    pole,
    dispose() {
      for (const m of all) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
