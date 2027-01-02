import * as T from "three";
import { HOUR, NOISE } from "./light";
import type { Now } from "./valley";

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
vec3 c=gap+vec3((own.z-.5)*3.6,own.w*1.1-.7,.6)+vec3((own.w-.5)*3.4,1.4+3.2*own.x,3.6+3.6*own.z)*t+vec3(0.,-4.9*t*t,0.);much=smoothstep(.05,.6,broke)*smoothstep(0.,.1,k)*smoothstep(1.,.8,k)*step(-2.9,c.y);
vec3 v=vec3(0.,1.4+3.2*own.x-9.8*t,0.);vec4 p=viewMatrix*vec4(c,1.);float big=.010+.040*own.y*own.y*own.y;p.xy+=position.xy*vec2(big,big*(1.+min(2.2,.22*abs(v.y))));gl_Position=projectionMatrix*p;}`
          : `attribute vec4 own;uniform vec3 gap;uniform float time,broke;varying vec2 q;varying float much,dust,seed;void main(){q=uv;seed=own.y*37.+own.x*11.;bool first=own.w<.34;float k=first?clamp((broke-own.x*.35)/(1.6+1.2*own.y),0.,1.):fract(time*(.20+.14*own.x)+own.y);
// First the dust of the stones, then the mist that stands where the water comes down.
vec3 c=first?gap+vec3((own.z-.5)*5.2,-.9+2.2*own.x+1.3*k,.5+(1.+4.6*own.y)*sqrt(k)):gap+vec3((own.z-.5)*(4.6+2.4*k),-2.35+(.5+1.7*own.x)*k,2.3+3.4*(own.w-.34)+1.2*k);dust=first?1.:0.;
much=smoothstep(.0,.25,broke-(first?0.:.8))*smoothstep(0.,.22,k)*smoothstep(1.,.40,k)*(first?.80:.46);vec4 p=viewMatrix*vec4(c,1.);p.xy+=position.xy*(1.3+1.9*k+1.1*own.x);gl_Position=projectionMatrix*p;}`,
        fragmentShader: drops
          ? `varying vec2 q;varying float much;${HOUR}void main(){float r=length(q-.5)*2.;gl_FragColor=vec4(hour(mix(vec3(.66,.80,.92),vec3(1.),smoothstep(.95,.45,r-.3*(q.y-q.x)))),smoothstep(1.,.70,r)*much*.9);}`
          : `varying vec2 q;varying float much,dust,seed;uniform float time;${HOUR}${NOISE}void main(){vec2 p=(q-.5)*2.;float n=fb(p*1.5+seed+vec2(0.,-time*.18)),r=length(p)+.95*(n-.5),s=smoothstep(.92,.25,r)*smoothstep(1.,.70,length(p));
float l=clamp(.52-p.x*.38+p.y*.42+(n-.5)*1.3,0.,1.);vec3 c=mix(mix(vec3(.72,.80,.98),vec3(1.,.985,.96),l),mix(vec3(.57,.53,.68),vec3(.97,.91,.87),l),dust);gl_FragColor=vec4(hour(c),s*much);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = drops ? 4 : 3;
    group.add(m);
  };
  many(46, false);
  many(1300, true);
  return group;
}
