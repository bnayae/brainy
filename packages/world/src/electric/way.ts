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
/** Where on it a circuit may be: along the street, and how high. */
export const ROOM = { from: 2.45, to: -2.72, low: 0.86, high: 4.3 } as const;
/** Where one stands to work the switch. */
export const STAND = { x: -4.95, z: -2.75 } as const;

/** The street lamps, in the order in which they light up. */
export const LAMPS = Array.from({ length: 7 }, (_, k) => [-6.2 - k * 6.6, -4 - k * 6.6]).flatMap(
  ([left = 0, right = 0]) => [
    { x: mid(left) - 3.95, z: left },
    { x: mid(right) + 3.95, z: right },
  ],
);
/** The order in which one circuit after another lights them: first those on the side of the wall, which one sees with it. */
export const ORDER: readonly number[] = [0, 1].flatMap((side) =>
  LAMPS.flatMap((_, i) => (i % 2 === side ? [i] : [])),
);
/**
 * The two wires from the circuit to what it lights. They come down the wall beside it, go along its foot, and then in a shallow channel in
 * the stone, where nobody stands or chooses: over the pavement, along the kerb, and into the foot of one post after another.
 * The first of each pair is the one that lies lower on the wall and nearer to the kerb. They never cross.
 */
export const DUCT = {
  /** Where they come down, how high they go along the foot of the wall, and where they leave it. */
  down: [-2.98, -3.14],
  foot: [RISE + 0.13, RISE + 0.29],
  out: [-4.6, -4.76],
  /** How far each of the two is from the middle of the channel, and how high it lies in it. */
  apart: [0.08, -0.08],
  lies: 0.03,
} as const;
/** How high in a lamp they go: from its foot, through its post, to the glass. */
export const CLIMB = 5.02;
/**
 * The signs of the shops, in the order in which they light up: on which side of the street, where along it, how high, how wide, and how
 * many times as wide as high. `room`: from where to where along the street the shop behind it is.
 */
export const SHOPS = [
  { name: "cafe", side: -1, z: -7.9, y: 4.25, wide: 1.9, flat: 1.56, room: [-5.2, -11.9] },
  { name: "lamps", side: 1, z: -5.9, y: 4.7, wide: 1.75, flat: 1.4, room: [4.6, -6.1] },
  { name: "bakery", side: 1, z: -14, y: 4.9, wide: 1.7, flat: 1.4, room: [-7.4, -13.9] },
] as const;
/** The houses with their windows, in the order in which they light up: on which side of the street, and from where to where along it. */
export const HOMES = [
  [-1, 2.9, -5.2],
  [-1, -5.2, -11.9],
  [1, 4.6, -6.1],
  [1, -7.3, -13.9],
  [-1, -12, -18.5],
  [-1, 13, 2.9],
] as const;
/** The middle of a sign, across the street. */
export const signX = ({ side, z, wide }: (typeof SHOPS)[number]) => mid(z) + side * (HALF + 1.12 - wide / 2);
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
 * So many tubes that stand upright on the walls throw their colour on the wet stones: LINES says where (x, z, from how high, to how
 * high), and TINTS what colour. LIT says how much light each of the street lamps gives. Which ones, the circuit that is on the wall says (electric.ts).
 */
export const STRIPES = 7;
/**
 * The ground, for the graphics card (data.ts, Floor): setts in the road, a kerb, and slabs on the pavement. All of it goes along
 * the street where that bends. What is drawn here has no painting, so a line is never thinner than a pixel.
 */
const list = (kind: string, name: string, all: readonly string[]) =>
  `const ${kind} ${name}[${all.length}]=${kind}[${all.length}](${all.join(",")});`;
