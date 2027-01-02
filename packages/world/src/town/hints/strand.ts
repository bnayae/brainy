import * as T from "three";
import { chance } from "../../ways/kit";
import type { MakeHint } from "./hint";

/** The strand of DNA beside the heart, before it: where its words hang, and the foot of the strand itself. */
const AT = [-6.3, 4.6, -28.7] as const;
const FOOT = [-6.3, 1.9, -30.5] as const;
const TALL = 5.2;
const MANY = 26;

/** The four letters as lines: A, T, C and G, in a square from -1 to 1. */
const LETTERS = `float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h);}
float bow(vec2 p){float a=atan(p.y,p.x);return abs(a)<.72?min(length(p-.62*vec2(.752,.659)),length(p-.62*vec2(.752,-.659))):abs(length(p)-.62);}
float letter(vec2 p,float k){if(k<.5)return min(min(seg(p,vec2(-.46,-.62),vec2(0.,.62)),seg(p,vec2(.46,-.62),vec2(0.,.62))),seg(p,vec2(-.28,-.18),vec2(.28,-.18)));
 if(k<1.5)return min(seg(p,vec2(-.48,.60),vec2(.48,.60)),seg(p,vec2(0.,.60),vec2(0.,-.62)));
 if(k<2.5)return bow(p);return min(bow(p),min(seg(p,vec2(.10,-.04),vec2(.50,-.04)),seg(p,vec2(.50,-.04),vec2(.47,-.41))));}`;

/** To the living garden with its laboratory: the letters of the strand come off it and rise, each in its own colour. */
export const make: MakeHint = ({ kit }) => {
  const near = { value: 0 };
  const time = { value: 0 };
  const high = { value: 1000 };
  const own = new Float32Array(MANY * 4);
  for (let i = 0; i < MANY; i++) own.set([chance(i), chance(i, 2), chance(i, 3), i % 4], i * 4);
  const all = new T.BufferGeometry();
  all.setAttribute("position", new T.BufferAttribute(new Float32Array(MANY * 3), 3));
  all.setAttribute("own", new T.BufferAttribute(own, 4));
  const letters = new T.Points(
    all,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { near, time, high },
      vertexShader: `attribute vec4 own;uniform float near,time,high;varying float vK,vA;void main(){float l=fract(own.x+time*(.05+.04*own.y)),a=own.z*6.2831853+l*2.4,r=1.05+.75*l;vec4 p=modelViewMatrix*vec4(cos(a)*r,${TALL.toFixed(1)}*l,sin(a)*r,1.);vK=own.w;vA=smoothstep(0.,.14,l)*smoothstep(1.,.72,l)*smoothstep(own.y*.5,own.y*.5+.5,near);gl_PointSize=high*projectionMatrix[1][1]*.5*(.34+.14*own.y)*step(.01,vA)/max(.1,-p.z);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying float vK,vA;${LETTERS}void main(){vec2 q=vec2(gl_PointCoord.x*2.-1.,1.-gl_PointCoord.y*2.);float d=letter(q*1.12,vK),w=fwidth(q.x)*1.2,on=smoothstep(.13+w,.13-w,d),rim=smoothstep(.25+w,.25-w,d);if(rim<.01)discard;
 vec3 c=vK<.5?vec3(.94,.42,.34):vK<1.5?vec3(.97,.76,.30):vK<2.5?vec3(.42,.80,.50):vec3(.46,.66,.98);gl_FragColor=vec4(mix(vec3(.07,.05,.08),c,on),vA*max(on,rim*.8));}`,
    }),
  );
  letters.position.set(...FOOT);
  letters.frustumCulled = false;
  letters.renderOrder = 7;
  const group = new T.Group().add(letters);
  return {
    group,
    at: new T.Vector3(...AT),
    low: 3.6,
    wide: 1.5,
    wakes: [9, 5.5],
    step(now) {
      near.value = now.near;
      time.value = now.t;
      high.value = now.pixels;
      group.visible = now.near > 0.01;
      kit.time.value = now.t;
    },
  };
};
