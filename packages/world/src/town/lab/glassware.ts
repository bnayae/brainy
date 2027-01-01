// Tubes, flasks and measuring glasses. Each is a line turned round its middle; all the glass of a street is one mesh, and all that is in it another.
// The liquid gives light of its own and has bubbles in it. The glass over it is clear: it only has edges, and the light of the evening on it.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Glassware, LabUniforms, Three } from "./data";

export type Line = [wide: number, high: number][];
/** From below to above, as [how wide, how high], for a thing as wide as r and as high as h */
export const LINE: Record<Glassware[0], (r: number, h: number) => Line> = {
  tube: (r, h) => [
    ...Array.from({ length: 5 }, (_, i): Line[0] => [
      Math.sin((i / 4) * (Math.PI / 2)) * r,
      r - Math.cos((i / 4) * (Math.PI / 2)) * r,
    ]),
    [r, h * 0.5],
    [r, h - 0.16],
    [r * 1.09, h - 0.08],
    [r * 1.09, h],
  ],
  jar: (r, h) => [
    [0, 0.02],
    [r * 0.9, 0.02],
    [r, 0.12],
    [r, h * 0.62],
    [r * 0.86, h * 0.78],
    [r * 0.42, h * 0.9],
    [r * 0.42, h],
  ],
  beaker: (r, h) => [
    [0, 0.03],
    [r * 0.93, 0.03],
    [r, 0.24],
    [r, h * 0.5],
    [r, h - 0.35],
    [r * 1.07, h],
  ],
  cone: (r, h) => [
    [0, 0.03],
    [r * 0.92, 0.03],
    [r, 0.2],
    [r * 0.66, h * 0.38],
    [r * 0.3, h * 0.74],
    [r * 0.3, h * 0.94],
    [r * 0.38, h],
  ],
  flask: (r, h) => {
    const mid = r * 1.02,
      top = Math.asin(0.27);
    return [
      ...Array.from({ length: 15 }, (_, i): Line[0] => {
        const a = (i / 14) * (Math.PI - top);
        return [Math.sin(a) * r, mid - Math.cos(a) * r];
      }),
      [r * 0.27, h * 0.86],
      [r * 0.27, h * 0.96],
      [r * 0.33, h],
    ];
  },
};
export const wideAt = (L: Line, y: number) => {
  for (let i = 1; i < L.length; i++) {
    const [[r0, y0], [r1, y1]] = [L[i - 1] ?? [0, 0], L[i] ?? [0, 0]];
    if (y1 >= y) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1);
  }
  return L.at(-1)?.[0] ?? 0;
};
const NOISE = `float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}`;
export const VERT = `attribute vec3 tint;attribute vec4 at;varying vec3 vN,vE,vP,c;varying vec4 a;void main(){c=tint;a=at;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-p.xyz);vP=position;gl_Position=projectionMatrix*p;}`;

const far = (mist: Three) =>
  `vec3 far(vec3 c){float d=distance(vP,cameraPosition);return mix(c,vec3(${mist.join(",")}),(1.-exp(-max(0.,d-16.)*.0075))*.8);}`;
/** What is in the glass: it gives light of its own, and bubbles go up in it. */
export const liquid = (
  mist: Three,
) => `uniform float time,low;varying vec3 vN,vE,vP,c;varying vec4 a;${NOISE}${far(mist)}
 void main(){if(vP.y<low)discard;vec3 n=normalize(vN),e=normalize(vE);if(dot(n,e)<0.)n=-n;float k=dot(n,e),down=(a.w-vP.y)/a.z,flat_=step(vP.y,a.w+.01)*step(a.w-.004,vP.y);
 vec2 s=normalize(cameraPosition.xz-a.xy);float u=dot(vP.xz-a.xy,vec2(-s.y,s.x))/a.z;
 // light from the middle, deeper at its edge and below, with slow clouds in it
  float w=vn(vec2(u*2.2+a.x*3.,vP.y*1.1/a.z-time*.10))*.6+vn(vec2(u*5.,vP.y*2.6/a.z+time*.13+a.y))*.4;
  vec3 x=c*(.42+.62*k*k+.34*w)+c*c*.35*exp(-down*down*.8);
  x+=mix(c,vec3(1.),.55)*smoothstep(.10,.0,down)*.55;
  // bubbles go up, each in a column of its own
  for(int i=0;i<2;i++){float q=i==0?5.:8.,v=i==0?.32:.21;vec2 p=vec2(u*q+a.x*7.,(vP.y-time*v)*q/a.z*.8),I=floor(p),f=fract(p)-.5;float h=hash(I+float(i)*17.);f+=(vec2(hash(I+3.),hash(I+9.))-.5)*.5;float r=.10+.16*hash(I+5.),d=length(f);
   x+=step(.62,h)*(mix(c,vec3(1.),.7)*(smoothstep(r,r-.04,d)*.16+smoothstep(.05,.0,abs(d-r))*.40)+vec3(.8)*smoothstep(.06,.02,length(f-vec2(-.3,.35)*r)))*k*smoothstep(.0,.3,down);}
  if(flat_>.5)x=mix(c,vec3(1.),.36)*(.72+.3*w);
  x=mix(x,c*.16,smoothstep(.30,.04,k)*.55*(1.-flat_));gl_FragColor=vec4(far(x),1.);}`;
