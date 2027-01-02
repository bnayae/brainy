import { LINES, POINTS } from "./form";

/** Puts a point of a bird where it is now: `places(p, n, e)` gives its place, to where it looks, and to where its ink goes. */
export const places = `attribute vec3 skin;attribute vec2 kind;attribute vec4 rides,blade,goes;
uniform vec3 lineAt[${LINES}],lineOut[${LINES}],lineBack[${LINES}];uniform vec3 neck,bend[3];uniform vec2 turns;
void onLine(float line,float s,out vec3 a,out vec3 o,out vec3 b,out vec3 up){
 if(line>1.5){a=lineAt[${LINES - 1}];o=lineOut[${LINES - 1}];b=lineBack[${LINES - 1}];up=cross(o,b);return;}
 float x=s*${(POINTS - 1).toFixed(1)},i=min(floor(x),${(POINTS - 2).toFixed(1)}),f=x-i;int n=int(line)*${POINTS}+int(i);
 a=mix(lineAt[n],lineAt[n+1],f);o=normalize(mix(lineOut[n],lineOut[n+1],f));b=normalize(mix(lineBack[n],lineBack[n+1],f));
 up=cross(b,o)*(line*2.-1.);}
void places(out vec3 p,out vec3 n,out vec3 e){
 float how=rides.x;p=position;n=normal;
 if(how<.5){e=n;return;}
 if(how<1.5){
  // What is near the neck hardly turns, so that nothing tears there.
  vec3 d=p-neck;float k=smoothstep(-.01,.05,d.x),cy=cos(turns.x*k),sy=sin(turns.x*k),cp=cos(turns.y*k),sp=sin(turns.y*k);
  mat3 m=mat3(cy*cp,-sp,sy*cp, cy*sp,cp,sy*sp, -sy,0.,cy);
  p=neck+m*d;n=m*n;e=n;return;}
 vec3 a,o,b,up;onLine(rides.y,rides.z,a,o,b,up);
 if(how<2.5){p=a+b*position.y+up*position.z;n=normalize(b*normal.y+up*normal.z);e=n;return;}
 float w=rides.y>1.5?-1.:rides.y*2.-1.;vec3 f=rides.y>1.5?bend[2]:rides.y>.5?bend[1]:bend[0];
 p=a+b*position.y+up*position.z;
 if(rides.w!=rides.z){vec3 q;onLine(rides.y,rides.w,q,o,b,up);}
 float open=goes.x+goes.y*f.x+goes.z*f.z,t=blade.x,c=position.x*f.y;
 vec3 way=normalize(o*cos(open)+b*sin(open));
 up=normalize(up-way*dot(up,way));
 // The air bends it, the more the further out. This is the sum of all of its small bends.
 p+=goes.w*(1.-.1*f.z)*(way*(t-c*c*pow(t,3.6)/7.2)+up*(c*pow(t,2.3)/2.3));
 float g=c*pow(t,1.3);vec3 on=way*cos(g)+up*sin(g);up=up*cos(g)-way*sin(g);
 vec3 side=normalize(cross(up,on)*w+up*blade.w);
 float s=sign(blade.y);p+=side*blade.y+up*blade.z*.0016;
 n=normalize(up*blade.z+side*s*.22);e=(side*s+up*blade.z*.8)*.55;
}`;
