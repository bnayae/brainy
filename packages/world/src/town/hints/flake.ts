import * as T from "three";
import { chance } from "../../ways/kit";
import type { MakeHint } from "./hint";

/** Before the log house at the snowy end of the street. */
const AT = [-7.6, 3.1, -9.6] as const;
const LARGE = 1.18;
const SNOW = 110;
const TOP = 6.4;

/**
 * Six arms, all alike: a main one with smaller ones on both sides, and a plate in the middle. Water freezes in rings of
 * six, so a flake never has another number of them.
 */
const FLAKE = `float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h);}
float hexa(vec2 p,float r){p=abs(p);return max(p.x*.8660254+p.y*.5,p.y)-r;}
float flake(vec2 p,float g){float a=abs(mod(atan(p.y,p.x)+.5235988,1.0471976)-.5235988);vec2 s=vec2(cos(a),sin(a))*length(p);float d=seg(s,vec2(0.),vec2(.9*g,0.))-mix(.030,.013,s.x);
 for(int i=0;i<5;i++){float x=.30+.125*float(i),L=(i==0?.15:.27-.045*float(i))*smoothstep(x,x+.25,g*1.05);vec2 c=vec2(x,0.),u=vec2(.5,.8660254);d=min(d,seg(s,c,c+u*L+1e-4)-.0125);if(i==1||i==2){vec2 m=c+u*L*.58;d=min(d,seg(s,m,m+vec2(L*.34+1e-4,0.))-.009);}}
 d=min(d,hexa((s-vec2(.9*g,0.)).yx,.036));d=min(d,abs(hexa(p.yx,.205*min(1.,g*2.)))-.013);return min(d,abs(hexa(p.yx,.105*min(1.,g*2.)))-.008);}`;

/** To the chemistry: snow comes down, and one flake of it grows until one sees how it is made. */
export const make: MakeHint = ({ kit }) => {
  const [x, y, z] = AT;
  const near = { value: 0 };
  const big = kit.pane(
    new T.PlaneGeometry(2, 2),
    `void main(){float u=.08+.1*sin(time*.5),c=cos(u),s=sin(u),g=smoothstep(.1,1.,near);vec2 q=vO.xy,p=mat2(c,-s,s,c)*q;float d=flake(p,g),w=fwidth(d);
 float in_=smoothstep(w,-w,d),line=smoothstep(.019+w,.019,d),halo=exp(-max(d,0.)*9.),plate=smoothstep(w,-w,hexa(p.yx,.205*min(1.,g*2.)));vec2 e=vec2(dFdx(d),dFdy(d))/max(w,1e-5);float lit=.5+.5*dot(normalize(e+1e-5),normalize(vec2(-.6,.8)));
 vec4 o=vec4(vec3(.05,.14,.34),halo*.42*(1.-smoothstep(.9,1.,length(q))));o=mix(o,vec4(vec3(.62,.86,1.),.5),plate*.8);o=mix(o,vec4(.06,.16,.38,.92),line);o=mix(o,vec4(mix(vec3(.55,.80,1.),vec3(1.),smoothstep(.2,.8,lit)),.97),in_);o.a*=smoothstep(.05,.3,near);gl_FragColor=o;}`.replace(
      "void main",
      `${FLAKE}void main`,
    ),
    { near },
    {
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 vP,vO,vN;varying vec2 vU;void main(){vO=position;vU=uv;vP=vN=position;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*${LARGE};gl_Position=projectionMatrix*p;}`,
    },
  );
  big.position.set(x, y, z);
  big.renderOrder = 9;
  const own = new Float32Array(SNOW * 4);
  for (let i = 0; i < SNOW; i++) own.set([chance(i), chance(i, 2), chance(i, 3), chance(i, 4)], i * 4);
  const all = new T.BufferGeometry();
  all.setAttribute("position", new T.BufferAttribute(new Float32Array(SNOW * 3), 3));
  all.setAttribute("own", new T.BufferAttribute(own, 4));
  const time = { value: 0 };
  const high = { value: 1000 };
  const snow = new T.Points(
    all,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { near, time, high },
      vertexShader: `attribute vec4 own;uniform float near,time,high;void main(){float l=fract(own.x+time*(.07+.05*own.y)),r=.6+2.9*sqrt(own.z),a=own.w*6.2831853;vec4 p=modelViewMatrix*vec4(sin(a)*r+.2*sin(time+own.x*40.),${TOP}*(1.-l),cos(a)*r,1.);gl_PointSize=2.*high*projectionMatrix[1][1]*.5*(.022+.035*own.y*own.y)*smoothstep(0.,.6,near)*min(1.,l*8.)/max(.1,-p.z);gl_Position=projectionMatrix*p;}`,
      fragmentShader:
        "void main(){vec2 q=gl_PointCoord*2.-1.;float s=.72+.28*cos(atan(q.y,q.x)*6.),o=smoothstep(s,s-.25,length(q));if(o<.01)discard;gl_FragColor=vec4(.97,.99,1.,o*.92);}",
    }),
  );
  snow.position.set(x, 0, z);
  snow.renderOrder = 8;
  snow.frustumCulled = false;
  const group = new T.Group();
  group.add(big, snow);
  return {
    group,
    at: new T.Vector3(x, y, z),
    low: 1.1,
    wide: 1.15,
    wakes: [7.6, 5.6],
    step(now) {
      near.value = now.near;
      time.value = kit.time.value = now.t;
      high.value = now.pixels;
      group.visible = now.near > 0;
    },
  };
};
