import * as T from "three";
import { HOUR, type Now } from "./valley";

/** Clouds of mist and drops where the water falls through the wall. All of them are drawn in one go each. */
export function spray(gap: T.Vector3, now: Now): T.Group {
  const group = new T.Group();
  const many = (n: number, drops: boolean) => {
    const g = new T.InstancedBufferGeometry();
    const plane = new T.PlaneGeometry(1, 1);
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position") as T.BufferAttribute);
    g.setAttribute("uv", plane.getAttribute("uv") as T.BufferAttribute);
    const own = new Float32Array(n * 4);
    for (let i = 0; i < own.length; i++) own[i] = (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
    g.setAttribute("own", new T.InstancedBufferAttribute(own.map(Math.abs), 4));
    g.instanceCount = n;
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...now, gap: { value: gap } },
        vertexShader: drops
          ? `attribute vec4 own;uniform vec3 gap;uniform float time,broke;varying vec2 q;varying float much;void main(){q=uv;float k=fract(time*(.55+.5*own.x)+own.y),t=k*1.5;
vec3 c=gap+vec3((own.z-.5)*3.,own.w*1.1-.4,.3)+vec3((own.w-.5)*3.,1.6+3.4*own.x,4.5+4.*own.z)*t+vec3(0.,-4.9*t*t,0.);much=smoothstep(.05,.6,broke)*smoothstep(0.,.1,k)*smoothstep(1.,.8,k)*step(-4.,c.y);
vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*(.014+.050*own.y*own.y*own.y);gl_Position=projectionMatrix*p;}`
          : `attribute vec4 own;uniform vec3 gap;uniform float time,broke;varying vec2 q;varying float much,turns;void main(){q=uv;turns=own.y*6.28+time*(own.x-.5)*.8;float k=fract(time*(.34+.22*own.x)+own.y),far=own.z<.42?own.z*.35:own.z*own.z;
float burst=exp(-max(0.,broke-.25)*1.1);vec3 c=gap+vec3((own.w-.5)*(2.5+2.9*far)+.9*far,-.25-2.35*far+k*(.9+1.5*burst),.5+8.6*far+k*1.4);much=smoothstep(.0,.35,broke-far*1.05)*smoothstep(0.,.18,k)*smoothstep(1.,.45,k)*(.62+.38*burst)*(1.-.35*far);
vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*(.55+1.15*k+.75*own.x+.9*burst*own.w);gl_Position=projectionMatrix*p;}`,
        fragmentShader: drops
          ? `varying vec2 q;varying float much;${HOUR}void main(){float r=length(q-.5)*2.;gl_FragColor=vec4(hour(mix(vec3(.62,.77,.88),vec3(1.),smoothstep(.95,.55,r-.25*(q.y-q.x)))),smoothstep(1.,.75,r)*much*.92);}`
          : `varying vec2 q;varying float much,turns;${HOUR}void main(){vec2 p=(q-.5)*2.;float a=atan(p.y,p.x)+turns,r=length(p)*(1.+.13*sin(a*3.)+.09*sin(a*5.+1.)+.05*sin(a*9.));float s=smoothstep(1.,.62,r);
float lit=clamp(.55+p.y*.55-p.x*.25,0.,1.);vec3 c=mix(vec3(.62,.78,.90),vec3(1.),smoothstep(.15,.62,lit+.12*sin(a*5.)*(1.-r)));gl_FragColor=vec4(hour(c),s*much*.74);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = drops ? 4 : 3;
    group.add(m);
  };
  many(64, false);
  many(1100, true);
  return group;
}

/** A glass pipe on the wall, in a frame of bronze. The water in it stands as high as the lake behind, so one sees how much is there. */
export function gauge(gap: T.Vector3, low: number, top: number, now: Now): T.Mesh {
  const [wide, over] = [0.62, 0.34];
  const high = top - low + 2 * over;
  const { level, time, marks } = now;
  const m = new T.Mesh(
    new T.PlaneGeometry(wide, high),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { high: now.high, night: now.night, level, time, marks },
      vertexShader:
        "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 p;uniform float level,time,marks;${HOUR}
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){float o=box(p,vec2(${(wide / 2 - 0.02).toFixed(3)},${(high / 2 - 0.02).toFixed(3)}),.12),i=box(p-vec2(-.07,0.),vec2(.12,${(high / 2 - over + 0.06).toFixed(3)}),.11);
if(o>.02)discard;float y=(p.y+${((top - low) / 2).toFixed(4)})/${(top - low).toFixed(4)},k=y*marks;
vec3 c=mix(vec3(.50,.29,.13),vec3(.94,.70,.36),smoothstep(-.02,-.09,o)*(.55+.45*smoothstep(-.3,.3,p.x*-1.)));
float n=floor(k+.5),mark=smoothstep(.030,.018,abs(k-n)*${(top - low).toFixed(4)}/marks)*step(.5,n)*step(n,marks+.5)*step(.09,p.x)*step(p.x,.24);
c=mix(c,vec3(.10,.06,.09),mark);vec3 glass=mix(vec3(.14,.17,.28),vec3(.30,.36,.50),smoothstep(.10,-.14,p.x+.07));
float up=level+.006*sin(p.x*30.+time*3.);vec3 w=mix(vec3(.10,.50,.72),vec3(.48,.88,.98),smoothstep(.08,-.10,p.x+.07));w=mix(w,vec3(.92,1.,1.),smoothstep(.030,.012,abs(y-up)));
glass=mix(glass,w,step(y,up+.01)*step(.004,level));c=mix(c,hour(vec3(.07,.05,.10)),smoothstep(.045,.030,abs(i-.01)));c=mix(c,glass,step(i,-.012));
c=hour(c);c=mix(c,w,step(i,-.012)*step(y,up+.01)*step(.004,level)*.45);c=mix(c,vec3(.06,.04,.09),smoothstep(-.035,-.012,o));gl_FragColor=vec4(c,smoothstep(.02,.0,o));}`,
    }),
  );
  m.position.set(gap.x - 2.75, (low + top) / 2, gap.z + 0.57);
  m.renderOrder = 1;
  return m;
}
