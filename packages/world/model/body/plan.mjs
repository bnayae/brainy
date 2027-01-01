// What lies where in the street of the body, and how its ground is painted. Metres: x goes right and z comes towards us.
export const SIDE = 25;
/** The round square, and how far its canal is from its middle. */
export const SQUARE = [0, 4];
export const RING = 8.6;
/** The plate in the middle of the square, from its middle to its edge. */
export const PLATE = 7.6;
/** The hill with the hall of the brain. */
export const HILL = [0, -43];
export const DNA = [18.2, -7];
export const HAND = [-18.2, -8];
/** The bridges to both sides. The third one, towards us, is where one comes in. */
export const SIDES = { from: 6.9, to: 10.3, wide: 1.5, rise: 0.5, steps: 10 };
export const FRONT = {
  from: SQUARE[1] + RING - 1.9,
  to: SQUARE[1] + RING + 1.9,
  wide: 3.1,
  rise: 0.56,
  steps: 20,
};
/** What the plan covers: x from and to, z from and to. */
export const COVERS = [-29, 29, -63, 53];
/** The picture of the plan goes from so far inside a path, in metres, to so far outside. */
export const REACH = 1.6;

const way =
  (a, b, r0, r1 = r0) =>
  ([x, z]) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const h = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a[0] - dx * h, z - a[1] - dz * h) - r0 - (r1 - r0) * h;
  };
const round =
  ([a, b], r, long = 1) =>
  ([x, z]) =>
    Math.hypot(x - a, (z - b) / long) - r;
const paved = [
  way([0, 46], [0, 12], 3.6),
  round(SQUARE, RING + 2.6),
  round([0, -19], 11.2, 1.25),
  way([0, -30], [0, -44], 5),
  round(HILL, 12.4),
  way([6, 4], [12, 3.4], 1.6),
  way([12, 3.4], [15.4, -2], 1.5),
  way([15.4, -2], DNA, 1.5, 1.6),
  round(DNA, 4.4),
  way([-6, 4], [-12, 3.2], 1.6),
  way([-12, 3.2], [-15.6, -3], 1.5),
  way([-15.6, -3], HAND, 1.5),
  round(HAND, 3.7),
  way(DNA, [15, -26], 1.3),
  way([15, -26], [7, -38], 1.4),
  way(HAND, [-15, -27], 1.3),
  way([-15, -27], [-7, -38], 1.4),
];
/** How far a point is from what is paved. Inside it is less than nothing. Where two paths meet the corner is soft. */
export const planned = (at) =>
  paved.reduce((k, d) => {
    const b = d(at);
    return Math.min(k, b) - Math.max(1.6 - Math.abs(k - b), 0) ** 2 / 6.4;
  }, 40);

