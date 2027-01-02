/**
 * Where everything of the electric street stands, in metres. The street is straight at the circuit, and then it bends to the left.
 * Only numbers, so that packages/world/model/electric.mjs builds the place from the same ones.
 */

/** From the middle of the street to the houses, and to the kerb on each side. */
export const HALF = 5.6;
export const KERB = 3.6;
/** How high the pavement is. */
export const RISE = 0.13;
const BEND = 0.0135;
const TURNS = -8;
/** The middle of the street. */
export const mid = (z: number) => -(Math.max(0, TURNS - z) ** 2) * BEND;
/** The same for the graphics card: `dx` is how far `u` is from the middle, across the street. */
export const MID = `float bz=max(0.,${TURNS.toFixed(1)}-u.y),md=-bz*bz*${BEND},dx=(u.x-md)/sqrt(1.+bz*bz*${(4 * BEND * BEND).toFixed(6)});`;

/** The front of the concrete wall, and from where to where it goes along the street. */
export const WALL = { x: -5.47, from: 11.08, painted: 2.94, to: -5.2, high: 4.7 } as const;
/** The circuit on it: how high, and how far along the street. The battery is where it begins, and the switch is across from it. */
export const CIRCUIT = {
  x: WALL.x + 0.06,
  low: 1.15,
  high: 3.35,
  battery: { z: 1.5, y: 2.25, gap: 0.13 },
  lamp: { z: -0.3, r: 0.34 },
  switch: { z: -2.1, low: 1.25, high: 1.95 },
} as const;
/** Where one stands to work the switch. */
export const STAND = { x: -4.95, z: -2.5 } as const;

/** The street lamps, in the order in which they light up. */
export const LAMPS = Array.from({ length: 7 }, (_, k) => [-6.2 - k * 6.6, -4 - k * 6.6]).flatMap(
  ([left = 0, right = 0]) => [
    { x: mid(left) - 3.95, z: left },
    { x: mid(right) + 3.95, z: right },
  ],
);
/** How high the middle of its bulb is over the pavement. */
export const BULB = 6.05;

/** The bridge over the street, and the tower with the clock behind it. */
export const BRIDGE = { z: -19.5, x: mid(-19.5), turn: 0.2, wide: 15.2, deep: 1.3, sign: 8.05 } as const;
export const TOWER = {
  x: -12.5,
  z: -58,
  turn: 0.35,
  half: 3.6,
  high: 31,
  roof: 40,
  clock: 26.6,
  r: 3,
} as const;
/** A point of the bridge, seen from it, in the world. */
export const onBridge = (x: number, y: number, z: number): [number, number, number] => {
  const [c, s] = [Math.cos(BRIDGE.turn), Math.sin(BRIDGE.turn)];
  return [BRIDGE.x + x * c + z * s, y, BRIDGE.z - x * s + z * c];
};

/**
 * The ground, for the graphics card (data.ts, Floor): setts in the road, a kerb, and slabs on the pavement. All of it goes along
 * the street where that bends. What is drawn here has no painting, so a line is never thinner than a pixel.
 */
export const FLOOR = `${MID}float a=abs(dx),far=fwidth(u.y)*.9+.004,wide=fwidth(a)*.9+.004;vec2 q=vec2(dx,u.y*(1.+.00012*bz*bz));
 vec3 c=texture2D(map,q/2.05).rgb;c=mix(vec3(dot(c,vec3(.33))),c,.55)*vec3(.80,.76,.82)*(.86+.28*vn(q*.6));
 vec2 w=vec2((a-${(KERB + 0.3).toFixed(2)})/1.24,q.y/1.5);w.y+=.5*mod(floor(w.x),2.);vec2 e=min(fract(w),1.-fract(w))*vec2(1.24,1.5);
 vec3 ink=vec3(.13,.11,.17),slab=vec3(.55,.52,.53)*(.86+.22*hash(floor(w)+step(0.,dx)*9.))*(.84+.3*vn(q*1.7)+.1*vn(q*19.));
 slab=mix(ink,slab,min(smoothstep(.006,.014+wide,e.x),mix(smoothstep(.006,.014+far,e.y),1.,smoothstep(.06,.30,far))));
 vec3 stone=vec3(.68,.64,.63)*(.84+.26*vn(q*2.4)+.1*vn(q*21.)*step(vP.y,.002)+.05);stone=mix(ink,stone,mix(smoothstep(.008,.02+far,.5*1.35-abs(fract(q.y/1.35)-.5)*1.35),1.,smoothstep(.06,.30,far)));
 float kb=a-${KERB.toFixed(2)};kb=vP.y>.002?max(kb,0.):min(kb,-.005);if(kb>.3){c=slab;on=.45;}else if(kb>-.004){c=stone;on=.3;}
 c=mix(ink,c,smoothstep(.008,.018+wide,abs(kb-.3)));c*=mix(1.,.5,smoothstep(-.55,0.,kb)*step(kb,0.));
 if(vP.y>.002)c*=mix(.55,1.,smoothstep(${(RISE - 0.02).toFixed(3)}-fwidth(vP.y)*1.5,${(RISE - 0.002).toFixed(3)},vP.y));
 // Wet stone: every lamp that is lit draws a long stripe on it, towards whoever looks, and the joints break it.
 {vec3 v=normalize(vP-cameraPosition);v.y=-v.y;float gleam=dot(c,vec3(.45)),joint=.35+1.3*smoothstep(.10,.34,gleam);
 for(int i=0;i<5;i++){vec3 g=L[i]-vP;float far2=dot(g.xz,g.xz);vec2 h=normalize(g.xz);float off=(v.x*h.y-v.z*h.x)/max(.05,length(v.xz)),up=g.y/sqrt(far2)-v.y/max(.02,length(v.xz));
 beam+=LC[i]*exp(-off*off*(700.+900.*vn(u*2.3))-up*up*(up>0.?9.:5.))*joint*smoothstep(.22,.75,vn(vec2(u.x*2.6,u.y*6.)))*.30*smoothstep(-.1,.3,dot(h,normalize(v.xz)));}}`;
