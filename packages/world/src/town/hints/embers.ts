import * as T from "three";
import { chance } from "../../ways/kit";
import { spots } from "../../ways/spots";
import type { MakeHint } from "./hint";

type Line = readonly (readonly [x: number, y: number])[];
/** What the embers draw over the cauldron, in metres from the middle: an anvil, and a hammer over it. */
const ANVIL: Line = [
  [-0.98, 0.3],
  [-0.5, 0.16],
  [-0.34, 0.04],
  [-0.2, -0.1],
  [-0.22, -0.24],
  [-0.44, -0.36],
  [-0.44, -0.48],
  [0.5, -0.48],
  [0.5, -0.36],
  [0.28, -0.24],
  [0.24, -0.1],
  [0.34, 0.06],
  [0.66, 0.1],
  [0.66, 0.3],
  [-0.98, 0.3],
];
const HEAD: Line = [
  [0.02, 0.6],
  [0.02, 0.96],
  [0.56, 0.96],
  [0.56, 0.6],
  [0.02, 0.6],
];
const SHAFT: Line = [
  [0.56, 0.82],
  [1.16, 1.04],
  [1.19, 0.94],
  [0.56, 0.7],
];
const LINES = [ANVIL, HEAD, SHAFT];
/** How high its middle is, how far apart two embers of a line are, and how many are on their way up. */
const HIGH = 3.05;
const APART = 0.033;
const RISING = 84;
const FLAMES = 12;

/** The same light for all of it: nothing here hides what is behind it. */
const LIGHT = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneFactor,
} as const;
/** To the right of whoever looks, along the ground. */
const RIGHT = "vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));";

