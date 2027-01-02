import { dir } from "@brainy/language";
import * as T from "three";
import { lettering } from "../street/marks";
import type { Rings } from "../town/live";
import { RING, spots } from "./place";

/** What is drawn in a circle: lines of a picture that is 24 by 24. */
export interface Sign {
  id: string;
  lines: string;
  /** The word under it, when one chooses. */
  word?: string;
  /** The word comes only once someone stands there. */
  near?: boolean;
}
const SIZE = 256;
/** How wide the picture of a short word is. */
const WORD = 256;
const PLATE = 1.7;
const INK = "#4a3115";
const FONT = '"Rubik Variable", "Rubik", sans-serif';

function drawn(lines: string) {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.scale(SIZE / 24, SIZE / 24);
  x.lineWidth = 2.1;
  x.lineCap = x.lineJoin = "round";
  x.strokeStyle = INK;
  x.stroke(new Path2D(lines));
  return picture(c);
}
function worded(word: string) {
  const c = document.createElement("canvas");
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.font = `600 46px ${FONT}`;
  // As wide as its words, so that none is squeezed.
  [c.width, c.height] = [Math.max(WORD, Math.ceil(x.measureText(word).width) + 60), 96];
  x.direction = dir;
  const w = c.width;
  lettering(x, word, [w / 2, 48, w - 6, 92], 46, { back: "#0b1220", text: "#ffffff", font: FONT }, 600);
  return picture(c);
}
function picture(c: HTMLCanvasElement) {
  const t = new T.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = T.NoColorSpace;
  return t;
}

/** Three stones in the paving, each with a rim of brass and a sign cut into it. The one that someone stands in shines. */
export class Plates implements Rings {
  readonly group = new T.Group();
  next = -1;
  #time = 0;
  #signs = new Map<string, T.Texture>();
  #words = new Map<string, T.Texture>();
  readonly #stone = new T.PlaneGeometry(2 * PLATE, 2 * PLATE).rotateX(-Math.PI / 2);
  readonly #under = new T.PlaneGeometry(1, 96 / 256);
  readonly #all;

