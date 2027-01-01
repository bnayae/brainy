// Makes the yard of chalk behind the board of the café: its ground, where one walks, and its gates. All that stands in it is
// drawn by the app (src/town/math, src/ways/chalk.ts), and its two pictures come from yard.py.
//
//   node packages/world/model/yard.mjs
import { save } from "./place-file.mjs";

const { spots } = await import("../src/ways/spots.ts");
const assets = new URL("../assets/town/", import.meta.url).pathname;
/** The light of each door on the slate before it, as in chalk.ts. */
const GLOWS = {
  times: "#ffb45e",
  geometry: "#ff9a6b",
  harbour: "#7fd0e8",
  fractions: "#ffc46b",
  square: "#ffd0a0",
};
const n = (v) => (Number.isInteger(v) ? `${v}.` : `${Math.round(v * 1e4) / 1e4}`);
const rgb = (c) => [1, 3, 5].map((i) => n(Number.parseInt(c.slice(i, i + 2), 16) / 255)).join(",");
const gates = Object.entries(spots.math).map(([to, { x, z, turn }]) => ({
  to,
  x,
  z,
  turn,
  stops: { boxes: [], solids: [] },
}));
const lit = gates.map(({ to, x, z, turn }) => {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return `{vec2 d=u-vec2(${n(x)},${n(z)});float q=dot(d,vec2(${n(s)},${n(c)})),a=dot(d,vec2(${n(c)},${n(-s)}));c+=vec3(${rgb(GLOWS[to])})*smoothstep(0.,.25,q)*exp(-q*.62)*exp(-pow(a/(1.05+.28*max(0.,q)),4.))*(.62+.3*smear);}`;
});
// Slates of three metres with smears of chalk on them, and what yard.py drew. Far away all of it is lost in the dark.
const paint = `float far=length(u-vec2(0.,-1.2)),smear=vn(u*.35+vn(u*.6)*2.)*.62+vn(u*.9+3.)*.3+vn(u*vec2(2.2,.5))*.2;
vec3 c=mix(vec3(.065,.100,.118),vec3(.165,.215,.235),smoothstep(.25,.95,smear));
vec2 tl=abs(fract(u/3.+.5)-.5)*3.;float seam=min(1.5-tl.x,1.5-tl.y);c*=1.-.35*smoothstep(.02,0.,seam);c+=vec3(.05,.06,.065)*smoothstep(0.,.03,seam-.02)*smoothstep(.06,.02,seam);
vec2 k=(u-vec2(0.,-1.2))/30.+.5;k.y=1.-k.y;float ink=texture2D(map,k).r*step(far,14.9);ink*=smoothstep(.12,.55,vn(u*46.)*.65+vn(u*120.)*.5)*mix(1.,.25,smoothstep(8.,15.,far));c=mix(c,vec3(.93,.95,.92),ink*.92);
${lit.join("\n")}
c*=1.-smoothstep(12.,34.,far);c=mix(vec3(.030,.048,.060),c,smoothstep(40.,12.,far));`;
const place = {
  boxes: {},
  cards: [],
  numbers: [],
  cables: [],
  lamps: [],
  lights: [],
  mood: {
    day: true,
    mist: [0.03, 0.048, 0.06],
    shade: [1.08, 1.08, 1.08],
    dark: [1, 1, 1],
    warm: [1, 1, 1],
    top: [0.085, 0.118, 0.135],
    tall: 90,
  },
  start: [0, 4.6, 0],
  walk: { room: [-6.6, 6.6, -12.4, 12.6], posts: [], boxes: [], solids: [], raised: [], arches: [] },
  floor: { paint, map: "chalk", dry: true, side: 160 },
  gates,
  hole: { middle: 2, reach: Array(48).fill(1) },
};
console.log(`place.bin: ${save(`${assets}math/place.bin`, { place, parts: [], rest: {} })} bytes`);
