import { Color, type IUniform, Mesh, type Object3D, ShaderMaterial } from "three";

/** The colours that the file of a character came with, as they are seen: what is measured against when they change. */
export interface Own {
  skin: string;
  /** How light the drawing of the iris and of the hair is on the whole, from 0 to 1. */
  iris: number;
  hair: number;
}
/** What one can change on a character without another file: three colours, each with how much of it there is. */
export interface Hues {
  skin: Color;
  iris: Color;
  hair: Color;
}

const LUMA = "vec3(.3,.59,.11)";
/** Every shade that is painted stays one: only what it is a shade of becomes another colour. */
const ONTO = `vec3 onto(vec3 c,vec3 a,vec3 b){float l=dot(c,${LUMA})/dot(a,${LUMA});return b*mix(vec3(l),c/a,.45);}`;
const skin = "c.rgb=mix(c.rgb,onto(c.rgb,ownSkin,toSkin),skinMuch);";
/** The neck is in one piece with the clothes, so there only what has the colour of skin changes. */
const neck =
  "{vec3 p=c.rgb/(max(c.r,max(c.g,c.b))+.0001),g=ownSkin/max(ownSkin.r,max(ownSkin.g,ownSkin.b));c.rgb=mix(c.rgb,onto(c.rgb,ownSkin,toSkin),skinMuch*(1.-smoothstep(.1,.2,distance(p,g))));}";
const hair = `c.rgb=mix(c.rgb,toHair*mix(.16,1.,clamp(pow(dot(c.rgb,${LUMA})/ownHair,.8),0.,1.35)),hairMuch);`;
/** The white of the eye has hardly any colour, and the iris has. */
const iris = `{float M=max(c.r,max(c.g,c.b)),N=min(c.r,min(c.g,c.b)),l=dot(c.rgb,${LUMA});float k=smoothstep(.28,.5,(M-N)/(M+.0001))*smoothstep(.004,.02,M);c.rgb=mix(c.rgb,toIris*mix(.12,1.,clamp(pow(l/ownIris,.6),0.,1.3)),k*irisMuch);}`;

/**
 * Lets the colours of a body change. Asked for before it is drawn for the first time. What comes back is changed while
 * it lives: a colour, and how much of it there is instead of the one of its drawing.
 */
export function colours(body: Object3D, own: Own) {
  const color = (hex: string) => ({ value: new Color(hex) });
  const all = {
    ownSkin: color(own.skin),
    toSkin: color(own.skin),
    skinMuch: { value: 0 },
    ownHair: { value: own.hair },
    toHair: color("#ffffff"),
    hairMuch: { value: 0 },
    ownIris: { value: own.iris },
    toIris: color("#ffffff"),
    irisMuch: { value: 0 },
  } satisfies Record<string, IUniform>;
  const head = `uniform vec3 ownSkin,toSkin,toHair,toIris;uniform float skinMuch,ownHair,hairMuch,ownIris,irisMuch;\n${ONTO}\n`;
  body.traverse((o) => {
    if (!(o instanceof Mesh) || !(o.material instanceof ShaderMaterial)) return;
    const { material: m, name } = o;
    if (/line/.test(name) || !m.uniforms.map) return;
    const [before, code] = /^eye/.test(name)
      ? ["c.rgb = mix(c.rgb, lidColor", iris]
      : ["vec3 n = normalize(vNormal)", /^skin/.test(name) ? skin : /^hair/.test(name) ? hair : neck];
    if (!/^(eye|skin|hair|plain|toon)/.test(name)) return;
    // Another material for another program: nobody else wears this one.
    m.fragmentShader = head + m.fragmentShader.replace(before, `${code}\n  ${before}`);
    Object.assign(m.uniforms, all);
    m.needsUpdate = true;
  });
  return all;
}