  constructor() {
    this.#all = spots.map(() => {
      const u = {
        sign: { value: null as T.Texture | null },
        lit: { value: 0 },
        call: { value: 0 },
        has: { value: 0 },
        pop: { value: 1 },
      };
      const stone = new T.Mesh(
        this.#stone,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          uniforms: u,
          vertexShader:
            "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: `varying vec2 q;uniform sampler2D sign;uniform float lit,call,has,pop;
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+1.,vec2(12.9,78.2))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
 void main(){float r=length(q),w=fwidth(r),on=max(lit,call*.55);
  // the stone, a little lighter than the paving
  vec3 c=vec3(.84,.78,.66)*(.93+.10*vn(q*3.)+.06*vn(q*11.));
  float rim=smoothstep(.86-w,.86+w,r),line=smoothstep(w*1.2+.012,0.,abs(r-.86))+smoothstep(w*1.2+.012,0.,abs(r-.985));
  vec3 brass=mix(vec3(.52,.38,.14),vec3(.86,.70,.36),.5+.5*sin(atan(q.y,q.x)*2.+2.4));c=mix(c,brass,rim);c=mix(c,vec3(.22,.15,.07),clamp(line,0.,1.)*.85);
  vec2 s=q*.62/max(pop,.01)+.5;float in_=step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.);
  float ink=texture2D(sign,vec2(s.x,1.-s.y)).a*in_*has,cut=texture2D(sign,vec2(s.x,1.-s.y)+vec2(.006,-.010)).a*in_*has;
  c=mix(c,vec3(.97,.93,.82),clamp(cut-ink,0.,1.)*.8);c=mix(c,vec3(.27,.18,.08),ink*.94);
  c=mix(c,mix(c*1.12+vec3(.16,.11,0.),vec3(1.,.93,.66),.45*(1.-ink)),on);
  c=mix(c,vec3(1.,.95,.72),(rim+clamp(line,0.,1.)*.4)*on*.85);
  float a=smoothstep(1.+w,1.-w,r),out_=smoothstep(${PLATE.toFixed(2)},1.,r)*(1.-a),glow=out_*out_*on;
  // its soft shade on the paving
  float shade=smoothstep(1.14,1.,r)*(1.-a)*.34*(1.-on);
  gl_FragColor=vec4(mix(mix(vec3(.12,.08,.04),vec3(1.,.86,.48),step(.001,glow)),c,a),max(a,max(glow*.75,shade)));}`.replaceAll(
            "out_",
            "beyond",
          ),
        }),
      );
      stone.scale.setScalar(RING);
      stone.renderOrder = 1;
      const word = new T.Mesh(
        this.#under,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          // Over the shoes of whoever stands there, or they hide half of it just when it is read.
          depthTest: false,
          uniforms: { map: { value: null as T.Texture | null }, show: { value: 0 } },
          vertexShader:
            "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*p;}",
          fragmentShader:
            "varying vec2 q;uniform sampler2D map;uniform float show;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
        }),
      );
      word.scale.setScalar(1.12);
      word.renderOrder = 7;
      word.visible = false;
      this.group.add(stone, word);
      return { stone, word, u, lit: 0, sign: null as Sign | null, since: 1 };
    });
  }
  /** What is in the circles now. Null: nothing, and it is only a stone. */
  show(signs: readonly (Sign | null)[]) {
    this.#all.forEach((o, i) => {
      const s = signs[i] ?? null;
      if (s?.id !== o.sign?.id) o.since = -0.12 * i;
      o.sign = s;
      o.u.has.value = s ? 1 : 0;
      o.word.visible = !!s?.word;
      if (!s) return;
      const map = this.#signs.get(s.lines) ?? drawn(s.lines);
      this.#signs.set(s.lines, map);
      o.u.sign.value = map;
      if (!s.word) return;
      const word = this.#words.get(s.word) ?? worded(s.word);
      this.#words.set(s.word, word);
      (o.word.material.uniforms.map as T.IUniform).value = word;
      o.word.scale.x = (o.word.scale.y * (word.image as HTMLCanvasElement).width) / WORD;
    });
  }
  /** They were chosen already: the light stays in them. */
  done: readonly boolean[] = [];
  wake() {}
  step(dt: number, inside: number, calm: boolean) {
    this.#time += dt;
    this.#all.forEach((o, i) => {
      const spot = spots[i];
      if (!spot) return;
      o.stone.position.set(spot.x, 0.014, spot.z);
      o.word.position.set(spot.x, 0.1, spot.z + RING + 0.24);
      const to = i === inside ? 1 : this.done[i] ? 0.45 : 0;
      o.lit = calm ? to : o.lit + (to - o.lit) * (1 - Math.exp(-dt * 10));
      o.u.lit.value = o.lit;
      // What was put into it comes with a small jump, one after the other.
      o.since += dt;
      const k = calm ? 1 : Math.min(1, Math.max(0, o.since / 0.42));
      o.u.pop.value = k * (1 + 0.55 * Math.sin(k * Math.PI));
      const show = o.word.material.uniforms.show as T.IUniform<number>;
      const told = o.sign?.near ? Number(i === inside) : k;
      show.value = calm ? told : show.value + (told - show.value) * (1 - Math.exp(-dt * 9));
      o.u.call.value =
        i === this.next && i !== inside ? (calm ? 0.8 : 0.5 + 0.5 * Math.sin(this.#time * 4)) : 0;
    });
  }
  dispose() {
    for (const t of [...this.#signs.values(), ...this.#words.values()]) t.dispose();
    this.#stone.dispose();
    this.#under.dispose();
    for (const { stone, word } of this.#all) {
      stone.material.dispose();
      word.material.dispose();
    }
  }
}
