import * as T from "three";
import type { Part } from "../town/data";
import { type Hour, NOISE, type Orchard, paint } from "./light";

/** Where the lawn is in the painting it is lent from, and how many metres one picture of it is. */
const LAWN = { from: [12 / 1240, 1 - 688 / 698], wide: [586 / 1240, 676 / 698], metres: 3.1 };
const f = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);

/** How much sun and sky reach the ground, and where the path runs: red, green and blue of a small picture each. */
export const shades = ({ box }: Orchard) => {
  const at = ([a, b, c, d]: readonly number[]) =>
    `vec2((p.x-(${f(a ?? 0)}))/${f((b ?? 1) - (a ?? 0))},1.-(p.y-(${f(c ?? 0)}))/${f((d ?? 1) - (c ?? 0))})`;
  return `uniform sampler2D near_,far_;
vec3 shades(vec2 p){vec2 u=${at(box.near)},v=${at(box.far)};vec2 e=min(u,1.-u);float k=smoothstep(0.,.05,min(e.x,e.y));
 vec3 b=texture2D(far_,clamp(v,.002,.998)).rgb;return k>0.?mix(b,texture2D(near_,u).rgb,k):b;}`;
};
export const shaded = (tex: Record<string, T.Texture>) => ({
  near_: { value: tex.near },
  far_: { value: tex.far },
});

/** The meadow with the path, up to the top of the mountain. */
export function ground(part: Part, tex: Record<string, T.Texture>, now: Hour, orchard: Orchard) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(part.xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(part.uv, 2));
  g.setIndex(new T.BufferAttribute(part.index, 1));
  g.computeVertexNormals();
  const { from, wide, metres } = LAWN;
  const m = paint(
    now,
    `vec2 p=vP.xz;vec3 s=shades(p);open=s.rg;
 // the lawn is mirrored from tile to tile, and two sizes of it lie over one another, so that no pattern shows
 vec2 q=abs(mod(p/${f(metres)},2.)-1.),r=abs(mod(p.yx/${f(metres * 2.7)}+.37,2.)-1.);
 vec3 lawn=mix(texture2D(grass,vec2(${from.map(f)})+q*vec2(${wide.map(f)})).rgb,texture2D(grass,vec2(${from.map(f)})+r*vec2(${wide.map(f)})).rgb,.42);
 lawn*=mix(vec3(1.25,1.22,.92),vec3(1.62,1.42,.84),smoothstep(.3,.7,vn(p*.22)))*(.86+.28*vn(p*.9+3.));
 vec2 st=p/vec2(2.3,1.556);vec3 stone=texture2D(paving,st).rgb*vec3(1.34,1.20,1.0)*(.86+.24*vn(p*.6));
 float way=smoothstep(.34,.62,s.b+(dot(stone,vec3(.33))-.42)*.55);
 c=mix(lawn,stone,way);
 // soil and moss along its rim
 c*=1.-.30*smoothstep(.05,.45,s.b)*(1.-way);`,
    {
      uniforms: { ...shaded(tex), grass: { value: tex.grass }, paving: { value: tex.paving } },
      head: `uniform sampler2D grass,paving;${shades(orchard)}`,
    },
  );
  return new T.Mesh(g, m);
}

/** From where the panorama was painted. It goes along with whoever looks, as all that is so far away. */
export function sky(tex: Record<string, T.Texture>, now: Hour) {
  const dome = new T.Mesh(
    new T.SphereGeometry(360, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...now, noon: { value: tex.noon }, dark: { value: tex.night }, late: { value: tex.dusk } },
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      // The front takes more of the picture than the back: 60 degrees to each side are .6 of it.
      fragmentShader: `precision highp float;varying vec3 d;uniform sampler2D noon,dark,late;uniform float night,dusk;
void main(){vec3 n=normalize(d);float a=degrees(atan(n.x,-n.z)),b=abs(a),u=b<60.?b/60.*.6:.6+(b-60.)/120.*.4;
 float e=degrees(asin(n.y)),v=clamp((e+8.)/44.,.004,.996);vec2 q=vec2(.5+.5*sign(a)*u,v);
 vec3 c=mix(mix(textureLod(noon,q,0.).rgb,textureLod(late,q,0.).rgb,dusk),textureLod(dark,q,0.).rgb,night);
 c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.72,.86,1.3),.38*night);
 gl_FragColor=vec4(c*mix(1.,.72,smoothstep(34.,80.,e)),1.);}`,
    }),
  );
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  return dome;
}

/** The moon, which is what the whole street asks about. By day it is pale, and at night it shines. */
export function moon(now: Hour) {
  const m = new T.Mesh(
    new T.PlaneGeometry(4, 4),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...now },
      vertexShader:
        "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `precision highp float;varying vec2 q;uniform float night;${NOISE}
void main(){float r=length(q),w=fwidth(r),disc=smoothstep(1.+w,1.-w,r);vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
 vec2 p=q*(1.+.35*(1.-n.z));float sea=smoothstep(.46,.66,vn(p*1.7+3.)*.6+vn(p*3.6+9.)*.3+vn(p*9.)*.1),pit=vn(p*13.)*.5+vn(p*27.)*.5;
 vec3 c=vec3(1.,.97,.89)*(.93-.20*sea+.10*(pit-.5))*(.80+.20*n.z);
 c=mix(mix(vec3(.50,.62,.86),c,.72),c*1.06,night);
 float halo=exp(-max(0.,r-1.)*2.4)*smoothstep(2.,1.1,r)*mix(.10,.34,night)*(1.-disc);
 gl_FragColor=vec4(mix(vec3(.80,.87,1.),c,step(.001,disc)),max(disc*mix(.90,1.,night),halo));}`,
    }),
  );
  m.renderOrder = -1;
  return m;
}
