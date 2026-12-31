import * as T from "three";
import { ahead, FURNACE, LAMPS, type Point, SKYLIGHT } from "./site";

const NOISE = `float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+9.)*.15;}`;

/** Where a flame stands, how wide and high it is, and whether it is the one of the furnace, that grows with the heat. */
type Flame = [at: Point, wide: number, high: number, big: 0 | 1];
const flames: Flame[] = [
  [ahead(1.35, 0.78, -0.42), 1.1, 1.45, 1],
  [ahead(1.5, 0.78, 0.44), 1.1, 1.3, 1],
  [ahead(1.75, 0.76, 0), 1.7, 1.6, 1],
  [ahead(2.05, 0.74, -0.2), 0.8, 0.62, 1],
  [ahead(2.1, 0.74, 0.32), 0.7, 0.52, 1],
  ...LAMPS.map((at): Flame => [at, 0.62, 0.85, 0]),
];
/** All the flames in one mesh. Each one is a small picture that turns to whoever looks at it, and burns by itself. */
export function fire(time: T.IUniform<number>, heat: T.IUniform<number>) {
  const g = new T.BufferGeometry();
  const at: number[] = [];
  const box: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  flames.forEach(([p, w, h, big], i) => {
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      at.push(...p);
      box.push(a, b, w / 2, h);
      kind.push(big, i * 7.3);
    }
    const n = i * 4;
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("box", new T.Float32BufferAttribute(box, 4));
  g.setAttribute("kind", new T.Float32BufferAttribute(kind, 2));
  g.setIndex(index);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { time, heat },
      vertexShader: `attribute vec4 box;attribute vec2 kind;uniform float heat;varying vec2 q,k;void main(){q=box.xy;k=kind;
 float grow=mix(1.,.72+.5*heat,kind.x);vec2 d=normalize(cameraPosition.xz-position.xz+1e-4);
 vec3 p=position+vec3(d.y*q.x*box.z*mix(1.,.85+.2*heat,kind.x),q.y*box.w*grow,-d.x*q.x*box.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `precision highp float;varying vec2 q,k;uniform float time,heat;${NOISE}
void main(){float t=time*1.35+k.y;vec2 p=vec2(q.x*1.25,q.y*1.7);
 float up=fbm(p*1.6+vec2(k.y,-t*1.5)),lick=fbm(p*3.1+vec2(-k.y,-t*2.3));
 float x=q.x+(up-.5)*.75*q.y,edge=(1.-q.y)*.92+.06;edge*=smoothstep(-.02,.16,q.y)*.35+.65;
 float body=smoothstep(edge,edge*.25,abs(x))*smoothstep(1.02,.35,q.y+(lick-.35)*.75);
 float core=smoothstep(.45,.95,body*(1.15-q.y*.8));
 vec3 c=mix(vec3(.86,.22,.04),vec3(1.,.56,.12),smoothstep(.15,.6,body));c=mix(c,vec3(1.,.92,.62),core);
 float a=smoothstep(.06,.5,body)*mix(1.,.8+.2*heat,k.x);gl_FragColor=vec4(c*a,a*.72);}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** Sparks over the furnace and the channel, and more of them for a moment when `burst` is up. */
export function sparks(time: T.IUniform<number>, much: T.IUniform<number>, high: T.IUniform<number>) {
  const COUNT = 90;
  const at: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < COUNT; i++) {
    const far = i % 3 === 0 ? 2.1 : 6.6 + ((i * 0.37) % 1);
    at.push(...ahead(far, i % 3 === 0 ? 1 : 0.6, ((i * 0.618) % 1) * 1.2 - 0.6));
    seed.push((i * 0.6180339) % 1, (i * 0.7548776) % 1, i / COUNT);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("seed", new T.Float32BufferAttribute(seed, 3));
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time, much, high },
      vertexShader: `attribute vec3 seed;uniform float time,much,high;varying float a;void main(){float t=fract(time*(.25+.3*seed.x)+seed.y),on=step(seed.z,much);
 vec3 p=position+vec3(sin(seed.x*40.+t*5.)*.5*t,t*(1.+1.4*seed.y),cos(seed.y*50.+t*4.)*.5*t);a=on*(1.-t)*smoothstep(0.,.06,t);
 vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=on*high*.012*projectionMatrix[1][1]/max(.2,-v.z)*(1.-.5*t);gl_Position=projectionMatrix*v;}`,
      fragmentShader:
        "varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.66,.25)*a*pow(max(0.,1.-r),1.5)*2.,1.);}",
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  return m;
}

/**
 * What jumps from one blow of the hammer: thin sparks that fly out from under its rim, fall and die, and the light of that
 * moment. `at` is where, and `born` is when.
 */
export function burst(time: T.IUniform<number>) {
  const COUNT = 64;
  const g = new T.BufferGeometry();
  // Each spark is a thin strip from where it is now to where it was a moment ago. The last strip is the light.
  const seed: number[] = [];
  const corner: number[] = [];
  const index: number[] = [];
  const any = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
  for (let i = 0; i <= COUNT; i++) {
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      seed.push(any(i * 3), any(i * 3 + 1), any(i * 3 + 2), i < COUNT ? 0 : 1);
      corner.push(x, y);
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  }
  g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array((COUNT + 1) * 12), 3));
  g.setAttribute("seed", new T.Float32BufferAttribute(seed, 4));
  g.setAttribute("corner", new T.Float32BufferAttribute(corner, 2));
  g.setIndex(index);
  const u = { time, at: { value: new T.Vector3() }, born: { value: -9 } };
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: u,
      vertexShader: `attribute vec4 seed;attribute vec2 corner;uniform float time,born;uniform vec3 at;varying float a,big;varying vec2 q;
vec3 path(float s){float r=seed.y*6.2832;vec3 o=vec3(cos(r),0.,sin(r));float up=.12+1.25*seed.z*seed.z;vec3 way=normalize(o+vec3(0.,up,0.))*(2.6+5.2*seed.x);
 return at+o*.07+way*(1.-exp(-s*3.4))/3.4-vec3(0.,3.4*s*s,0.);}
void main(){float s=time-born;big=seed.w;q=corner;
 if(big>.5){a=step(0.,s)*exp(-s*13.)*step(s,.5);vec4 v=viewMatrix*vec4(at,1.);v.xy+=vec2(corner.x,corner.y*2.-1.)*.95*step(.004,a);v.z+=.35;gl_Position=projectionMatrix*v;q.y=q.y*2.-1.;return;}
 float t=s/(.16+.34*seed.x*seed.z+.1*seed.y);a=step(0.,s)*pow(max(0.,1.-t),.7);
 vec4 v=viewMatrix*vec4(path(s),1.),w=viewMatrix*vec4(path(max(0.,s-.034)),1.);vec2 d=v.xy-w.xy;d=normalize(d+vec2(1e-5,0.));
 vec4 p=mix(w,v,corner.y);p.xy+=vec2(-d.y,d.x)*corner.x*(.0026+.0024*seed.z)*step(.001,a);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying float a,big;varying vec2 q;void main(){
 if(big>.5){float r=length(q);float ray=max(exp(-abs(q.x)*46.)*max(0.,1.-abs(q.y)*2.6),exp(-abs(q.y)*46.)*max(0.,1.-abs(q.x)*2.));
  gl_FragColor=vec4((vec3(1.,.55,.2)*.5*pow(max(0.,1.-r),2.2)+vec3(1.,.8,.45)*1.6*exp(-r*r*130.)+vec3(1.,.86,.6)*ray*.7)*a,1.);return;}
 float w=1.-abs(q.x);gl_FragColor=vec4(mix(vec3(1.,.42,.1),vec3(1.,.93,.7),q.y*a)*(.25+q.y)*w*a*2.6,1.);}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return { mesh, at: u.at, born: u.born };
}

/** Daylight that falls through the hole in the roof onto the giant: a soft cone, and slow dust in it. */
export function daylight(time: T.IUniform<number>) {
  const [x, y, z] = SKYLIGHT;
  const high = y + 5;
  const g = new T.CylinderGeometry(2.6, 5.4, high, 40, 1, true).translate(0, high / 2, 0);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { time },
      vertexShader:
        "varying vec3 p,n;varying vec2 q;void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: `precision highp float;varying vec3 p,n;varying vec2 q;uniform float time;${NOISE}
