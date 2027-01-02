import * as T from "three";
import { block } from "../ways/kit";
import { at, BOARDS, inked, metal, one, outline, part } from "./ink";
import { type Hour, type Orchard, paint } from "./light";

/** Where the water stands, beside the way and across from the tree. It looks at the way. */
export const AT = { x: -3.45, z: -1.9, turn: Math.PI / 2 };
/** How long and deep it is inside, its floor, its rim, and how high the water is in it. */
export const IN = { wide: 2.5, deep: 0.95, floor: 0.46, rim: 1.72, water: 1.4 };
/** The bar over it, which things hang from, and the board at its back, which they stand on. */
export const BAR = 2.86;
export const BOARD = { y: IN.rim + 0.065, z: -0.31 };
const THICK = 0.26;

const chance = (i: number, k = 0) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The stones that it is built of, one by one, in the way in which the walls of the orchard are written down. */
export function masonry(): number[][] {
  const all: number[][] = [];
  const high = 0.23;
  const row = (from: number, to: number, side: number, along: "x" | "z", y: number, k: number) => {
    let x = from;
    for (let i = 0; x < to - 0.02; i++) {
      const long = Math.min(to - x, 0.3 + 0.24 * chance(i, k));
      const end = to - x - long < 0.16 ? to - x : long;
      const at = along === "x" ? [x + end / 2, side] : [side, x + end / 2];
      const [a = 0, b = 0] = at;
      // Turned like the whole of it: to the right there is away from us here.
      all.push([AT.x + b, y + high / 2, AT.z - a, end - 0.012, high * (0.95 + 0.07 * chance(i, k + 5)), THICK * (0.94 + 0.12 * chance(i, k + 9)), along === "x" ? AT.turn : 0, Math.floor(chance(i, k + 3) * 3)]); // biome-ignore format: in a line
      x += end;
    }
  };
  const [w, d] = [IN.wide / 2, IN.deep / 2];
  for (let j = 0; j < 7.5; j++) {
    const y = j * high;
    if (y < IN.floor - 0.02) row(-w - THICK, w + THICK, d + 0.02, "x", y, 10 + j);
    // Nobody gets behind it, so of its back there is only what shows over the water.
    if (y > 1.3) row(-w - THICK, w + THICK, -d - THICK / 2, "x", y, 30 + j);
    for (const s of [-1, 1]) row(-d, d + 0.14, s * (w + THICK / 2), "z", y, 50 + j * 2 + s);
  }
  return all;
}
/** Is this piece of the big tree between the way and the water, and low? */
const between = ({ hero }: Orchard, [x = 0, y = 0, z = 0]: readonly number[]) =>
  hero[2] + z > -3.15 && hero[0] + x < 4.2 && y < 4.3;
/** No blade of grass grows into it. */
export const cleared = (o: Orchard): Orchard => ({
  ...o,
  stones: [...o.stones, ...masonry()],
  // Nothing of the big tree across from it hangs before the eye of whoever looks at it from there.
  bundles: { ...o.bundles, hero: o.bundles.hero.filter((c) => !between(o, c)) },
  apples: { ...o.apples, hero: o.apples.hero.filter((c) => !between(o, c)) },
  // The tree behind it stands a little further away, so that no leaf hangs into it.
  trees: o.trees.map((t) =>
    Math.hypot((t[0] ?? 0) + 6.8, (t[2] ?? 0) + 3.2) < 0.1 ? [-8.1, ...t.slice(1)] : t,
  ),
  // From under the branch two lamps stood right behind what falls there, so they are further to the side.
  lamps: o.lamps.map(([x, y, z]) => (x < -2.7 ? (z > -15 ? [-4.3, 0.03, z] : [-6.4, 2.3, z]) : [x, y, z])),
  grass: o.grass.filter(
    ([x, , z]) =>
      (Math.abs(x - AT.x) > 0.85 || Math.abs(z - AT.z) > 1.75) &&
      // Nor between the rails of the cart (cart.ts).
      (Math.abs(x + 3.7) > 0.45 || Math.abs(z + 10.3) > 1.7),
  ),
});

/** It turns its back to the sun, and the bright way lights it from before: so much of that light is on what stands here. */
export const BOUNCE = "n=normalize(n+sun*.85+vec3(.25,0.,0.));";
/** With the place in the thing itself, which a grain follows. */
export const OWN =
  "varying vec2 vU;varying vec3 vP,vN,vO;void main(){vU=uv;vO=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}";
const own = { vertex: OWN, head: "varying vec3 vO;" };

/** What falls in at once: where, how long ago in seconds, and how hard. */
export type Hits = T.IUniform<T.Vector3[]>;

