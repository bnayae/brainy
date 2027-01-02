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

/** Where one piece of the meadow ends and the next begins. */
const PIECES = [0, -9, -18, -1e9];
/** The meadow with the path, up to the top of the mountain. */
export function ground(part: Part, tex: Record<string, T.Texture>, now: Hour, orchard: Orchard) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(part.xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(part.uv, 2));
  g.setIndex(new T.BufferAttribute(part.index, 1));
  g.computeVertexNormals();
  // In pieces along the way, so that what is behind isn't drawn.
  const pieces = PIECES.map((to, i) => {
    const from = PIECES[i - 1] ?? 1e9;
    const mine: number[] = [];
    const box = new T.Box3();
    const v = new T.Vector3();
    for (let k = 0; k < part.index.length; k += 3) {
      const three = [0, 1, 2].map((j) => part.index[k + j] ?? 0);
      const z = three.reduce((sum, q) => sum + (part.xyz[q * 3 + 2] ?? 0), 0) / 3;
      if (z > from || z <= to) continue;
      mine.push(...three);
      for (const q of three) box.expandByPoint(v.fromArray(part.xyz, q * 3));
    }
    const piece = new T.BufferGeometry();
    for (const name of ["position", "uv", "normal"]) piece.setAttribute(name, g.getAttribute(name));
    piece.setIndex(mine);
    piece.boundingSphere = box.getBoundingSphere(new T.Sphere());
    return piece;
  });
  const { from, wide, metres } = LAWN;
  const m = paint(
    now,
    `vec2 p=vP.xz;vec3 s=shades(p);open=s.rg;float far=distance(vP,cameraPosition);
 // the lawn is mirrored from tile to tile, and two sizes of it lie over one another, so that no pattern shows
 vec2 q=abs(mod(p/${f(metres)},2.)-1.),r=abs(mod(p.yx/${f(metres * 2.7)}+.37,2.)-1.);
 vec3 lawn=mix(texture2D(grass,vec2(${from.map(f)})+q*vec2(${wide.map(f)})).rgb,texture2D(grass,vec2(${from.map(f)})+r*vec2(${wide.map(f)})).rgb,.42);
 lawn*=mix(vec3(1.25,1.22,.92),vec3(1.62,1.42,.84),smoothstep(.3,.7,vn(p*.22)))*(.86+.28*vn(p*.9+3.));
 vec2 st=p/vec2(2.3,1.556);vec3 stone=texture2D(paving,st).rgb*vec3(1.34,1.20,1.0)*(.86+.24*vn(p*.6));
 float way=smoothstep(.34,.62,s.b+(dot(stone,vec3(.33))-.42)*.55);
 c=mix(lawn,stone,way);
 // soil and moss along its rim
 c*=1.-.30*smoothstep(.05,.45,s.b)*(1.-way);
 // the shade has an edge, as one paints it
 float torn=(vn(p*3.1)-.5)*.16+(vn(p*11.)-.5)*.08;open.x=mix(open.x,mix(.18,1.,smoothstep(.47,.53,open.x+torn)),.72);
 // the lawn in two tones, which lie along the slope, and short strokes of a pen over it
 vec2 slope=normalize(n.xz+vec2(.02,.05)),q_=vec2(dot(p,slope),dot(p,vec2(-slope.y,slope.x)));
 float two=smoothstep(.48,.53,vn(q_*vec2(.55,.28)+5.)*.65+vn(q_*vec2(1.7,.9))*.35);
 c=mix(c,c*mix(vec3(.66,.80,.86),vec3(1.10,1.06,.92),two),(1.-way)*.85);
 float size=1.+floor(max(0.,log2(far/7.))),fine=exp2(1.-size);
 vec2 h_=q_*fine;float pen=smoothstep(.74,.80,vn(vec2(h_.x*2.2,h_.y*26.)+size*7.))*smoothstep(.50,.62,vn(h_*1.9+9.))*(1.-way)*.55;
 // a line along the rim of the path, and one where a hill ends
 float rim=s.b+(dot(stone,vec3(.33))-.42)*.55,w_=max(.05,fwidth(rim)*1.3);
 float seen=dot(n,normalize(cameraPosition-vP)),end=smoothstep(1.,.35,seen/max(1e-4,fwidth(seen)*2.2+.012))*smoothstep(6.,12.,far);
 ink=max(max(pen,.8*smoothstep(w_,w_*.4,abs(rim-.47))*smoothstep(40.,18.,far)),end);`,
    {
      after: "c=mix(c,vec3(.050,.055,.085),ink*.8);",
      uniforms: { ...shaded(tex), grass: { value: tex.grass }, paving: { value: tex.paving } },
      head: `uniform sampler2D grass,paving;float ink;${shades(orchard)}`,
    },
  );
  return pieces.map((piece) => new T.Mesh(piece, m));
}

/** From where the panorama was painted. It goes along with whoever looks, as all that is so far away. */
export function sky(tex: Record<string, T.Texture>, now: Hour) {
  const dome = new T.Mesh(
    new T.SphereGeometry(360, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        ...now,
        noon: { value: tex.noon },
        dark: { value: tex.night },
        late: { value: tex.dusk },
        lines: { value: tex.lines },
      },
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      // The front takes more of the picture than the back: 60 degrees to each side are .42 of it.
      // The lines are soft in their picture, and are cut here, so that they are as thin from close by.
      fragmentShader: `precision highp float;varying vec3 d;uniform sampler2D noon,dark,late,lines;uniform float night,dusk;
void main(){vec3 n=normalize(d);float a=degrees(atan(n.x,-n.z)),b=abs(a),u=b<60.?b/60.*.42:.42+(b-60.)/120.*.58;
 float e=degrees(asin(n.y)),v=clamp((e+8.)/44.,.004,.996);vec2 q=vec2(.5+.5*sign(a)*u,v);
 vec3 c=mix(mix(textureLod(noon,q,0.).rgb,textureLod(late,q,0.).rgb,dusk),textureLod(dark,q,0.).rgb,night);
 c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.72,.86,1.3),.38*night);
 float l=textureLod(lines,q,0.).r;c=mix(c,mix(vec3(.10,.075,.15),vec3(.015,.02,.06),night),.85*smoothstep(.40,.56,l));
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
