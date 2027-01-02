import * as T from "three";
import { BULB, LAMPS, ORDER, RISE } from "./way";

/** How many of them there are, and how wide one is with open wings, in metres. */
export const MOTHS = 6;
const WIDE = 0.46;

/**
 * The moths of the first lamp. Each circuit that works brings one more, so one sees how far one has come, and nothing about the lamp itself
 * changes: it shines as it always does. While it shines they fly around it, and while it is dark they sit on the iron below its glass and wait.
 * They are drawn by the graphics card, so they are sharp from near and cost no triangles.
 */
export class Moths {
  readonly mesh: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u = {
    h: { value: 1 },
    time: { value: 0 },
    fly: { value: 0 },
    /** So many are there, and the part is how near the next one has come. */
    many: { value: 0 },
  };

  constructor() {
    const lamp = LAMPS[ORDER[0] ?? 0] ?? { x: 0, z: 0 };
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(MOTHS * 3), 3));
    g.setAttribute(
      "nth",
      new T.Float32BufferAttribute(
        Float32Array.from({ length: MOTHS }, (_, i) => i),
        1,
      ),
    );
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: this.#u,
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float h,time,fly,many;attribute float nth;varying float vFlap,vTurn,vWarm;void main(){
float here=clamp(many-nth,0.,1.),a=nth*2.399,t=time*(1.05+.17*mod(nth,3.))*(mod(nth,2.)<.5?1.:-1.)+a;
// Around the glass, never on the same way twice, and a little shaky.
vec3 round=vec3(cos(t)*(.78+.1*mod(nth,4.)),.18+.34*sin(t*1.7+a)+.05*sin(time*9.+a*3.),sin(t)*(.78+.1*mod(nth,4.)));
// Where it sits on the iron below the glass: two on the cap, and the others down the post, once on this side and once on that one.
float s=mod(nth,2.)<.5?2.:-.3,far=nth<1.5?.33:.13;vec3 sits=vec3(cos(s)*far,-1.-.36*nth-.06*sin(a*7.),sin(s)*far);
vec3 p=vec3(${lamp.x.toFixed(3)},${(RISE + BULB).toFixed(3)},${lamp.z.toFixed(3)})+mix(sits,round,fly)+vec3(3.2*cos(a),2.6,4.)*pow(1.-here,2.);
vFlap=mix(.72,abs(sin(time*17.+a*5.)),max(fly,1.-here));vTurn=mix(a,.5*sin(t*1.3),fly);vWarm=fly;
vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=here>.001?h*projectionMatrix[1][1]*.5*${WIDE.toFixed(2)}/max(.1,-v.z):0.;v.z+=.12;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `precision highp float;varying float vFlap,vTurn,vWarm;
// How far a point is outside a shape with four corners, the other way round from a clock.
float edge(vec2 p,vec2 a,vec2 b){vec2 e=normalize(b-a);return dot(p-a,vec2(e.y,-e.x));}
float four(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){return max(max(edge(p,a,b),edge(p,b,c)),max(edge(p,c,d),edge(p,d,a)));}
void main(){vec2 q=(gl_PointCoord-.5)*2.;q.y=-q.y;float c=cos(vTurn),s=sin(vTurn);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
float open=mix(.28,1.,vFlap),px=fwidth(q.y)*.8;vec2 w=vec2(abs(q.x)/open,q.y);
// A long wing in front and a round one behind it on each side, a thick soft body, and two feelers.
float up=four(w,vec2(.0,-.06),vec2(.60,-.10),vec2(.80,.34),vec2(.0,.26))-.06,low=four(w,vec2(.06,-.34),vec2(.36,-.44),vec2(.50,-.14),vec2(.0,.0))-.07,wing=min(up,low),body=(length((q-vec2(0.,.0))/vec2(.085,.40))-1.)*.085;
vec2 f=vec2(abs(q.x)-.05-.35*max(0.,q.y-.36),q.y-.48);float feel=max(abs(f.x)-.006,abs(f.y)-.12),d=min(wing,min(body,feel));
vec3 pale=mix(vec3(.60,.62,.74),vec3(1.,.86,.60),vWarm);
// A darker band along the edge of each wing, and a dot in the middle of it.
vec3 col=mix(pale,pale*.66,max(smoothstep(-.10,-.07,wing)*.7,smoothstep(.085,.06,length(w-vec2(.46,.10)))));
col=mix(col,pale*.48,smoothstep(px,-px,body));col=mix(col,vec3(.075,.06,.10),max(smoothstep(.022+px,.022-px,abs(wing-.012))*step(0.,body),smoothstep(.020+px,.020-px,abs(body))));
float a=smoothstep(.034+px,.034-px,d);if(a<.01)discard;gl_FragColor=vec4(col,a);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }
  /** `many`: how many came, `fly`: how much the lamp shines, `high`: how many real pixels high the picture is. */
  set(many: number, fly: number, dt: number, high: number) {
    this.mesh.visible = many > 0;
    this.#u.many.value = many;
    // They settle slowly, and rise at once.
    const to = Math.min(1, fly * 1.2);
    const now = this.#u.fly.value;
    this.#u.fly.value = dt ? now + (to - now) * Math.min(1, dt * (to > now ? 5 : 1.6)) : now || to;
    this.#u.time.value += dt;
    this.#u.h.value = high;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