/** The glass itself. */
export const clearGlass = (
  mist: Three,
) => `uniform float low;varying vec3 vN,vE,vP,c;varying vec4 a;${far(mist)}
 void main(){if(vP.y<low)discard;vec3 n=normalize(vN),e=normalize(vE);float back=step(dot(n,e),0.);if(back>.5)n=-n;float k=dot(n,e),rim=pow(1.-k,3.2),ink=smoothstep(.17,.05,k);
 // the sky at one side, a window at the other, both as long as the glass
  float s=smoothstep(.10,.0,abs(n.x+.56))*.62+smoothstep(.035,.0,abs(n.x+.36))*.30+smoothstep(.05,.0,abs(n.x-.70))*.42,up=smoothstep(.2,.9,n.y);
  float top=smoothstep(.16,.02,a.w-vP.y);vec3 x=vec3(.62,.72,.98)*rim*.52+vec3(.93,.96,1.)*s*(1.-back)+vec3(.50,.55,.86)*up*.22+vec3(.80,.88,1.)*top*.42;
  float A=.06+rim*.30+s*.40*(1.-back)+top*.25;x=mix(x,vec3(.09,.09,.17),ink*.62);A=mix(A,.72,ink);x*=mix(1.,.55,back);A*=mix(1.,.6,back);
  gl_FragColor=vec4(mix(x,far(x)*A,.35),A);}`;

/** `mist` is the colour of the far air, and `round` how many sides a big flask has. */
export function glassware({
  list,
  time,
  low,
  mist,
  round,
}: Pick<LabUniforms, "time" | "low"> & { list: readonly Glassware[]; mist: Three; round: number }) {
  const glass: T.BufferGeometry[] = [];
  const full: T.BufferGeometry[] = [];
  const put = (
    to: T.BufferGeometry[],
    L: Line,
    [, x, y, z, r, h, colour, much = 0]: Glassware,
    open: boolean,
  ) => {
    const g = new T.LatheGeometry(
        L.map(([a, b]) => new T.Vector2(Math.max(a, 0.001), b)),
        r > 1.4 ? round : r > 0.6 ? 20 : 14, // a thin tube needs fewer sides than a big flask
      ).translate(x, y, z),
      n = g.getAttribute("position").count;
    g.deleteAttribute("uv");
    g.setAttribute("tint", new T.Float32BufferAttribute(Array<Three>(n).fill(colour).flat(), 3));
    // the middle of the thing, its width, and how high the liquid stands
    g.setAttribute(
      "at",
      new T.Float32BufferAttribute(
        Array<number[]>(n)
          .fill([x, z, r, open ? y + h : y + h * much])
          .flat(),
        4,
      ),
    );
    to.push(g);
  };
  for (const q of list) {
    const [kind, , , , r, h, , much] = q,
      L = LINE[kind](r, h);
    put(glass, L, q, true);
    if (much) {
      const top = h * much,
        I = L.filter(([, b]) => b < top - 0.02).map(([a, b]): Line[0] => [a * 0.94, b + 0.05]);
      put(full, [...I, [wideAt(L, top) * 0.94, top], [0, top + 0.001]], q, false);
    }
  }
  const inside = full.length
    ? new T.Mesh(
        mergeGeometries(full),
        new T.ShaderMaterial({
          uniforms: { time, low },
          side: T.DoubleSide,
          vertexShader: VERT,
          fragmentShader: liquid(mist),
        }),
      )
    : null;
  const clear = new T.Mesh(
    mergeGeometries(glass),
    new T.ShaderMaterial({
      uniforms: { low },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: VERT,
      fragmentShader: clearGlass(mist),
    }),
  );
  clear.renderOrder = 4;
  return { inside, clear };
}
