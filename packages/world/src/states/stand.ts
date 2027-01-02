import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HOUR, ink, LIT, NOISE } from "./light";
import { POSTS, TIED, WHEEL } from "./place";
import type { Now } from "./valley";

type At = readonly [x: number, y: number, z: number];
/** A bar from here to there. */
export const bar = (from: At, to: At, thick: number, thin = thick): T.BufferGeometry => {
  const [a, b] = [new T.Vector3(...from), new T.Vector3(...to)];
  const way = b.clone().sub(a);
  const g = new T.CylinderGeometry(thin, thick, way.length(), 12, 1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.clone().normalize()));
  return g.translate(...a.add(b).multiplyScalar(0.5).toArray());
};
const ball = (at: At, wide: number): T.BufferGeometry => new T.SphereGeometry(wide, 16, 10).translate(...at);
/** Turned on a lathe: how far from its middle, and how high. */
export const turned = (line: readonly (readonly [r: number, y: number])[]): T.BufferGeometry => {
  const points = line.map(([r, y]) => new T.Vector2(r, y));
  return new T.LatheGeometry(new T.SplineCurve(points).getPoints(line.length * 2), 12);
};
export const joined = (parts: T.BufferGeometry[]) => {
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
};

export const VERTEX =
  "varying vec3 vN,vP,vO;void main(){vO=position;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}";
const BEGIN = `varying vec3 vN,vP,vO;${HOUR}${NOISE}${LIT}`;
/** Old brass: it mirrors the bright sky, the dark rocks and the snow below, and the lantern in the wheel. */
export const BRASS = `${BEGIN}uniform float fire;void main(){vec3 n=normalize(vN),e=normalize(vP-cameraPosition),r=reflect(e,n);float g=(vn(vO.xy*vec2(31.,37.)+vO.z*23.)-.5)*.12,h=r.y+g;
vec3 c=mix(vec3(.30,.13,.09),vec3(.60,.32,.13),smoothstep(-.8,-.1,h));c=mix(c,vec3(.25,.12,.10),smoothstep(-.08,.10,h)*smoothstep(.52,.22,h)*.8);c=mix(c,vec3(.90,.60,.27),smoothstep(.26,.78,h));
float l=dot(n,SUN);c*=mix(vec3(.66,.60,.86),vec3(1.16,1.06,.92),smoothstep(-.25,.45,l));float s=max(0.,dot(r,SUN));c+=vec3(1.,.92,.70)*(smoothstep(.93,.985,s)*.85+pow(s,8.)*.25);
c=hour(c);vec3 o=vec3(${WHEEL.x.toFixed(2)},${WHEEL.y.toFixed(2)},${(WHEEL.z + 0.1).toFixed(2)})-vP;float d=length(o);c+=vec3(1.,.58,.20)*fire*(.35+.65*max(0.,dot(n,o/d)))*exp(-d*d*9.)*.9;gl_FragColor=vec4(c,1.);}`;
/** Dark wood with its grain. */
export const WOOD = `${BEGIN}void main(){vec3 n=normalize(vN);float g=vn(vec2(vO.y*5.,(vO.x+vO.z)*60.))*.6+vn(vec2(vO.y*16.,(vO.x-vO.z)*120.))*.4;vec3 c=lit(mix(vec3(.25,.15,.14),vec3(.58,.36,.25),g*.8+.1),n,1.);vec3 e=normalize(cameraPosition-vP);c+=vec3(1.,.86,.66)*pow(max(0.,dot(reflect(-e,n),SUN)),18.)*.16;gl_FragColor=vec4(hour(c),1.);}`;
const ROPE = `${BEGIN}void main(){vec3 n=normalize(vN);float twist=sin(vP.z*95.+vP.y*60.+n.y*3.);vec3 c=lit(mix(vec3(.50,.38,.26),vec3(.86,.72,.50),.5+.5*twist),n,1.);gl_FragColor=vec4(hour(c),1.);}`;

export interface Stands {
  group: T.Group;
  /** What goes round: its middle is the middle of the wheel. */
  wheel: T.Group;
  /** How brightly the lantern in the wheel lights the brass around it. */
  fire: T.IUniform<number>;
  dispose(): void;
}

