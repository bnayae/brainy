import {
  AdditiveBlending,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import type { Evening } from "./folk";

/** x, height, z, how wide, red, green, blue, and how strong. */
export type Soft = [number, number, number, number, number, number, number, number];
const NOISE = `float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`;

/** Small pictures that always look at the camera: light around a lamp (`glow`), or a puff of dust. Each may move. */
export function soft(list: readonly Soft[], glow: boolean) {
  const plane = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = plane.index;
  for (const k of ["position", "uv"]) g.setAttribute(k, plane.getAttribute(k));
  const at = new InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => l.slice(0, 4))), 4);
  const tint = new InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => l.slice(4))), 4);
  g.setAttribute("spot", at);
  g.setAttribute("tint", tint);
  const time = { value: 0 };
  const m = new ShaderMaterial({
    uniforms: { time },
    vertexShader: `attribute vec4 spot,tint;varying vec2 vU;varying vec4 vT;varying float vI,vH;void main(){vU=uv*2.-1.;vH=spot.y+position.y*spot.w;vT=tint;vI=float(gl_InstanceID);vec4 v=viewMatrix*vec4(spot.xyz,1.);v.xy+=position.xy*spot.w;${glow ? "v.z+=.12;" : ""}gl_Position=projectionMatrix*v;}`,
    fragmentShader: glow
      ? "precision highp float;varying vec2 vU;varying vec4 vT;varying float vI;void main(){float d=length(vU),a=pow(max(0.,1.-d),2.2);gl_FragColor=vec4(vT.rgb*a*vT.a,1.);}"
      : `precision highp float;varying vec2 vU;varying vec4 vT;varying float vI,vH;uniform float time;${NOISE}void main(){float d=length(vU),n=vn(vU*2.3+vI*7.+time*.12)*.6+vn(vU*5.1+vI*3.-time*.1)*.4,a=smoothstep(.30,.46,(1.-d)*.9+(n-.5)*.75),l=smoothstep(.35,.60,n+vU.y*.22);gl_FragColor=vec4(vT.rgb*mix(.86,1.1,l),a*vT.a*(1.-d*.5)*smoothstep(0.,.55,vH));}`,
    transparent: true,
    depthWrite: false,
    blending: glow ? AdditiveBlending : NormalBlending,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = glow ? 3 : 2;
  return {
    mesh,
    time,
    move(i: number, x: number, y: number, z: number, wide = at.getW(i), strong = tint.getW(i)) {
      at.setXYZW(i, x, y, z, wide);
      tint.setW(i, strong);
      at.needsUpdate = true;
      tint.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      m.dispose();
      plane.dispose();
    },
  };
}

/** What one sees through the hole in the wall: a street outside, in the dust, that the gang has painted its sign on. */
export function outside(air: Evening) {
  const g = new PlaneGeometry(21.2, 8.5).translate(5.6, 4.25, 0);
  const m = new ShaderMaterial({
    uniforms: { mist: air.mist },
    vertexShader:
      "varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}",
    fragmentShader: `precision highp float;varying vec2 vP;${NOISE}
float box(vec2 p,vec2 c,vec2 r){vec2 d=abs(p-c)-r;return max(d.x,d.y);}
void main(){vec2 p=vP;float px=fwidth(p.x)+1e-4,n=vn(p*.9)*.6+vn(p*2.6)*.4;vec3 c=mix(vec3(.63,.74,.78),vec3(.78,.83,.82),smoothstep(3.,10.,p.y+n*2.));
// Houses far away, and then the wall across the street, broken on top.
float h=box(p,vec2(7.5,2.5),vec2(3.,5.6));c=mix(c,vec3(.56,.65,.70),smoothstep(px,-px,h));
float top=6.1+(vn(vec2(p.x*1.4,2.))-.5)*1.1+(vn(vec2(p.x*5.,7.))-.5)*.35-smoothstep(-3.,4.5,p.x)*1.9;float w=max(p.y-top,abs(p.x+2.)-7.);
vec3 a=mix(vec3(.46,.48,.52),vec3(.57,.58,.60),n);vec2 b=vec2(p.x/.9+mod(floor(p.y/.42),2.)*.5,p.y/.42);vec2 f=abs(fract(b)-.5);a=mix(a,vec3(.37,.38,.44),smoothstep(.455,.49,max(f.x+.03,f.y))*.5*step(.42,vn(floor(b)*.7)));
a=mix(a,vec3(.70,.70,.69),smoothstep(.16,.06,abs(p.y-top+.12))*.7);
// The sign: three golden balls, and the paint that ran down.
for(int i=0;i<3;i++){vec2 o=p-vec2(-2.7+float(i)*.92,3.75+float(i)*.30);float q=length(o)-.40+(vn(p*6.)-.5)*.07,r=max(abs(o.x-(float(i)-1.)*.12)-.055,max(o.y,-o.y-1.2-float(i)*.25));a=mix(a,vec3(.86,.67,.25),smoothstep(px+.02,-px-.02,min(q,r))*.9);}
float e=abs(vn(p*vec2(.8,1.1)+30.)-.5);a=mix(a,vec3(.27,.27,.34),smoothstep(.016,.006,e)*.8);
c=mix(c,a,smoothstep(px,-px,w));c=mix(c,vec3(.22,.22,.30),smoothstep(.05+px,.05-px,abs(w))*.75);
c=mix(c,vec3(.80,.70,.64),smoothstep(3.6,.2,p.y+(n-.5)*2.4)*.8);gl_FragColor=vec4(c,smoothstep(.0,.5,p.y+(n-.5)*.5));}`,
    transparent: true,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = -1;
  const group = new Group().add(mesh);
  return {
    group,
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}