void main(){float side=abs(dot(normalize(cameraPosition-p),normalize(n)));vec2 r=vec2(cos(q.x*6.2832),sin(q.x*6.2832));float ray=.62+.38*vn(r*4.+20.)+.16*vn(r*11.+vec2(40.,40.+time*.05));
 float a=pow(side,2.1)*smoothstep(0.,.42,q.y)*.17*ray;gl_FragColor=vec4(vec3(.55,.68,.98)*a,1.);}`,
    }),
  );
  mesh.position.set(x, 0, z);
  mesh.renderOrder = 4;
  return mesh;
}

/** Thin smoke over the chimney. */
export function smoke(time: T.IUniform<number>, heat: T.IUniform<number>) {
  const g = new T.PlaneGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time, heat, at: { value: new T.Vector3(FURNACE.x, 4.7, FURNACE.z) } },
      vertexShader:
        "uniform vec3 at;varying vec2 q;void main(){q=uv;vec2 d=normalize(cameraPosition.xz-at.xz+1e-4);float w=mix(.9,2.6,uv.y);vec3 p=at+vec3(d.y*position.x*w,position.y*5.4,-d.x*position.x*w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader: `precision highp float;varying vec2 q;uniform float time,heat;${NOISE}
void main(){float x=(q.x-.5)*2.,t=time*.22;x+=(fbm(vec2(q.y*1.6-t,2.))-.5)*1.1*q.y;float f=fbm(vec2(x*1.5+3.,q.y*3.-t*3.));
 float a=smoothstep(.85,.1,abs(x))*smoothstep(0.,.12,q.y)*smoothstep(1.,.35,q.y)*smoothstep(.3,.72,f);gl_FragColor=vec4(.56,.52,.62,a*(.2+.22*heat));}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/** The molten metal: how far it has run down the channel, and how full the mould is, both from 0 to 1. */
