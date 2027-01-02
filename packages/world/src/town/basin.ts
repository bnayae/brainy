import { f } from "./light";

/**
 * The steps around the fountain of the square. One walks on them, and there one dot of their painting was as long as a hand. So they are
 * drawn here, stone by stone, in the colours of that painting, and stay sharp from as near as one comes. The ring and the water are
 * painted as before.
 */
const STEPS = `
// How much of this dot a line covers: how far it is, how wide it is, and how large a dot is here.
float line(float far,float wide,float dot_){return 1.-smoothstep(wide-dot_*.6,wide+dot_*.6,far);}
vec3 steps(vec3 p,vec3 painted){float r=length(p.xz);if(r<4.69||p.y>.875||p.y<-.01||r<4.72&&p.y<.66)return painted;
 float dot_=max(length(fwidth(p)),.0006),up=abs(normalize(cross(dFdx(p),dFdy(p))).y);bool top=up>.6;
 float ring=p.y>.545?0.:p.y>.365?1.:p.y>.185?2.:3.;if(!top)ring=r<5.4?0.:r<6.1?1.:r<6.7?2.:3.;
 float outer=ring<.5?5.15:ring<1.5?5.80:ring<2.5?6.40:7.,inner=ring<.5?4.70:ring<1.5?5.15:ring<2.5?5.80:6.40,high=ring<.5?.86:ring<1.5?.54:ring<2.5?.36:.18,low=ring<.5?.54:ring<1.5?.36:ring<2.5?.18:0.;
 float many=ring<.5?22.:ring<1.5?20.:ring<2.5?26.:28.,a=atan(p.z,p.x)/6.2831853+.5,at=a*many+ring*.37,id=mod(floor(at),many)+ring*41.,g=fract(at);
 float side=min(g,1.-g)/many*6.2831853*r,along=g/many*6.2831853*6.+id*5.3;vec2 q=vec2(along,top?r:p.y*1.6+9.+ring);
 // A stone is one wash of colour, a little lighter or darker than the next, with the brush still seen in it.
 vec3 c=ring>.5&&ring<1.5?vec3(.76,.755,.775):vec3(.485,.50,.555);if(!top)c*=.80;
 float wash=vn(q*vec2(1.1,2.3)+id*3.1),brush=vn(q*vec2(3.1,11.)+id*7.);c*=.90+.15*hash(vec2(id,ring+2.))+.14*(smoothstep(.34,.62,wash)-.5)+.07*(smoothstep(.45,.62,brush)-.5);
 // The light lies along the edge that one sees, and the shadow of the step above lies on its back.
 float front=top?outer-r:high-p.y,back=top?r-inner:p.y-low;
 c*=1.+.20*line(abs(front-.040-.012*vn(q*4.)),.013,dot_)*step(.03,side);
 if(top&&ring>.5)c*=mix(.66,1.,smoothstep(.0,.11,back-.035*vn(q*2.7)));
 if(!top)c*=mix(.74,1.,smoothstep(.0,.07,back));
 // Gold light runs under the second step, and falls on the one below it.
 if(ring>1.5&&ring<2.5&&top)c+=vec3(.38,.21,.04)*exp(-back*5.5);if(ring>.5&&ring<1.5&&!top)c+=vec3(.46,.27,.05)*exp(-abs(p.y-.43)*16.);
 // Ink: between the stones, along both edges, and a crack here and there.
 float seam=line(side+(vn(q*9.)-.5)*.012,.0085,dot_),edge=line(front,.011+.006*vn(q*1.7),dot_),foot=line(back,.010,dot_)*step(.5,ring+(top?0.:1.));
 float turn=hash(vec2(id,9.)),far=abs((g-.18-.64*turn)+(top?(r-inner)*.28:0.)*(turn-.5)*4.+(vn(q*vec2(4.,7.)+5.)-.5)*.11)/many*6.2831853*r,crack=step(.66,hash(vec2(id,4.)))*line(far,.0045*smoothstep(.34,.0,front),dot_)*step(front,.34);
 c*=1.-.86*max(max(seam,edge),max(foot,crack*.8));
 float speck=smoothstep(.87,.91,vn(q*31.))*smoothstep(.55,.7,vn(q*2.+8.))*smoothstep(.02,.006,dot_);c*=1.-.28*speck;
 if(!top&&ring>.5&&ring<1.5&&p.y>.397&&p.y<.463)c=mix(vec3(1.,.72,.26),vec3(1.,.93,.66),smoothstep(.030,.008,abs(p.y-.43)));
 return c;}
`;

/** @param at Where the middle of the fountain stands. */
export const basin = (shader: string, [x, z]: readonly [number, number]) =>
  shader
    .replace("void main(){", `${STEPS}void main(){`)
    .replace(
      "vec4 t=texture2D(map,vU);",
      `vec4 t=texture2D(map,vU);t.rgb=steps(vP-vec3(${f(x)},0.,${f(z)}),t.rgb);`,
    );