/** All that stays where it is: the water with its walls inside, the bar over it, and the board at its back. */
export function basin(now: Hour) {
  const group = new T.Group();
  const hits: Hits = { value: [new T.Vector3(0, 99, 0), new T.Vector3(0, 99, 0)] };
  const put = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, order = 0) => {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  const { wide, deep, floor, rim, water } = IN;
  const w = wide / 2;
  // Inside: the light of the waves runs over its back, and small stones lie on its floor.
  const back = paint(
    now,
    `float d=clamp((${water.toFixed(2)}-vP.y)/${(water - floor).toFixed(2)},0.,1.);c=mix(vec3(.34,.66,.74),vec3(.12,.38,.50),d);
 vec2 q=vO.xy*3.2;float a=vn(q+vec2(time*.35,time*.2)),b=vn(q*1.7-vec2(time*.3,-time*.25));c+=vec3(.50,.72,.70)*smoothstep(.74,.86,1.-abs(a-b)*3.2)*.26*(1.-.7*d);
 c=mix(c,vec3(.60,.56,.48),step(0.,vP.y-${water.toFixed(2)})*.8);n=vec3(0.,.6,.8);open=vec2(.75,.9);`,
    own,
  );
  put(new T.PlaneGeometry(wide, rim - floor), back, 0, (rim + floor) / 2, -deep / 2 + 0.035);
  const bed = paint(
    now,
    `vec2 q=vO.xy*13.,i=floor(q);float near=9.;vec2 who=vec2(0.);for(int k=0;k<9;k++){vec2 o=i+vec2(float(k%3)-1.,float(k/3)-1.);vec2 p=o+.5+.42*(vec2(hash(o),hash(o+7.3))-.5)*2.;float l=length(q-p);if(l<near){near=l;who=o;}}
 float t=hash(who+3.);c=mix(vec3(.46,.42,.36),t>.6?vec3(.84,.76,.62):vec3(.56,.60,.62),hash(who));c*=(1.-.85*smoothstep(.40,.47,near))*vec3(.72,.92,.95);`,
    own,
  );
  put(new T.PlaneGeometry(wide, deep), bed, 0, floor, 0).rotation.x = -Math.PI / 2;
  // Two bars of brass hold the glass.
  const frame = (g: T.BufferGeometry, code: string, line: number) =>
    put(g, inked(now, code), 0, 0, 0).add(outline(g, line));
  const bar = (y: number, z: number) =>
    part(at(new T.CylinderGeometry(0.02, 0.02, wide, 8).rotateZ(Math.PI / 2), 0, y, z));
  frame(one([bar(rim, deep / 2), bar(floor + 0.01, deep / 2)]), metal(".30,.17,.09", ".93,.64,.30"), 0.008);
  const post = (s: number) =>
    part(at(block(0.1, BAR - rim, 0.1, 0.02), s * (w + 0.13), (BAR + rim) / 2, -0.02), 1, 5 + s);
  frame(
    one([
      post(-1),
      post(1),
      part(at(block(wide + 0.62, 0.12, 0.12, 0.025), 0, BAR, -0.02), 0, 2),
      part(at(block(wide + 0.3, 0.06, 0.34, 0.015), 0, BOARD.y - 0.03, BOARD.z), 0, 8),
    ]),
    BOARDS,
    0.013,
  );

  const clear = { transparent: true, depthWrite: false } as const;
  const ripple = `float rise(vec2 p){float h=.5*(vn(p*3.1+vec2(time*.5,time*.3))+vn(p*6.3-vec2(time*.4,time*.55)))-.5;for(int i=0;i<2;i++){float t=hits[i].y,l=distance(p,vec2(hits[i].x,0.1));h+=hits[i].z*sin(l*26.-t*13.)*exp(-l*2.1-t*1.5)*smoothstep(0.,.15,t*1.1-l*.55+.1);}return h;}`;
  const face = paint(
    now,
    `vec2 p=vO.xy;float e=.02,h=rise(p);n=normalize(vec3(-(rise(p+vec2(e,0.))-h)/e*.10,1.,(rise(p+vec2(0.,e))-h)/e*.10));
 vec3 v=normalize(cameraPosition-vP);float k=pow(1.-max(0.,dot(v,n)),3.);c=mix(vec3(.20,.56,.68),vec3(.72,.86,.98),clamp(k*1.3+.10+.5*h,0.,1.));solid=.50+.35*k;
 solid=max(solid,.95*smoothstep(${(deep / 2 - 0.022).toFixed(3)},${(deep / 2 - 0.008).toFixed(3)},-p.y));c=mix(c,vec3(.95,1.05,1.1),smoothstep(${(deep / 2 - 0.022).toFixed(3)},${(deep / 2 - 0.008).toFixed(3)},-p.y));`,
    {
      ...own,
      ...clear,
      head: `varying vec3 vO;uniform vec3 hits[2];${ripple}`,
      uniforms: { hits },
      after: "c+=vec3(1.,.95,.85)*pow(max(0.,dot(n,normalize(v+sun))),90.)*.9*(1.-night);",
    },
  );
  put(new T.PlaneGeometry(wide, deep, 1, 1), face, 0, water, 0, 4).rotation.x = -Math.PI / 2;
  const glass = paint(
    now,
    `float d=clamp((${water.toFixed(2)}-vP.y)/${(water - floor).toFixed(2)},0.,1.);c=mix(vec3(.46,.82,.90),vec3(.16,.50,.64),d);solid=.16+.16*d;
 float s=(1.-smoothstep(.0,.10,abs(fract((vO.x+vO.y*.55)*.42+.18)-.5)-.34));c=mix(c,vec3(1.),.35*s);solid+=.05*s;n=vec3(0.,.7,.7);`,
    { ...own, ...clear },
  );
  put(new T.PlaneGeometry(wide, water - floor), glass, 0, (water + floor) / 2, deep / 2 - 0.005, 5);
  group.position.set(AT.x, 0, AT.z);
  group.rotation.y = AT.turn;
  return { group, hits };
}
