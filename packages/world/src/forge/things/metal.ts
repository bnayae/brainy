import * as T from "three";

/** The colours that the things of the forge are painted in, as in the drawing of them. */
export const TONES = {
  electrum: [0.91, 0.84, 0.59],
  gold: [0.886, 0.643, 0.173],
  silver: [0.84, 0.86, 0.9],
  bronze: [0.76, 0.47, 0.26],
  /** With much tin in it bronze is paler, and with little it is as red as copper. */
  bell: [0.775, 0.585, 0.36],
  /** With a third as much tin as copper it is nearly white. */
  mirror: [0.79, 0.745, 0.64],
  brass: [0.885, 0.69, 0.27],
  /** Brass with a lot of zinc in it. */
  zinc: [0.86, 0.85, 0.76],
  copper: [0.8, 0.45, 0.3],
  tin: [0.78, 0.77, 0.72],
  glass: [0.204, 0.337, 0.627],
} as const satisfies Record<string, readonly [number, number, number]>;

/**
 * Metal as the forge is painted: a few soft tones, a light from above, and the fire on the side that looks at it. `n` is
 * where the metal faces, as whoever looks sees it: x to the right, y up, z to the eye. `grain` is a brush stroke, from -1 to 1.
 */
export const METAL = `
float ease(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
vec3 metal(vec3 n,vec3 base,float polish,float grain){
 vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
 float tone=.40+.32*ease(-.5,.6,n.y)+.16*ease(-.9,.5,n.x+.3*n.z);
 tone-=((1.-ease(-.55,-.05,r.y))*.30+ease(.30,.55,r.y)*(1.-ease(.6,.95,r.y))*.20)*polish;
 tone+=.035*grain;float q=tone*7.,step_=floor(q)+ease(.5-fwidth(q),.5+fwidth(q),fract(q));tone=.45*tone+.55*step_/7.;
 vec3 c=base*tone*1.42;c=c*(1.-.22*(1.-tone))+vec3(.345,.235,.408)*.22*(1.-tone);
 float hi=ease(.80,.93,dot(r,vec3(.30,.72,.62)))*.85+ease(.90,.97,dot(r,vec3(-.62,.30,.72)))*.45;
 c=mix(c,vec3(1.,.965,.84),min(1.,hi)*polish);
 float rim=ease(.42,.98,1.-n.z)*ease(-.35,.5,-n.x*.9+.15-n.y*.1);
 return clamp(mix(c,vec3(1.,.588,.235),.75*rim),0.,1.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y)*2.-1.;}
`;
export const LINE = "vec3(.133,.063,.086)";

/**
 * A thing that was turned on a wheel: `line` goes from its middle down to its foot, as how far out and how high. Its rings
 * stand close where it bends and far apart where it is straight, so that a few of them show it as it is. `even`: how much
 * of them go to its length all the same, for what is bent later.
 */
export function turned(line: readonly (readonly [number, number])[], round = 64, along = 36, even = 0.35) {
  const far = [0];
  line.forEach(([r, y], i) => {
    const was = line[i - 1];
    if (was) far.push((far[i - 1] ?? 0) + Math.hypot(r - was[0], y - was[1]));
  });
  const long = far.at(-1) ?? 1;
  const on = (t: number, k: 0 | 1) => {
    const i = Math.max(
      1,
      far.findIndex((f) => f >= t),
    );
    const [a, b] = [far[i - 1] ?? 0, far[i] ?? 1];
    const [p, q] = [line[i - 1]?.[k] ?? 0, line[i]?.[k] ?? 0];
    return p + ((q - p) * (t - a)) / (b - a || 1);
  };
  // A little rounder than the line itself, as if it was polished.
  const near = long / 70;
  const smooth = (t: number, k: 0 | 1) => {
    let [sum, all] = [0, 0];
    for (let i = -3; i <= 3; i++) {
      const w = Math.exp((-i * i) / 3);
      sum += w * on(Math.min(long, Math.max(0, t + i * near)), k);
      all += w;
    }
    return sum / all;
  };
  const [at, normal, index]: number[][] = [[], [], []] as [number[], number[], number[]];
  const e = long / 400;
  const goes = (t: number) =>
    [smooth(t + e, 0) - smooth(t - e, 0), smooth(t + e, 1) - smooth(t - e, 1)] as const;
  // How much it bent until there.
  const fine = 300;
  const bent = [0];
  for (let i = 1; i <= fine; i++) {
    const [[ar, ay], [br, by]] = [goes(((i - 1) / fine) * long), goes((i / fine) * long)];
    bent.push((bent[i - 1] ?? 0) + Math.abs(Math.atan2(ar * by - ay * br, ar * br + ay * by)));
  }
  const cost = (i: number) => (even * i) / fine + ((1 - even) * (bent[i] ?? 0)) / (bent[fine] || 1);
  let i = 0;
  for (let j = 0; j <= along; j++) {
    while (i < fine && cost(i + 1) < j / along) i++;
    const more = (j / along - cost(i)) / (cost(i + 1) - cost(i) || 1);
    const t = j === along ? long : ((i + more) / fine) * long;
    const [r, y] = [j === 0 ? 0 : smooth(t, 0), smooth(t, 1)];
    const [dr, dy] = goes(t);
    const size = Math.hypot(dr, dy) || 1;
    for (let i = 0; i <= round; i++) {
      const a = (i / round) * 2 * Math.PI;
      at.push(r * Math.sin(a), y, r * Math.cos(a));
      normal.push((-dy / size) * Math.sin(a), dr / size, (-dy / size) * Math.cos(a));
      if (i === round || j === along) continue;
      const p = j * (round + 1) + i;
      index.push(p, p + round + 1, p + 1, p + 1, p + round + 1, p + round + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}
