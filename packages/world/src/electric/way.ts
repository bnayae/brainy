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
/** The puddle in front of the wall: its middle, and how far it goes across the street and along it. */
export const PUDDLE = { x: -1.5, z: 6.4, wide: 1.75, deep: 1.5 } as const;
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
 vec3 ink=vec3(.13,.11,.15),c=ink;float kb=a-${KERB.toFixed(2)},own=.5,join=1.,seen2=1.-smoothstep(.10,.34,far);vec2 id=vec2(0.);kb=vP.y>.002?max(kb,0.):min(kb,-.005);
 if(kb<0.){
 // The setts of the road, one by one: a row of them goes across the street. Each has its own tone, a round back, and a dark joint.
 float bow=.22*vn(q*1.3),row=floor(q.y/.27+bow),inrow=fract(q.y/.27+bow),col=dx/.42+.5*mod(row,2.)+.5*hash(vec2(row,3.))+.3*bow;id=vec2(floor(col),row);
 vec2 in2=vec2(fract(col),inrow),gap=min(in2,1.-in2)*vec2(.42,.27),o=.05-min(gap,.05);float back=.05-length(o)+min(max(gap.x-.05,0.),max(gap.y-.05,0.));own=hash(id+7.);
 join=mix(smoothstep(.002,.016+wide,gap.x),smoothstep(.002,.013+min(wide+far,.05)*.6,back),seen2);
 c=texture2D(map,q/2.05,-.8).rgb;c=vec3(dot(c,vec3(.33)))*mix(vec3(.90,.82,.84),vec3(1.10,.94,.76),own)*(.56+.46*hash(id))*(.90+.6*bow);
 c*=mix(.72,1.10,smoothstep(.0,.055,back))*mix(1.,1.22,smoothstep(.5,1.,1.-in2.y)*smoothstep(.02,.06,back)*seen2);c=mix(ink,c,join);
 gloss=mix(.30,.62+.62*hash(id+3.),join);c*=mix(1.,.5,smoothstep(-.55,0.,kb));
 // The puddle at the kerb, with the line of the pen around it and a light edge.
 vec2 p=(u-vec2(${PUDDLE.x.toFixed(2)},${PUDDLE.z.toFixed(2)}))/vec2(${PUDDLE.wide.toFixed(2)},${PUDDLE.deep.toFixed(2)});float d=length(p)-1.;
 if(d<.5){d+=.34*(vn(u*1.1+9.)-.5)+.16*(vn(u*3.1)-.5);float t=min(.2,(far+wide)*.7);pool=smoothstep(t,-t,d);c=mix(c,vec3(.10,.085,.13),smoothstep(.055+t*1.5,.02,abs(d-.02))*.95);
 c*=1.+1.1*smoothstep(.07+t,.0,abs(d+.09));join=max(join,pool);own=mix(own,.5,pool);c=mix(c,vec3(.17,.15,.18),pool*smoothstep(-.05,-.16,d));}
 }else if(kb>.3){
 vec2 w=vec2((a-${(KERB + 0.3).toFixed(2)})/1.24,q.y/1.5);w.y+=.5*mod(floor(w.x),2.);vec2 e=min(fract(w),1.-fract(w))*vec2(1.24,1.5);
 c=vec3(.40,.36,.35)*(.86+.22*hash(floor(w)+step(0.,dx)*9.))*(.84+.3*vn(q*1.7)+.1*vn(q*19.));on=.45;
 c=mix(ink,c,min(smoothstep(.006,.014+wide,e.x),mix(smoothstep(.006,.014+far,e.y),1.,smoothstep(.06,.30,far))));
 }else{
 c=vec3(.52,.47,.45)*(.89+.26*vn(q*2.4));c=mix(ink,c,mix(smoothstep(.008,.02+far,.5*1.35-abs(fract(q.y/1.35)-.5)*1.35),1.,smoothstep(.06,.30,far)));on=.3;
 }
 if(vP.y>.002)c=mix(ink,c,smoothstep(.008,.018+wide,abs(kb-.3)))*mix(.55,1.,smoothstep(${(RISE - 0.02).toFixed(3)}-fwidth(vP.y)*1.5,${(RISE - 0.002).toFixed(3)},vP.y));
 // Wet stone: every lamp that is lit draws a long stripe on it, towards whoever looks. Each stone takes its own part, and the joints none.
 if(LC[0].r>.001){vec3 v=normalize(vP-cameraPosition);v.y=-v.y;float glint=mix(.10,1.,join)*mix(.25+1.9*own*own,1.,clamp(pool+.35*smoothstep(.16,.5,far),0.,1.)),thin=620.+900.*vn(u*2.3),lean=(hash(id+1.)-.5)*.05*seen2;
 glint*=smoothstep(.16,.62,vn(vec2(u.x*2.6,u.y*6.)))*.34;float flat2=length(v.xz);vec2 eye2=normalize(v.xz);
 for(int i=0;i<5;i++){vec3 g=L[i]-vP;float far2=length(g.xz);vec2 h=g.xz/far2;float off=(v.x*h.y-v.z*h.x)/max(.05,flat2)+lean,up=g.y/far2-v.y/max(.02,flat2);
 beam+=LC[i]*exp(-off*off*thin-up*up*(up>0.?9.:5.))*glint*smoothstep(-.1,.3,dot(h,eye2));}}`;
