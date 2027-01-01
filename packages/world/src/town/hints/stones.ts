import * as T from "three";
import { chance } from "../../ways/kit";
import { placeById } from "../places";
import type { MakeHint } from "./hint";

/** Which stones of the picture on the ground are the head of the fox, and where on it that corner begins. */
const HEAD = `
.#......#..................
.##.....##.................
.###....##.................
..###...###................
..####..####...............
..#####.####...............
...##########..............
...###########.............
...############............
..###############..........
..#########.######.........
.####################......
.#####################.....
.######################....
##########################.
############...............`
  .trim()
  .split("\n");
const [LEFT, TOP, STONE] = [0.645, 0.135, 0.0105];
/** What it turns around in the picture, how large it stands next to how it lies, and how thick a stone is, in metres. */
const [MID, FOOT] = [0.785, 0.42];
const LARGE = 0.6;
const THICK = 0.07;
/** Where it stands: aside of the way onto the picture, and so high. */
const X = 11.9;
const HIGH = 1.15;
/** How long all of them are on their way, in seconds. */
const LONG = 5.3;
/** Nobody walks through it: so near they go down again. */
const SHUNS = 1.7;

/** To the mosaic: some of its stones come up from the ground and are a head that looks around. */
export const make: MakeHint = async ({ kit, data, picture }) => {
  const lies = placeById("geometry")?.lying;
  const gate = data.gates.find((g) => g.to === lies?.to);
  if (!lies || !gate) throw new Error("There is no mosaic here");
  const map = await picture(lies.done);
  const tall = STONE * (lies.wide / lies.deep);
  const cells = HEAD.flatMap((row, j) =>
    [...row].flatMap((c, i) => (c === "#" ? [[LEFT + i * STONE, TOP + j * tall] as const] : [])),
  );
  const box = new T.BoxGeometry(1, 1, 1);
  const g = new T.InstancedBufferGeometry();
  g.index = box.index;
  g.setAttribute("position", box.getAttribute("position"));
  g.setAttribute("normal", box.getAttribute("normal"));
  g.setAttribute("uv", box.getAttribute("uv"));
  g.instanceCount = cells.length;
  const lie = new Float32Array(cells.length * 4);
  const goal = new Float32Array(cells.length * 4);
  const own = new Float32Array(cells.length * 4);
  const back = gate.z - lies.deep;
  cells.forEach(([u, v], i) => {
    const [a, b] = [u + STONE / 2, v + tall / 2];
    lie.set([gate.x + (a - 0.5) * lies.wide, back + b * lies.deep, u, v], i * 4);
    const y = (FOOT - b) * lies.deep * LARGE;
    // The lowest of them come first.
    const late = 1.6 - ((v - TOP) / 0.3) * 1.6 + chance(i) * 1.1 + ((u - LEFT) / 0.28) * 1.2;
    goal.set([(a - MID) * lies.wide * LARGE, y, late, 0], i * 4);
    own.set([chance(i, 3), chance(i, 4), chance(i, 5), chance(i, 6)], i * 4);
  });
  for (const [name, all] of Object.entries({ lie, goal, own }))
    g.setAttribute(name, new T.InstancedBufferAttribute(all, 4));
  const z = back + FOOT * lies.deep + 1.2;
  const size = STONE * lies.wide * LARGE * 0.97;
  const go = { value: 0 };
  const stones = kit.pane(
    g,
    `void main(){vec3 c=pow(texture2D(map,vec2(vU.x,1.-vU.y)).rgb,vec3(.94))*1.06;vec3 n=normalize(vN);float e=max(abs(vO.x),abs(vO.y)),front=step(.49,abs(vO.z));c*=mix(.62,1.16,smoothstep(-.1,.35,dot(n,normalize(vec3(.62,.6,.6)))));c*=mix(1.,.52,front*smoothstep(.44,.475,e));if(front<.5)c*=.62;gl_FragColor=vec4(c,1.);}`,
    { map: { value: map }, go, stone: { value: new T.Vector2(STONE, tall) } },
    {
      vertexShader: `attribute vec4 lie,goal,own;uniform float go;uniform vec2 stone;varying vec3 vP,vO,vN;varying vec2 vU;
mat3 about(vec3 a){vec3 s=sin(a),c=cos(a);return mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);}
void main(){float k=smoothstep(0.,1.25,go-goal.z),lift=sin(k*3.14159);vec3 a=vec3(lie.x,-.005,lie.y),b=vec3(${X.toFixed(2)}+goal.x,${HIGH.toFixed(2)}+goal.y,${z.toFixed(3)}-.16*goal.y),p=mix(a,b,k);p.y+=lift*.25;p.x+=lift*.25*(own.x-.5);
mat3 r=about(vec3(mix(-1.5707963,-.16,k),0.,0.))*about(vec3(lift*1.8*(own.y-.2),lift*1.4*(own.z-.5),lift*.8*(own.w-.5)));vO=position;vU=lie.zw+vec2(position.x+.5,.5-position.y)*stone;vN=r*normal;
// Until it goes, it is the stone that lies there.
float big=mix(${(1 / LARGE).toFixed(4)},1.,k);p+=r*(position*vec3(${size.toFixed(4)}*big,${size.toFixed(4)}*big,${THICK}*step(.001,k)));vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    },
  );
  stones.frustumCulled = false;
  const shade = kit.pane(
    new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2),
    "void main(){gl_FragColor=vec4(.03,.02,.1,.5*go*smoothstep(1.,.1,length(vO.xz)));}",
    { go: { value: 0 } },
    { transparent: true, depthWrite: false },
  );
  shade.scale.set(1.5, 1, 0.75);
  shade.position.set(X, 0.05, z);
  shade.renderOrder = 2;
  const group = new T.Group();
  group.add(stones, shade);
  return {
    group,
    at: new T.Vector3(X, 1.9, z),
    low: 1,
    wide: 1.3,
    wakes: [8.4, 7],
    step({ dt, near, calm, who }) {
      const up = near > 0.25 && Math.hypot(who.x - X, who.z - z) > SHUNS;
      go.value = Math.min(LONG, Math.max(0, go.value + (up ? dt : -dt * 2.4)));
      // Where nothing moves, they are there or they aren't.
      if (calm) go.value = up ? LONG : 0;
      (shade.material.uniforms.go as T.IUniform<number>).value = go.value / LONG;
      group.visible = go.value > 0;
    },
    dispose: () => map.dispose(),
  };
};