const f = (v) => v.toFixed(3);
/** The ground, for the graphics card: from a place `u` to its colour `c`. `map` is the plan, and `table` the plate. */
export const ground = `vec3 c;vec2 pq=(u-vec2(${f(COVERS[0])},${f(COVERS[2])}))/vec2(${f(COVERS[1] - COVERS[0])},${f(COVERS[3] - COVERS[2])});
float k=(texture2D(map,vec2(pq.x,1.-pq.y)).r*2.-1.)*${f(REACH)};
float far=length(fwidth(u)),dust=vn(u*.5)*.5+vn(u*2.3)*.3+vn(u*9.)*.2;
vec2 cu=u-vec2(${SQUARE.map(f)});float cr=length(cu);
vec2 g=u/vec2(1.9,1.25);g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),e=(.5-abs(fract(g)-.5))*vec2(1.9,1.25);float hs=hash(i),j=smoothstep(.012,.035+far,min(e.x,e.y));
if(cr<7.7){float ri=floor(cr/1.02),cnt=max(6.,floor(ri*6.2832*1.02/1.5)),aa=(atan(cu.y,cu.x)/6.2832+.5)*cnt+ri*.37;hs=hash(vec2(ri,floor(aa)));float ea=min(fract(aa),1.-fract(aa))*6.2832*max(cr,.2)/cnt,er=min(fract(cr/1.02),1.-fract(cr/1.02))*1.02;j=smoothstep(.012,.035+far,min(ea,er));}
j=mix(j,.9,smoothstep(.10,.42,far));
vec3 stone=mix(vec3(.60,.60,.60),vec3(.78,.74,.67),hs)*(.82+.28*dust);stone=mix(stone,vec3(.80,.66,.52)*(.84+.25*dust),step(.80,hash(vec2(hs*91.,3.)))*.5);stone*=.94+.10*vn(u*vec2(3.,21.));
stone=mix(stone,mix(vec3(.36,.40,.45),vec3(.46,.49,.52),hash(floor(u*2.2)))*(.85+.25*dust),step(-1.,k));stone=mix(vec3(.27,.28,.31),stone,j);stone=mix(stone,vec3(.62,.36,.20)*(.85+.4*dust),smoothstep(.06+far,.06-far*.4,abs(k+1.)));
if(cr<${f(PLATE)}){vec2 pu=cu/${f(2 * PLATE)}+.5;vec3 q=texture2D(table,vec2(pu.x,1.-pu.y)).rgb;float me=0.,lit1=0.;/*bones*/
 vec3 slate=mix(vec3(.16,.21,.26),vec3(.24,.29,.34),hs*.6+dust*.4);slate=mix(slate*.7,slate,mix(j,1.,.5));
 slate=mix(slate,mix(vec3(.50,.47,.42),vec3(1.,.80,.46),me)*(.84+.25*dust),q.b*mix(.42,.92,me));slate*=1.-.34*lit1*(1.-me*q.b)*(1.-q.r);
 vec3 bronze=mix(vec3(.72,.47,.22),vec3(1.10,.82,.45),.35+.65*vn(u*3.+4.));bronze=mix(bronze*(1.-.38*lit1),mix(vec3(.34,.16,.05),vec3(.50,.24,.07),vn(u*5.)),me);
 stone=mix(mix(slate,vec3(.66,.17,.14),q.g*.85*(1.-me)),bronze,q.r);}
vec3 grass=mix(vec3(.25,.44,.19),vec3(.46,.62,.27),vn(u*1.1)*.5+vn(u*6.)*.35+.15*vn(u*.35))*(.82+.34*vn(u*vec2(26.,17.)));
float bed=smoothstep(.16,.28,k)*smoothstep(1.25,.95,k+.25*vn(u*3.));
if(bed>.01){vec3 fc=mix(vec3(.17,.36,.17),vec3(.34,.55,.24),vn(u*14.)*.6+vn(u*37.)*.4);for(int z=0;z<2;z++){float sz=z==0?.21:.15;vec2 uq=u/sz+float(z)*17.3,w=floor(uq);float h=hash(w+3.);vec2 o=fract(uq)-.5-(vec2(hash(w),hash(w+7.))-.5)*.34;float an=atan(o.y,o.x)+h*6.28,l=length(o),pet=.27+.075*cos(an*5.),soft=fwidth(l)+.02,on=step(.52,h)*smoothstep(pet+soft,pet-soft,l);vec3 pc=h>.88?vec3(.98,.84,.44):h>.74?vec3(.94,.50,.44):h>.62?vec3(.76,.62,.92):vec3(.98,.95,.90);pc*=mix(.78,1.05,smoothstep(.05,.24,l));pc=mix(vec3(.96,.72,.26),pc,smoothstep(.06,.09,l));fc=mix(fc,pc,on);}grass=mix(grass,fc,bed);}
float lawn=smoothstep(.0,.14,k)*smoothstep(${f(SIDE - 3.2)},${f(SIDE - 3.4)},abs(u.x))*smoothstep(51.,50.8,abs(u.y+6.));c=mix(stone,grass,lawn);c=mix(c,vec3(.90,.85,.75)*(.88+.2*dust),smoothstep(.10+far,.10-far,abs(k-.07))*step(abs(u.x),${f(SIDE - 3.25)}));`;