/** To the forge: coals burn under the cauldron, and what flies up from them becomes its tools. */
export const make: MakeHint = ({ kit, data }) => {
  const spot = spots.square?.forge;
  const gate = data.gates.find((g) => g.to === "forge");
  const { x, z } = spot ?? gate ?? { x: 0, z: 0 };
  const near = { value: 0 };
  const time = { value: 0 };
  const high = { value: 1000 };
  const group = new T.Group();

  const glow = kit.pane(
    new T.CircleGeometry(2.9, 40).rotateX(-Math.PI / 2),
    "void main(){float d=length(vO.xz)/2.9;gl_FragColor=vec4(vec3(1.,.42,.12)*pow(max(0.,1.-d),1.7)*(.10+.85*near)*(.93+.07*vn(vec2(time*3.,1.))),1.);}",
    { near },
    LIGHT,
  );
  glow.position.set(x, 0.24, z);
  glow.renderOrder = 3;

  // All the flames are one shape. Each turns to whoever looks.
  const flames = new T.BufferGeometry();
  const corner: number[] = [];
  const foot: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < FLAMES; i++) {
    const a = (i / FLAMES) * Math.PI * 2 + 0.2;
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
    for (const c of [-1, -1, 1, -1, 1, 1, -1, 1]) corner.push(c);
    for (let k = 0; k < 4; k++)
      foot.push(Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.42 + 0.14 * chance(i), i * 3.7);
  }
  flames.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(FLAMES * 12), 3));
  flames.setAttribute("corner", new T.Float32BufferAttribute(corner, 2));
  flames.setAttribute("foot", new T.Float32BufferAttribute(foot, 4));
  flames.setIndex(index);
  const fire = kit.pane(
    flames,
    `void main(){float y=vU.y*.5+.5;vec2 p=vU;p.x+=(fbm(vec2(vU.x*1.6+vN.x,y*2.2-time*1.9))-.5)*1.1*y;float w=.78*pow(max(0.,1.-y),.62)*smoothstep(-.02,.2,y);float d=smoothstep(w,w*.25,abs(p.x))*step(.001,w);float n=fbm(vec2(p.x*2.4+vN.x,y*2.6-time*2.3));d*=smoothstep(.12,.5,n+.42-y*.62);gl_FragColor=vec4(mix(vec3(1.,.26,.05),vec3(1.,.8,.34),smoothstep(.25,.95,d*(1.15-y)))*d*.95*smoothstep(0.,.4,near),1.);}`,
    { near },
    {
      ...LIGHT,
      vertexShader:
        "attribute vec2 corner;attribute vec4 foot;varying vec3 vP,vO,vN;varying vec2 vU;uniform float near;void main(){vU=corner;vO=vP=vec3(0.);vN=vec3(foot.w);float h=foot.z*(.35+.65*near);vec4 p=modelViewMatrix*vec4(foot.x,.20+h,foot.y,1.);p.xy+=corner*vec2(.34,h);gl_Position=projectionMatrix*p;}",
    },
  );
  fire.position.set(x, 0, z);
  fire.renderOrder = 5;
  fire.frustumCulled = false;

  // A line that is hot, and the embers that lie along it.
  const dots: [number, number][] = [];
  const side: number[] = [];
  const at: number[] = [];
  const order: number[] = [];
  for (const line of LINES)
    line.slice(1).forEach(([bx, by], i) => {
      const [ax, ay] = line[i] as readonly [number, number];
      const long = Math.hypot(bx - ax, by - ay);
      const [nx, ny] = [-(by - ay) / long, (bx - ax) / long];
      const first = at.length / 3;
      order.push(...[0, 1, 2, 0, 2, 3].map((k) => first + k));
      for (const [px, py, s] of [
        [ax, ay, 1],
        [ax, ay, -1],
        [bx, by, -1],
        [bx, by, 1],
      ] as const) {
        at.push(px, py, 0);
        side.push(nx * s, ny * s);
      }
      const many = Math.max(1, Math.round(long / APART));
      for (let k = 0; k < many; k++) dots.push([ax + ((bx - ax) * k) / many, ay + ((by - ay) * k) / many]);
    });
  const wires = new T.BufferGeometry();
  wires.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  wires.setAttribute("side", new T.Float32BufferAttribute(side, 2));
  wires.setIndex(order);
  const wire = kit.pane(
    wires,
    "void main(){gl_FragColor=vec4(vec3(.95,.42,.10)*smoothstep(.45,1.,near)*(.9+.1*vn(vO.xy*3.+time)),1.);}",
    { near },
    {
      ...LIGHT,
      vertexShader: `attribute vec2 side;varying vec3 vP,vO,vN;varying vec2 vU;void main(){${RIGHT}vO=position;vU=vec2(0.);vec2 q=position.xy+side*.016;vec4 w=modelMatrix*vec4(0.,0.,0.,1.);w.xyz+=right*q.x;w.y+=q.y;vP=w.xyz;vN=vec3(0.);gl_Position=projectionMatrix*viewMatrix*w;}`,
    },
  );
  wire.position.set(x, HIGH, z);
  wire.renderOrder = 8;
  wire.frustumCulled = false;

  // Those that rise go round the cauldron first, and each ends at a place of its own in the drawing.
  const all = dots.length + RISING;
  const goal = new Float32Array(all * 3);
  const own = new Float32Array(all * 3);
  for (let i = 0; i < all; i++) {
    const rises = i >= dots.length;
    const k = i - dots.length;
    const [gx, gy] = dots[rises ? (k * 37) % dots.length : i] as [number, number];
    goal.set([gx, gy, rises ? 1 : 0], i * 3);
    own.set([chance(i, 2), chance(i, 3), chance(i, 5)], i * 3);
  }
  const embers = new T.BufferGeometry();
  embers.setAttribute("position", new T.BufferAttribute(goal, 3));
  embers.setAttribute("own", new T.BufferAttribute(own, 3));
  const sparks = new T.Points(
    embers,
    new T.ShaderMaterial({
      ...LIGHT,
      uniforms: { near, time, high },
      vertexShader: `attribute vec3 own;uniform float near,time,high;varying vec2 k;
void main(){${RIGHT}vec2 g=position.xy;vec3 a=vec3(0.,${HIGH.toFixed(2)},0.)+right*(g.x+.012*sin(time*3.+own.x*9.));a.y+=g.y+.012*sin(time*2.3+own.y*9.);float much=smoothstep(.5,1.,near)*(.8+.35*own.z),size=.062+.026*own.x;
if(position.z>.5){float life=fract(own.x+time*(.16+.1*own.y)),go=smoothstep(.45,1.,life),b=own.z*6.2831853+life*2.2,r=1.08+.28*own.y;vec3 c=vec3(sin(b)*r,.5+life*2.3,cos(b)*r);a=mix(c,a,go);much=smoothstep(0.,.1,life)*(1.-.5*go)*smoothstep(.15,.7,near);size=.03+.035*own.y;}
k=vec2(much,own.y);vec4 p=modelViewMatrix*vec4(a,1.);gl_PointSize=high*projectionMatrix[1][1]*size/max(.1,-p.z);gl_Position=projectionMatrix*p;}`,
      fragmentShader:
        "varying vec2 k;void main(){float d=length(gl_PointCoord-.5)*2.;float c=smoothstep(.34,.12,d),g=pow(max(0.,1.-d),2.4);vec3 w=mix(vec3(1.,.36,.06),vec3(1.,.86,.5),k.y);gl_FragColor=vec4((w*c+w*g*.34)*k.x,1.);}",
    }),
  );
  sparks.position.set(x, 0, z);
  sparks.renderOrder = 9;
  sparks.frustumCulled = false;
  group.add(glow, fire, wire, sparks);

  return {
    group,
    at: new T.Vector3(x, HIGH, z),
    low: 0.66,
    wide: 1.1,
    wakes: [7.5, 5.5],
    step(now) {
      near.value = now.near;
      time.value = kit.time.value = now.t;
      high.value = now.pixels;
      for (const o of [fire, wire, sparks]) o.visible = now.near > 0;
    },
  };
};