/**
 * The wheel with its rings, spokes and handles, what carries it, and the posts with their rope: real things and not a part
 * of the painting, so that the light goes round them and their edges stay clean from every side and at every size.
 */
export function stands(now: Now): Stands {
  const [group, wheel] = [new T.Group(), new T.Group()];
  const fire = { value: 0 };
  const all: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  const add = (g: T.BufferGeometry, fragmentShader: string, into = group, wide = 0.0085) => {
    const uniforms = { ...now, fire };
    const skin = new T.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader });
    const round = new T.ShaderMaterial({ uniforms, side: T.BackSide, ...ink("vec3(.10,.06,.11)", wide) });
    for (const m of [new T.Mesh(g, skin), new T.Mesh(g, round)]) {
      all.push(m);
      into.add(m);
    }
  };

  const { x, y, z, r } = WHEEL;
  const ring = (wide: number, thick: number) => new T.TorusGeometry(wide, thick, 10, 56);
  const spokes: T.BufferGeometry[] = [];
  const knobs: T.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const turn = (g: T.BufferGeometry) => g.rotateZ(-a);
    spokes.push(turn(bar([0, 0.27, 0], [0, r, 0], 0.021)));
    knobs.push(turn(new T.TorusGeometry(0.03, 0.011, 6, 14).rotateX(Math.PI / 2).translate(0, r - 0.055, 0)));
    // The handles are turned wood with a ring of brass.
    spokes.push(
      turn(
        turned([
          [0.02, 0],
          [0.03, 0.04],
          [0.025, 0.08],
          [0.039, 0.13],
          [0.034, 0.19],
          [0.001, 0.215],
        ]).translate(0, r + 0.02, 0),
      ),
    );
    knobs.push(turn(new T.CylinderGeometry(0.034, 0.034, 0.03, 16).translate(0, r + 0.042, 0)));
  }
  add(joined(spokes), WOOD, wheel, 0.0075);
  add(joined([ring(r, 0.04), ring(0.8 * r, 0.018), ring(0.4 * r, 0.024), ...knobs]), BRASS, wheel);
  wheel.position.set(x, y, z);
  group.add(wheel);

  const low = 0.01;
  const behind = z - 0.28;
  const wood = [
    bar([x, y, z - 0.36], [x, y, z - 0.03], 0.055),
    bar([x - 0.6, low + 0.05, behind], [x + 0.6, low + 0.05, behind], 0.055),
  ];
  const brass = [ball([x - 0.62, low + 0.05, behind], 0.085), ball([x + 0.62, low + 0.05, behind], 0.085)];
  for (const side of [-1, 1]) {
    wood.push(
      bar([x + side * 0.52, low - 0.04, behind], [x + side * 0.05, y + 0.02, behind], 0.06, 0.048),
      bar([x + side * 0.52, low, behind], [x + side * 0.52, low, z + 0.3], 0.05),
      ball([x + side * 0.52, low, z + 0.3], 0.05),
    );
  }
  for (const p of POSTS) {
    wood.push(bar([p.x, p.y, p.z], [p.x, p.y + 0.93, p.z], 0.056, 0.046));
    for (const at of [0.03, TIED - 0.05, TIED + 0.05, 0.92])
      brass.push(new T.CylinderGeometry(0.066, 0.066, 0.03, 16).translate(p.x, p.y + at, p.z));
    brass.push(ball([p.x, p.y + 1, p.z], 0.078));
  }
  add(joined(wood), WOOD);
  add(joined(brass), BRASS);

  // The rope hangs along the edge, from post to post.
  const posts = POSTS.map((p) => new T.Vector3(p.x, p.y + TIED, p.z));
  add(
    joined(
      posts.slice(1).map((to, i) => {
        const from = posts[i] as T.Vector3;
        const middle = from.clone().lerp(to, 0.5).setY(0.6);
        return new T.TubeGeometry(new T.QuadraticBezierCurve3(from, middle, to), 26, 0.027, 8);
      }),
    ),
    ROPE,
  );
  return {
    group,
    wheel,
    fire,
    dispose() {
      for (const m of all) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
