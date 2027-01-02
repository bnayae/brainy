import * as T from "three";
import { V } from "../town/light";

/** Where in the sheet of clouds each of them is: from left to right and from top to bottom, 0 to 1. */
export type Box = [u0: number, v0: number, u1: number, v1: number];
export const ease = (a: number, b: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

interface Card {
  /** Which white one, and which dark one it turns into. */
  white: number;
  dark: number;
  /** From the middle of the cloud, in its own width, and its width next to that. */
  at: [x: number, y: number, z: number];
  wide: number;
  flip?: boolean;
  /** When it comes while the cloud gathers, or while it turns dark. */
  born: [from: number, to: number];
  storm?: boolean;
}
// First small puffs, then the one cloud that they become. In the storm more of them come, all around it.
const CARDS: Card[] = [
  { white: 6, dark: 7, at: [-0.52, 0.03, -0.1], wide: 0.95, flip: true, born: [0.1, 0.9], storm: true },
  { white: 6, dark: 7, at: [0.55, 0.06, -0.08], wide: 1.05, born: [0, 0.8], storm: true },
  { white: 6, dark: 7, at: [0.12, 0.2, -0.12], wide: 1.15, flip: true, born: [0.2, 1], storm: true },
  { white: 1, dark: 7, at: [0.02, 0.02, -0.02], wide: 0.42, born: [0, 0.3] },
  { white: 0, dark: 7, at: [-0.22, -0.03, -0.01], wide: 0.34, born: [0.12, 0.42] },
  { white: 3, dark: 7, at: [0.24, -0.02, -0.01], wide: 0.36, born: [0.2, 0.52] },
  { white: 4, dark: 7, at: [0.03, 0.11, -0.03], wide: 0.34, born: [0.3, 0.6] },
  { white: 6, dark: 7, at: [0, 0, 0], wide: 1, born: [0.5, 1] },
  { white: 6, dark: 7, at: [-0.34, -0.1, 0.05], wide: 0.62, born: [0.1, 0.8], storm: true },
  { white: 6, dark: 7, at: [0.3, -0.11, 0.06], wide: 0.7, flip: true, born: [0.2, 0.9], storm: true },
];

/** A cloud of painted parts at different depths. It gathers, grows dark and heavy, and thins out again. */
export class Cloud {
  readonly group = new T.Group();
  readonly at = new T.Vector3();
  /** How wide it is, in metres. */
  size = 30;
  /** From nothing to a whole cloud, how dark and heavy it is, and how thin: a cloud that won't last. */
  grown = 0;
  storm = 0;
  thin = 0;
  #cards: { card: Card; m: T.Mesh<T.PlaneGeometry, T.ShaderMaterial> }[];
  #plane = new T.PlaneGeometry(1, 1);

  constructor(map: T.Texture | undefined, boxes: readonly Box[], aspect: number, time: T.IUniform<number>) {
    const box = (i: number) => new T.Vector4(...(boxes[i] ?? [0, 0, 1, 1]));
    this.#cards = CARDS.map((card, i) => {
      const [u0, v0, u1, v1] = boxes[card.white] ?? [0, 0, 1, 1];
      const m = new T.Mesh(
        this.#plane,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.CustomBlending,
          blendSrc: T.OneFactor,
          blendDst: T.OneMinusSrcAlphaFactor,
          uniforms: {
            map: { value: map },
            time,
            a: { value: box(card.white) },
            b: { value: box(card.dark) },
            show: { value: 0 },
            dark: { value: 0 },
            thin: { value: 0 },
            flip: { value: card.flip ? 1 : 0 },
            own: { value: i * 1.7 },
          },
          vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 q;uniform sampler2D map;uniform vec4 a,b;uniform float time,show,dark,thin,flip,own;
 void main(){vec2 p=vec2(mix(q.x,1.-q.x,flip),1.-q.y);
  // it is never quite still: its edge boils slowly
  p+=vec2(sin(p.y*9.+time*.35+own),cos(p.x*11.-time*.3+own))*.006*smoothstep(0.,.25,p.y);
  vec4 w=texture2D(map,vec2(mix(a.x,a.z,p.x),1.-mix(a.y,a.w,p.y))),d=texture2D(map,vec2(mix(b.x,b.z,p.x),1.-mix(b.y,b.w,p.y)));
  w.rgb*=w.a;d.rgb*=d.a;vec4 c=mix(w,d,dark*.86);c.rgb*=mix(vec3(1.),vec3(.97,.95,1.04)*(1.20-.38*p.y),dark);
  float gone=show*mix(1.,.42,thin);gl_FragColor=c*gone;}`,
        }),
      );
      // How high it is next to its width.
      m.userData.high = ((v1 - v0) * aspect) / (u1 - u0);
      m.renderOrder = 3;
      m.frustumCulled = false;
      this.group.add(m);
      return { card, m };
    });
  }
  step(eye: T.Vector3) {
    this.group.visible = this.grown > 0.01;
    this.group.position.copy(this.at);
    // It faces the eye, but never lies down.
    this.group.rotation.y = Math.atan2(eye.x - this.at.x, eye.z - this.at.z);
    for (const { card, m } of this.#cards) {
      const k = ease(...card.born, card.storm ? this.storm : this.grown);
      m.visible = k > 0.004;
      const [x, y, z] = card.at;
      const wide = this.size * card.wide * (0.6 + 0.4 * k);
      m.position.set(x * this.size, y * this.size, z * this.size);
      m.scale.set(wide, wide * (m.userData.high as number), 1);
      const u = m.material.uniforms as Record<"show" | "dark" | "thin", T.IUniform<number>>;
      u.show.value = k;
      u.dark.value = card.storm ? 0.25 + 0.75 * this.storm : this.storm;
      u.thin.value = this.thin;
    }
  }
  dispose() {
    this.#plane.dispose();
    for (const { m } of this.#cards) m.material.dispose();
  }
}

/** The rain: thin streaks that fall all the time, inside of a box under the cloud. */
export function falling(time: T.IUniform<number>, count = 620) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  // The same rain every time: no luck in it.
  const own = Float32Array.from(
    { length: count * 4 },
    (_, i) => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1,
  );
  g.setAttribute("own", new T.InstancedBufferAttribute(own.map(Math.abs), 4));
  const u = {
    time,
    much: { value: 0 },
    /** How steeply one looks up to the cloud. */
    up: { value: 0.3 },
    /** Its middle, and how far it reaches. */
    at: { value: new T.Vector3() },
    size: { value: new T.Vector3(1, 1, 1) },
    /** From how near to the eye it is clear air, and from where it is all there. */
    near: { value: new T.Vector2(4, 9) },
  };
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: u,
      vertexShader: `attribute vec4 own;uniform float time,much,up;uniform vec2 near;uniform vec3 at,size;varying float k,v;
 void main(){float fast=13.+7.*own.w;vec3 p=at+vec3(own.x-.5,0.,own.z-.5)*size;float h=min(size.y,cameraPosition.y-at.y+up*distance(p.xz,cameraPosition.xz));
  float y=h-mod(own.y*h+time*fast,h);p.y=at.y+y;p.x+=(y-h)*-.10;
  vec4 e=viewMatrix*vec4(p,1.);float far=-e.z;vec3 way=(viewMatrix*vec4(normalize(vec3(.10,1.,0.)),0.)).xyz;
  e.xyz+=way*position.y*(.7+.9*own.w)*(1.+far*.02);e.x+=position.x*far*.0009;
  v=position.y;k=step(own.w*.7+own.x*.3,much)*smoothstep(0.,.12,y/h)*smoothstep(near.x,near.y,far);gl_Position=projectionMatrix*e;}`,
      fragmentShader:
        "varying float k,v;void main(){gl_FragColor=vec4(.86,.93,1.,.55*k*smoothstep(0.,.35,v)*smoothstep(1.,.8,v));}",
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, u };
}

/** The wind: a few white lines that run, and leave nothing behind. */
export function wind(time: T.IUniform<number>) {
  const N = 48;
  const lines = [
    [0, 0, 1],
    [-0.06, -0.38, 1.12],
    [0.1, -0.72, 0.82],
  ] as const;
  const [one, two, three] = lines.map((l) => V(l));
  const ways = `l==0?${one}:l==1?${two}:${three}`;
  const at: number[] = [];
  const index: number[] = [];
  lines.forEach((_, l) => {
    for (let i = 0; i <= N; i++) for (const s of [-1, 1]) at.push(i / N, s, l);
    for (let i = 0; i < N; i++) {
      const k = l * (N + 1) * 2 + i * 2;
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const u = {
    time,
    /** From 0, before it comes, to 1, when it has gone by. */
    run: { value: 0 },
    from: { value: new T.Vector3() },
    /** How long its way is, and how far apart the lines are. */
    reach: { value: new T.Vector2(1, 1) },
  };
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: u,
      vertexShader: `uniform float time,run;uniform vec3 from;uniform vec2 reach;varying float s,e,o;
 void main(){int l=int(position.z+.5);vec3 w=${ways};
  s=position.x;e=position.y;o=w.x;vec3 p=from+vec3((s*w.z+w.x)*reach.x,w.y*reach.y+sin(s*7.+w.y*5.)*reach.y*.055,0.);
  vec4 v=viewMatrix*vec4(p,1.);v.y+=e*(-v.z)*.0042*sin(3.14159*min(1.,s*1.02));gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform float run;varying float s,e,o;void main(){float h=run*1.9-o-.1,a=smoothstep(h,h-.08,s)*smoothstep(h-.85,h-.35,s);gl_FragColor=vec4(1.,1.,1.,.95*a*smoothstep(1.,.35,abs(e))*smoothstep(0.,.1,s)*smoothstep(1.,.9,s));}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, u };
}