const f3 = (...v: number[]) => v.map((n) => n.toFixed(3)).join(",");
const LIGHTS = `${list(
  "vec2",
  "POSTS",
  LAMPS.map(({ x, z }) => `vec2(${f3(x, z)})`),
)}`;
export const FLOOR = `${LIGHTS}${MID}float a=abs(dx),far=fwidth(u.y)*.9+.002,wide=fwidth(a)*.9+.002;vec2 q=vec2(dx,u.y*(1.+.00012*bz*bz));
 vec3 ink=vec3(.085,.075,.11),c=ink;float kb=a-${KERB.toFixed(2)},own=.5,join=1.,seen2=1.-smoothstep(.08,.30,far),near=1.-smoothstep(.012,.05,far);vec2 id=vec2(0.);kb=vP.y>.002?max(kb,0.):min(kb,-.005);
 // The hand that draws is never quite straight, and presses harder here and there.
 vec2 hand=(vec2(vn(q*3.1),vn(q*3.1+17.))-.5)*.030;bool rich=near>.01&&plain<.5;if(rich)hand+=(vec2(vn(q*11.),vn(q*11.+5.))-.5)*.010*near;float press=.0025+.0075*vn(q*4.3+2.);soak=mix(.26,.60,smoothstep(.03,.22,far));
 if(kb<0.){
 // The setts of the road, one by one: a row of them goes across the street. Each has its own tone, two flat shades, and a line of ink around it.
 vec2 k=q+hand;float bow=.22*vn(q*1.3),row=floor(k.y/.27+bow),inrow=fract(k.y/.27+bow),col=k.x/.42+.5*mod(row,2.)+.5*hash(vec2(row,3.))+.3*bow;id=vec2(floor(col),row);
 vec2 in2=vec2(fract(col),inrow),size=vec2(.42,.27),gap=min(in2,1.-in2)*size,o=.045-min(gap,.045);float back=.045-length(o)+min(max(gap.x-.045,0.),max(gap.y-.045,0.));own=hash(id+7.);
 float thin=min(wide+far,.05)*.55;join=mix(smoothstep(.001,.014+wide,gap.x),smoothstep(press*.7,press*.7+.003+thin,back),seen2);
 float worn=vn(q*2.1)*.6+vn(q*7.)*.4,brush=rich?vn(vec2(k.x*5.+id.y*3.,k.y*26.)):0.;
 c=texture2D(map,q/2.05,-.8).rgb;c=vec3(dot(c,vec3(.33)));c=mix(vec3(.37,.355,.385),c*1.25,.52)*vec3(.80,.90,1.10)*mix(.80,1.,smoothstep(.004,.020,far));
 c*=mix(vec3(.98,.93,1.02),vec3(1.10,1.,.90),own)*mix(.81+.29*hash(id),.92,.75*smoothstep(.02,.10,far))*(.82+.30*worn);
 // The shade lies along the side that looks at us, with a hard edge, and a dry brush catches the other one.
 float side2=(1.-in2.y)*.27;float shade=1.-smoothstep(0.,.004+thin,side2-.040-.030*vn(vec2(k.x*6.,id.y)));c*=mix(1.,mix(1.,.75,shade),seen2);
 float top2=smoothstep(.052+thin,.046,abs(in2.y*.27-.052))*smoothstep(.45,.62,brush)*step(press+.012,back);c*=1.+.24*top2*near;beam+=vec3(.16,.11,.055)*top2*near*step(.66,hash(id+9.))*min(1.,LC[0].r);
 if(rich)c*=1.-.16*near*smoothstep(.60,.68,vn(vec2(k.x*9.+k.y*30.,k.y*7.-k.x*3.)));
 c=mix(ink,c,mix(join,1.,.72*smoothstep(.025,.11,far)));gloss=mix(.25,.55+.5*hash(id+3.),join);c*=mix(1.,.55,smoothstep(-.42,0.,kb));
 // The puddles at the kerb, with the line of the pen around them and a light edge.
 float d=9.;${[PUDDLE, { x: -2.35, z: 4.15, wide: 0.95, deep: 0.5 }]
   .map(
     ({ x, z, wide, deep }) =>
       `{vec2 p=(u-vec2(${x.toFixed(2)},${z.toFixed(2)}))/vec2(${wide.toFixed(2)},${deep.toFixed(2)});d=min(d,(length(p)-1.)*${(deep / PUDDLE.deep).toFixed(3)});}`,
   )
   .join("")}
 if(d<.5){d+=.34*(vn(u*1.1+9.)-.5)+.16*(vn(u*3.1)-.5)+.05*(vn(u*8.)-.5);float t=clamp(fwidth(d)*.7,.001,.2);pool=smoothstep(t,-t,d);c=mix(c,ink,smoothstep(.022+t*1.5,.018,abs(d-.02+.014*(vn(u*5.)-.5)))*.95);
 c*=1.+1.2*smoothstep(.035+t,.0,abs(d+.075));join=max(join,pool);soak=mix(soak,1.,pool);beam*=1.-pool;own=mix(own,.5,pool);c=mix(c,vec3(.17,.15,.18),pool*smoothstep(-.05,-.16,d));
 c+=pool*.42*vec3(.80,.93,1.)*smoothstep(.70,.73,vn(vec2(u.x*1.1+u.y*.5,u.y*11.)))*smoothstep(.0,-.1,d);}
 }else if(kb>.3){
 vec2 k=q+hand*.7,w=vec2((abs(k.x)-${(KERB + 0.3).toFixed(2)})/.92,k.y/1.08);w.y+=.5*mod(floor(w.x),2.);vec2 e=min(fract(w),1.-fract(w))*vec2(.92,1.08);
 float worn=vn(q*1.9)*.55+vn(q*6.3)*.45;c=vec3(dot(texture2D(map,q/2.05+.37,-.6).rgb,vec3(.40)))*.46+vec3(.175,.158,.158);c*=(.84+.26*hash(floor(w)+step(0.,dx)*9.))*(.76+.44*worn);
 if(rich)c*=1.-.14*near*smoothstep(.62,.70,vn(vec2(k.x*23.+k.y*8.,k.y*7.-k.x*5.)));
 c*=mix(1.,.78,smoothstep(.05+.03*vn(k*7.),.04,(1.-fract(w.y))*1.08)*seen2);on=.45;
 c=mix(ink,c,min(smoothstep(press*.8,press*.8+.004+wide,e.x),mix(smoothstep(press*.8,press*.8+.004+far,e.y),1.,smoothstep(.06,.30,far))));
 }else{
 float worn=vn(q*2.4)*.6+vn(q*8.)*.4;c=(vec3(dot(texture2D(map,q/2.05+.71,-.6).rgb,vec3(.45)))*.40+vec3(.215,.20,.205))*(.74+.46*worn);float e=.5*1.35-abs(fract((q.y+hand.y)/1.35)-.5)*1.35;c=mix(ink,c,mix(smoothstep(press,press+.005+far,e),1.,smoothstep(.06,.30,far)));on=.3;
 }
 if(vP.y>.002){float rim=abs(kb-.3+hand.x*.12);c=mix(ink,c,smoothstep(press*.5,press*.5+.003+wide,rim))*mix(.50,1.,smoothstep(${(RISE - 0.02).toFixed(3)}-fwidth(vP.y)*1.5,${(RISE - 0.002).toFixed(3)},vP.y));
 // And a line along the edge of the kerb, where it goes down to the road.
 c=mix(ink,c,smoothstep(press,press+.005+wide,kb+hand.x*.3+step(vP.y,${(RISE - 0.004).toFixed(3)})));}
 // Wet stone: every lamp that is lit draws a long stripe on it, towards whoever looks, and so does every tube on the walls. Each stone
 // takes its own part, as dabs of a brush, and the joints none.
 if(LIT[0]+LIT[1]+LC[5].b>.001){vec3 v=normalize(vP-cameraPosition);v.y=-v.y;float flat2=length(v.xz);vec2 eye2=normalize(v.xz),turn=eye2/max(.05,flat2)*flat2;
 float calm=clamp(pool+smoothstep(.03,.16,far),0.,1.),glint=mix(.10,1.,mix(join,1.,calm))*mix(.60+.75*own*own,.82,calm),thin3=1100.+1500.*vn(u*2.3),lean=(hash(id+1.)-.5)*.022*seen2,steep=v.y/max(.02,flat2);
 glint*=mix(.22,1.,smoothstep(.22,.5,vn(vec2(u.x*3.,u.y*5.))))*.36;
 for(int i=0;i<${LAMPS.length};i++){vec3 g=vec3(POSTS[i],6.05)-vP.xzy;float far2=length(g.xy);vec2 h=g.xy/far2;float off=turn.x*h.y-turn.y*h.x+lean,up=g.z/far2-steep;
 if(LIT[i]<.001)continue;beam+=vec3(1.9,1.,.334)*LIT[i]*exp(-off*off*thin3-up*up*(up>0.?13.:9.))*glint*smoothstep(-.1,.3,dot(h,eye2));}
 float neon=min(1.,LC[5].b*6.)*mix(join,1.,calm)*(1.-.85*pool)*smoothstep(.18,.5,vn(vec2(u.x*5.,u.y*6.+3.)))*(1.-.6*on);
 if(neon>.01)for(int i=0;i<${STRIPES};i++){if(TINTS[i].g<.001)continue;vec4 b=LINES[i];vec2 g=b.xy-vP.xz;float far2=length(g);vec2 h=g/far2;float off=turn.x*h.y-turn.y*h.x+lean*.6,lo=(b.z-vP.y)/far2-steep,hi=(b.w-vP.y)/far2-steep,out2=max(0.,max(lo,-hi));
 beam+=TINTS[i]*exp(-off*off*3800.-out2*out2*26.)*neon*mix(.25,1.,step(.42,hash(id+float(i)*3.+5.)));}
 beam=beam/(1.+.55*beam)*(1.-.5*on);}`;
