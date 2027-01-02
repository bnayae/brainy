import * as T from "three";
import { bytes, unpack } from "../../street/load";
import { unmirrored } from "../reflected";
import type { Craft } from "./craft";
import { sheet } from "./cutouts";
import { chance, SUN } from "./inked";
import { Shared } from "./shared";

// The van that sells fruit: one shape with its drawing laid around it (model/van), and a line of ink. Its side opens when
// one comes near. The upper part goes up, the lower one comes down and is a counter, and then a line of bulbs lights up.

type Pair = [number, number];
interface File3D {
  /** A third of each point. */
  positions: Int16Array;
  /** And how thick the line is there. */
  normals: Int8Array;
  /** Where the line goes, and which part it belongs to: the van, what goes up, or the counter. */
  outs: Int8Array;
  uvs: Uint16Array;
  /** Inside it is less than nothing: how much of the light of its bulbs comes there. */
  shades: Int8Array;
  index: Uint16Array;
  /** Around what both parts turn: how high, and how far to the front. */
  hinge: Pair;
  sill: Pair;
  bulbs: [x: number, y: number, z: number][];
}
export const vanFiles = {
  shape: new URL("../../../assets/town/times/van.bin", import.meta.url).href,
  coat: new URL("../../../assets/town/times/van.avif", import.meta.url).href,
};
interface Made {
  shape: T.BufferGeometry;
  coat: T.Texture;
  file: File3D;
}
/** All the vans of a street are one shape and one drawing, and each has its own colour. */
export const vans = new Shared<Made>(
  async () => {
    const [b, coat] = await Promise.all([bytes(vanFiles.shape), sheet(vanFiles.coat)]);
    const file = unpack(b) as unknown as File3D;
    const shape = new T.BufferGeometry();
    for (const [name, a] of Object.entries({
      place: new T.BufferAttribute(file.positions, 4, true),
      facing: new T.BufferAttribute(file.normals, 4, true),
      outs: new T.BufferAttribute(file.outs, 4, true),
      uv: new T.BufferAttribute(file.uvs, 2, true),
      shade: new T.BufferAttribute(file.shades, 1),
    }))
      shape.setAttribute(name, a);
    shape.setIndex(new T.BufferAttribute(file.index, 1));
    shape.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 3.4);
    return { shape, coat, file };
  },
  ({ shape, coat }) => {
    shape.dispose();
    coat.dispose();
  },
);
/** So long the upper part is, and so steep it stands once it is open. The counter lies flat then. */
export const LID = { long: 0.838, steep: 1.24 } as const;
const OPENS = { up: LID.steep + 1.3, down: 1.62 } as const;

