import * as T from "three";

/**
 * What everything at sea is painted with: two tones of light with a soft brush between them, the low sun that draws the
 * edges, the warm lamp of the boat, and ink around every shape.
 */
export interface Air {
  [name: string]: T.IUniform;
  time: T.IUniform<number>;
  /** Small even noise, one picture for everybody. */
  nz: T.IUniform<T.Texture>;
  /** Where the lamp of the boat is. */
  lamp: T.IUniform<T.Vector3>;
  /** Nothing below this is drawn: the mirror in the water has no feet. */
  low: T.IUniform<number>;
}
export const air = (): Air => ({
  time: { value: 0 },
  nz: { value: noise() },
  lamp: { value: new T.Vector3(0, 1.2, 2) },
  low: { value: -99 },
});

/** Always the same grains, so that every picture of the sea is the same one. */
function noise() {
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let s = 7;
  for (let i = 0; i < data.length; i++) {
    s = (s * 16807) % 2147483647;
    data[i] = s % 256;
  }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export const NOISE = `uniform sampler2D nz;float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(nz,(i+f+.5)/256.).r;}`;
/** The air far away, where the water and the sky meet. */
export const AIR = "const vec3 AIR=vec3(.57,.40,.52);";
/** `lit`: the colour of a thing in this light. `mist`: and from as far away as it is. */
export const LIGHT = `${AIR}uniform vec3 lamp;const vec3 SUN=vec3(.577,.650,.577);
vec3 lit(vec3 c,vec3 n,vec3 p,float wet,float soft){n=normalize(n);vec3 v=normalize(cameraPosition-p);float b=(vn(p.xy*2.3+p.z*1.7)-.5)*.22,d=dot(n,SUN)+b,s=smoothstep(.10,.30,d),s2=smoothstep(.62,.74,d);
 if(soft>.5){float q=dot(n,normalize(vec3(.75,.45,.50)));s=.34+.66*smoothstep(-.35,.95,q+b*.5);s2=smoothstep(.72,.98,q)*.8;}
 vec3 o=c*mix(vec3(.30,.27,.50),mix(vec3(.92,.84,.98),vec3(1.16,1.02,1.),s2),s);float e=pow(1.-max(0.,dot(n,v)),2.6),back=smoothstep(.05,.55,dot(n,normalize(vec3(.35,.25,-.9)))+b);
 o+=vec3(1.,.52,.30)*back*(.16+e*.62)*(.35+.65*c);vec3 l=lamp-p;float a=max(0.,dot(n,normalize(l))*.7+.3)/(1.+dot(l,l)*.55);o+=c*vec3(.95,.55,.20)*smoothstep(.05,1.1,a*1.3);
 if(wet>0.)o+=vec3(.75,.85,1.)*smoothstep(.955,.985,dot(reflect(-v,n),normalize(vec3(.45,.75,.25))))*wet;return o;}
vec3 mist(vec3 c,vec3 p){float d=length(cameraPosition-p);return mix(c,mix(AIR,vec3(.33,.30,.52),smoothstep(0.,18.,p.y)),1.-exp(-max(0.,d-12.)*.0135));}`;
/** A line that is never the same width for long, and never wider than a pen from near by. */
export const PEN =
  "vec4 pen(vec4 q,vec3 n,vec3 p,float w){float t=.55+.75*abs(sin(p.x*2.1+p.y*1.7+p.z*1.3));q.xyz+=normalize(n)*w*t*min(-q.z,16.);return q;}";
export const INK = "vec4(.055,.04,.09,1.)";

/** An extra light around a small bright thing. It always looks at us. */
export class Halo {
  readonly mesh: T.Mesh;
  readonly #u: { c: T.IUniform<T.Color>; much: T.IUniform<number>; wide: T.IUniform<number> };
  constructor(colour: string, wide: number, much: number) {
    this.#u = {
      c: { value: new T.Color().setStyle(colour, T.LinearSRGBColorSpace) },
      much: { value: much },
      wide: { value: wide },
    };
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: this.#u,
        vertexShader:
          "uniform float wide;varying vec2 u;void main(){u=position.xy;vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);q.xy+=u*wide;q.z+=.25;gl_Position=projectionMatrix*q;}",
        fragmentShader:
          "uniform vec3 c;uniform float much;varying vec2 u;void main(){gl_FragColor=vec4(c*much*pow(max(0.,1.-length(u)),2.4),1.);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }
  set much(k: number) {
    this.#u.much.value = k;
    this.mesh.visible = k > 0.01;
  }
}

/** A thin white ring around what is chosen, as every control here has. It lies over everything, and always looks at us. */
export class Ring {
  readonly mesh: T.Mesh;
  readonly #u = { much: { value: 0 }, wide: { value: 1 }, time: { value: 0 } };
  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: this.#u,
        vertexShader:
          "uniform float wide;varying vec2 u;void main(){u=position.xy*1.25;vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);q.xy+=u*wide;gl_Position=projectionMatrix*q;}",
        // The line, a soft shade under it, and four small marks that turn slowly round it.
        fragmentShader:
          "uniform float much,time;varying vec2 u;void main(){float r=length(u),a=atan(u.y,u.x)+time*.5,w=fwidth(r)*1.3+.012,line=1.-smoothstep(w,w*2.,abs(r-.94)),mark=(1.-smoothstep(.10,.13,abs(fract(a/1.5708)-.5)))*(1.-smoothstep(.05,.07,abs(r-1.03))),on=max(line,mark),shade=.5*(1.-smoothstep(.0,.16,abs(r-.96)));gl_FragColor=vec4(mix(vec3(.03,.05,.09),vec3(1.),on),max(on,shade)*much);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }
  /** Where it is, how big, and how clearly it is seen. */
  step(at: T.Vector3 | null, wide: number, dt: number) {
    const k = Math.min(1, dt * 8);
    const { much, time } = this.#u;
    time.value += dt;
    much.value += ((at ? 1 : 0) - much.value) * k;
    this.mesh.visible = much.value > 0.02;
    if (!at) return;
    this.#u.wide.value = wide;
    this.mesh.position.copy(at);
  }
}

/** Reads shapes that were packed small: whole numbers, and how big they really are. */
export function shape(o: {
  pos: Int16Array;
  normal: Int8Array;
  index: Uint16Array | Uint32Array;
  uv?: Uint16Array;
  color?: Uint8Array;
  part?: Uint8Array;
}) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(o.pos, 4));
  g.setAttribute("normal", new T.BufferAttribute(o.normal, 4, true));
  if (o.uv) g.setAttribute("uv", new T.BufferAttribute(o.uv, 2, true));
  if (o.color) g.setAttribute("paint", new T.BufferAttribute(o.color, 4, true));
  if (o.part) g.setAttribute("part", new T.BufferAttribute(o.part, 4));
  g.setIndex(new T.BufferAttribute(o.index, 1));
  return g;
}
/** The same points, and only the first of the shapes: those that have ink around them. */
export function first(g: T.BufferGeometry, count: number) {
  const it = new T.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) it.setAttribute(k, a);
  it.setIndex(g.index);
  it.setDrawRange(0, count);
  return it;
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const soft = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
