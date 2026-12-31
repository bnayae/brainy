import type { Floor } from "./data";
import { f, V } from "./light";

type Kind<K extends Floor["kind"]> = Extract<Floor, { kind: K }>;
const laid: { [K in Floor["kind"]]: (F: Kind<K>) => string } = {
  // Paving, with one great painted square laid in it.
  table: (F) =>
    `vec3 c=texture2D(map,u/${f(F.tile)}).rgb;vec2 q=(u-${V([F.x, F.z])})/${f(F.w)};if(abs(q.x)<.5&&abs(q.y)<.5){c=texture2D(table,vec2(q.x+.5,.5-q.y)).rgb;c=pow(c,vec3(.80))*vec3(1.22,1.16,1.06);on=1.;}`,
  // The bricks of the square, a ring of numbers around the fountain, and the rails of the tram.
  square: (F) =>
    `if(u.x>${f(F.canal[0])}&&u.x<${f(F.canal[1])}&&u.y>${f(F.canal[2])}&&u.y<${f(F.canal[3])})discard;
 vec3 c=texture2D(map,u/vec2(4.284,-3.36)).rgb;c*=.90+.16*vn(u*.21);vec2 e=u-${V([F.x, F.z])};float R=length(e);
 if(R>7.485&&R<11.015){float a=atan(e.x,e.y)*1.909859;c=textureGrad(table,vec2(a,(R-7.485)/3.53),dFdx(e)*.212,dFdy(e)*.283).rgb;on=.35;}
 if(u.x>${f(F.tram[0])}&&u.x<${f(F.tram[1])}&&u.y>${f(F.tram[2])}){c=texture2D(map,u.yx/vec2(4.284,3.36)).rgb*vec3(.60,.60,.68);float k=min(abs(u.x-${f(F.rails[0])}),abs(u.x-${f(F.rails[1])})),g=min(u.x-${f(F.tram[0])},${f(F.tram[1])}-u.x);if(g<.16)c=g<.02||g>.14?vec3(.10,.09,.13):vec3(.66,.60,.56);if(k<.085)c=vec3(.08,.08,.12);if(k<.048)c=vec3(.62,.64,.74);on=.2;}`,
  // Warm stones on both banks of a canal. Here and there a stone is cut into equal parts, with one part in colour:
  // halves, thirds, quarters two ways, and eighths.
  cut: (F) => {
    const [w, h] = F.size,
      at = (x: number, y: number) => `vec2(${f(0.5 + x / w)},${f(0.5 + y / h)})`,
      [a, b] = F.seed;
    return `if(u.x>${f(F.canal[0])}&&u.x<${f(F.canal[1])}&&u.y>${f(F.canal[2])}&&u.y<${f(F.canal[3])})discard;
 vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y),i=floor(p/1.2),e=fract(p/1.2);float fw=length(dx)+length(dy);
 float t=floor(hash(i+31.)*4.);vec2 r=t<.5?e:t<1.5?vec2(e.y,1.-e.x):t<2.5?1.-e:vec2(1.-e.y,e.x);vec2 k=floor(vec2(hash(i+3.),hash(i+17.))*${V(F.warm.count)});
 vec3 c=textureGrad(map,${at(...F.warm.at)}+(k+.06+r*.88)*1.2*S,dx*S,dy*S).rgb;c*=.93+.13*hash(i+9.);vec2 o=min(e,1.-e)*1.2;float j=min(o.x,o.y);
 vec2 I=floor(p/2.4);if(hash(I+${V([a, b])})<=${f(F.share)}&&abs((I.x+.5)*2.4)>5.8){vec2 g=fract(p/2.4);float K=floor(hash(I+${V([a + 7, b + 3])})*5.),n=floor(hash(I+${V([a + 19, b + 11])})*5.),d=min(min(g.x,1.-g.x),min(g.y,1.-g.y)),A=abs(g.x-g.y)*.7071,B=abs(g.x+g.y-1.)*.7071,H=abs(g.x-.5),G=abs(g.y-.5);bool one;
  if(K<.5){d=min(d,A);one=g.y<g.x;}else if(K<1.5){d=min(d,min(abs(g.x-1./3.),abs(g.x-2./3.)));one=g.x<1./3.;}else if(K<2.5){d=min(d,min(H,G));one=g.x<.5&&g.y<.5;}else if(K<3.5){d=min(d,min(A,B));one=g.y<g.x&&g.y<1.-g.x;}else{d=min(d,min(min(A,B),min(H,G)));one=g.x<.5&&g.y<g.x;}
  c=textureGrad(map,${at(...F.pale)}+(.08+g*.84)*2.4*S,dx*S,dy*S).rgb*(.95+.10*hash(I+5.));if(one){vec3 k2=${F.colours.map((v, i) => (i < F.colours.length - 1 ? `n<${f(i + 0.5)}?${V(v)}:` : V(v))).join("")};c=k2*(.36+.74*dot(c,vec3(.3,.59,.11)));}j=d*2.4;}
 c=mix(vec3(.27,.17,.15),c,.28+.72*smoothstep(.004,.018+fw,j));c*=1.+.07*smoothstep(.05,.03,abs(j-.045))*step(fw,.05);`;
  },
};
/** The part of a shader that paints a floor: from the place `u` on the ground, in metres, to its colour `c`. */
export const floorOf = (F: Floor) => (laid[F.kind] as (F: Floor) => string)(F);
