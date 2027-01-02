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
vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*(.035+.07*own.y);gl_Position=projectionMatrix*p;}`
          : `attribute vec4 own;uniform vec3 gap;uniform float time,broke;varying vec2 q;varying float much;void main(){q=uv;float k=fract(time*(.16+.10*own.x)+own.y),far=own.z*own.z;
vec3 c=gap+vec3((own.w-.5)*(2.6+2.5*far)+.9*far,-.1-2.2*far+k*1.5,.7+8.5*far);much=smoothstep(.0,.5,broke-far*1.1)*sin(3.14159*k)*(.34-.10*far);
vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*(1.3+2.1*k+1.1*own.x);gl_Position=projectionMatrix*p;}`,
        fragmentShader: drops
          ? `varying vec2 q;varying float much;${HOUR}void main(){float r=length(q-.5)*2.;gl_FragColor=vec4(hour(mix(vec3(.45,.68,.80),vec3(.98,1.,1.),smoothstep(.75,.45,r))),smoothstep(1.,.8,r)*much);}`
          : `varying vec2 q;varying float much;${HOUR}void main(){vec2 p=(q-.5)*2.;float r=length(p),a=atan(p.y,p.x);r*=1.+.10*sin(a*3.+much*9.)+.06*sin(a*7.);float s=smoothstep(1.,.15,r);gl_FragColor=vec4(hour(mix(vec3(.80,.90,.97),vec3(1.),s)),s*much);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = drops ? 4 : 3;
    group.add(m);
  };
  many(22, false);
  many(240, true);
  return group;
}

/** A glass pipe on the wall, in a frame of bronze. The water in it stands as high as the lake behind, so one sees how much is there. */
export function gauge(gap: T.Vector3, low: number, top: number, now: Now): T.Mesh {
  const [wide, over] = [0.62, 0.34];
  const high = top - low + 2 * over;
  const { level, time } = now;
  const m = new T.Mesh(
    new T.PlaneGeometry(wide, high),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { high: now.high, night: now.night, level, time },
      vertexShader:
        "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 p;uniform float level,time;${HOUR}
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){float o=box(p,vec2(${(wide / 2 - 0.02).toFixed(3)},${(high / 2 - 0.02).toFixed(3)}),.12),i=box(p-vec2(-.07,0.),vec2(.12,${(high / 2 - over + 0.06).toFixed(3)}),.11);
if(o>.02)discard;float y=(p.y+${((top - low) / 2).toFixed(4)})/${(top - low).toFixed(4)},k=y*6.;
vec3 c=mix(vec3(.50,.29,.13),vec3(.94,.70,.36),smoothstep(-.02,-.09,o)*(.55+.45*smoothstep(-.3,.3,p.x*-1.)));
float n=floor(k+.5),mark=smoothstep(.030,.018,abs(k-n)*${((top - low) / 6).toFixed(4)})*step(.5,n)*step(n,6.5)*step(.09,p.x)*step(p.x,.24);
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