export function molten(time: T.IUniform<number>) {
  const run = { value: 0 };
  const full = { value: 0 };
  const heat = { value: 1 };
  // The bed that it runs in: how far from the furnace, how high, and half how wide.
  const bed: [number, number, number][] = [
    [1.5, 0.76, 0.5],
    [2.3, 0.755, 0.42],
    [3.0, 0.75, 0.22],
    [3.56, 0.66, 0.2],
    [3.66, 0.56, 0.24],
    [4.4, 0.55, 0.25],
    [6.05, 0.54, 0.25],
    [6.42, 0.52, 0.24],
  ];
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const [far, y, half] of bed)
    for (const s of [-1, 1]) {
      at.push(...ahead(far, y, s * half));
      uv.push(s, far);
    }
  for (let i = 0; i < bed.length - 1; i++) {
    const n = i * 2;
    index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  // The mould: a square that rises.
  const n = at.length / 3;
  for (const [a, b] of [
    [-0.79, -0.79],
    [0.79, -0.79],
    [0.79, 0.79],
    [-0.79, 0.79],
  ] as const) {
    at.push(...ahead(7.15 + b, 0.41, a));
    uv.push(a + 10, 7.15 + b);
  }
  index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      uniforms: { time, run, full, heat },
      vertexShader:
        "varying vec2 q;uniform float full;void main(){q=uv;vec3 p=position;if(uv.x>5.)p.y+=full*.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
      fragmentShader: `precision highp float;varying vec2 q;uniform float time,run,full,heat;${NOISE}
void main(){bool pool=q.x>5.;float x=pool?q.x-10.:q.x;float to=mix(1.45,6.5,run);
 if(pool?full<.004:q.y>to+.12*vn(vec2(x*3.,time*2.)))discard;
 float s=time*(pool?.12:.9);float f=fbm(vec2(x*(pool?2.2:1.3),q.y*2.4-s))*.7+fbm(vec2(x*4.-s*.4,q.y*5.-s*1.7))*.3;
 float rim=pool?max(abs(x),abs(q.y-7.15))/.79:abs(x);float hot=clamp(.35+f*.95-.42*pow(rim,3.),0.,1.);
 vec3 c=mix(vec3(.78,.2,.03),vec3(1.,.5,.1),smoothstep(.18,.5,hot));c=mix(c,vec3(1.,.86,.42),smoothstep(.5,.9,hot));
 vec3 cool=vec3(.46,.27,.12)*(.7+.6*f);c=mix(cool,c,heat);gl_FragColor=vec4(c,1.);}`,
    }),
  );
  mesh.frustumCulled = false;
  return { mesh, run, full, heat };
}