const PARTS = `attribute vec4 place,facing,outs;attribute float shade;uniform vec4 pins;uniform vec2 turns;
vec2 around(vec2 p,float a){return vec2(p.x*cos(a)+p.y*sin(a),p.y*cos(a)-p.x*sin(a));}
vec3 stands(out vec3 n,out vec3 o){vec3 p=place.xyz*3.;n=facing.xyz;o=outs.xyz;float w=outs.w*2.;
if(w>.5&&w<1.5){p.yz=pins.xy+around(p.yz-pins.xy,turns.x);n.yz=around(n.yz,turns.x);o.yz=around(o.yz,turns.x);}
else if(w>=1.5){p.yz=pins.zw+around(p.yz-pins.zw,-turns.y);n.yz=around(n.yz,-turns.y);o.yz=around(o.yz,-turns.y);}return p;}`;
const LIT = {
  vertexShader: `${PARTS}varying vec2 u;varying vec3 n,e;varying float s;
void main(){u=vec2(uv.x,1.-uv.y);s=shade/40.;vec3 f,o,p=stands(f,o);vec4 w=modelMatrix*vec4(p,1.);n=mat3(modelMatrix)*f;e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D map;uniform vec3 sun,paint;uniform float lit;varying vec2 u;varying vec3 n,e;varying float s;
void main(){vec3 c=texture2D(map,u).rgb,m=normalize(n)*(gl_FrontFacing?1.:-1.),v=normalize(e);float l=dot(m,sun)*.5+.5;
// The green of the drawing is the colour of this van, and everything else stays.
float g=dot(c,vec3(.3,.55,.15)),k=smoothstep(.10,.30,(c.g-max(c.r,c.b*.96))/max(c.g,.02));vec3 q=paint*g*3.5;q=mix(q,vec3(1.,.97,.9),smoothstep(.50,.85,g)*.32);c=mix(c,q,k);
if(s>2.){gl_FragColor=vec4(mix(c*.55,vec3(1.,.95,.78),lit),1.);return;}
if(s<0.){c*=-s*mix(vec3(.40,.38,.50),vec3(1.42,1.20,.92),lit)*(.72+.36*l);gl_FragColor=vec4(c,1.);return;}
// What its bulbs shine on has no side in the shade.
if(s>1.055){gl_FragColor=vec4(c*mix(vec3(.62,.58,.72),vec3(1.34,1.14,.90),lit)*(.86+.2*l),1.);return;}
vec3 d=c*vec3(.58,.52,.68),h=mix(c*1.06,vec3(1.,.96,.86),.12);c=mix(d,c,smoothstep(.20,.48,l));c=mix(c,h,smoothstep(.78,.97,l));
c*=s;
// The evening sky lies along its edges.
float r=1.-max(0.,dot(m,v));c+=vec3(.20,.27,.42)*smoothstep(.62,.95,r)*(.35+.4*max(m.y,0.));
gl_FragColor=vec4(c,1.);}`,
};
const LINE = {
  vertexShader: `${PARTS}uniform float thick;void main(){vec3 f,o,p=stands(f,o);vec4 w=modelMatrix*vec4(p,1.);
w.xyz+=normalize(mat3(modelMatrix)*o)*thick*facing.w*distance(cameraPosition,w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: "void main(){gl_FragColor=vec4(.16,.09,.11,1.);}",
};

/**
 * The same van behind a painting of it (stall.ts), which is seen only from its sides and from behind. It is open, and a little
 * larger. `aside` says how far to the side one looks. Gives what lets go of it.
 */
export function shell(craft: Craft, paint: string, lit: { value: number }, aside: string, back: number) {
  const { r, g, b } = new T.Color(paint).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
  const own: { dispose(): void }[] = [];
  const half = { value: 0 };
  const hides = (v: string) =>
    v.replace("void main(){", `${aside}void main(){if(aside()<.9){gl_Position=vec4(2.,2.,2.,1.);return;}`);
  const gives = vans.use(({ shape, coat, file }) => {
    const pins = { value: new T.Vector4(...file.hinge, ...file.sill) };
    const turns = { value: new T.Vector2(OPENS.up, OPENS.down) };
    for (const m of [
      new T.ShaderMaterial({
        vertexShader: hides(LIT.vertexShader),
        fragmentShader: LIT.fragmentShader,
        uniforms: {
          map: { value: coat },
          sun: { value: SUN },
          paint: { value: new T.Vector3(r, g, b) },
          lit: half,
          turns,
          pins,
        },
      }),
      new T.ShaderMaterial({
        vertexShader: hides(LINE.vertexShader),
        fragmentShader: LINE.fragmentShader,
        side: T.BackSide,
        uniforms: { turns, pins, thick: { value: 0.0013 } },
      }),
    ]) {
      own.push(m);
      const o = new T.Mesh(shape, m);
      o.frustumCulled = false;
      // In the painting its bulbs shine softer on the wood.
      o.onBeforeRender = () => {
        half.value = lit.value * 0.5;
      };
      o.scale.setScalar(LARGER);
      o.position.z = -back;
      craft.group.add(m.side === T.BackSide ? unmirrored(o) : o);
    }
  });
  return () => {
    for (const o of own) o.dispose();
    gives();
  };
}

/** Where the three trays lean to the street (model/van/van.py). */
const TRAYS = { x: [-0.853, 0.035, 0.922], y: 1.13, z: 0.7, tilt: 0.5, wide: 0.81, deep: 0.62 } as const;
/** How much larger it is behind a painting of it. */
const LARGER = 1.13;
/** Where fruit of this size lies in the trays of that one, two layers of it. */
export function* trays(wide: number) {
  const cols = Math.floor((TRAYS.wide * LARGER) / wide);
  const rows = Math.ceil((TRAYS.deep * LARGER) / wide);
  for (const x of TRAYS.x)
    for (let layer = 0; layer < 2; layer++)
      for (let r = 0; r < rows - layer; r++)
        for (let c = 0; c < cols - layer; c++) {
          const u = (c - (cols - 1 - layer) / 2) * (TRAYS.wide / cols);
          const v = ((r - (rows - 1 - layer) / 2) * TRAYS.deep) / rows;
          const up = -0.06 + (wide / LARGER) * (0.46 + layer * 0.5);
          const [s, k] = [Math.sin(TRAYS.tilt), Math.cos(TRAYS.tilt)];
          const seed = (x + 2) * 71 + layer * 31 + r * 7 + c;
          P.set(x + u, TRAYS.y + up * k - v * s, TRAYS.z + v * k + up * s).multiplyScalar(LARGER);
          Q.setFromEuler(E.set(0.3 + chance(seed), 0, chance(seed + 9) * 2 - 1));
          yield M.compose(P, Q, S.setScalar(wide));
        }
}
const M = new T.Matrix4();
const P = new T.Vector3();
const Q = new T.Quaternion();
const S = new T.Vector3();
const E = new T.Euler();
