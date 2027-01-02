import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HOUR, ink, LIT, NOISE } from "./light";
import { POSTS, TIED, WHEEL } from "./place";
import type { Now } from "./valley";

type At = readonly [x: number, y: number, z: number];
/** A bar from here to there. */
export const bar = (from: At, to: At, thick: number, thin = thick, sides = 12): T.BufferGeometry => {
  const [a, b] = [new T.Vector3(...from), new T.Vector3(...to)];
  const way = b.clone().sub(a);
  const g = new T.CylinderGeometry(thin, thick, way.length(), sides, 1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.clone().normalize()));
  return g.translate(...a.add(b).multiplyScalar(0.5).toArray());
};
const ball = (at: At, wide: number): T.BufferGeometry => new T.SphereGeometry(wide, 14, 8).translate(...at);
/** Turned on a lathe: how far from its middle, and how high. */
export const turned = (line: readonly (readonly [r: number, y: number])[]): T.BufferGeometry => {
  const points = line.map(([r, y]) => new T.Vector2(r, y));
  return new T.LatheGeometry(new T.SplineCurve(points).getPoints(Math.ceil(line.length * 1.5)), 10);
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
/** The sun on the wheel is of brass too, and the more heat one gives, the more it shines. */
const SUNNY = BRASS.replace("uniform float fire;", "uniform float fire,sunny;").replace(
  "gl_FragColor=vec4(c,1.)",
  "float k=smoothstep(0.,.9,sunny);c=mix(c*1.1,mix(vec3(1.,.58,.10),vec3(1.,.90,.46),clamp(dot(n,-e)*1.3-.25,0.,1.)),k);gl_FragColor=vec4(c,1.)",
);
/** And the frost is of pale silver. */
const FROST = `${BEGIN}uniform float sunny;void main(){vec3 n=normalize(vN),e=normalize(vP-cameraPosition),r=reflect(e,n);vec3 c=mix(vec3(.34,.50,.78),vec3(.86,.95,1.),smoothstep(-.4,.7,r.y));c+=vec3(1.)*smoothstep(.90,.985,max(0.,dot(r,SUN)))*.6;gl_FragColor=vec4(hour(c)*(1.-.25*sunny),1.);}`;
/** Dark wood with its grain. */
export const WOOD = `${BEGIN}void main(){vec3 n=normalize(vN);float g=vn(vec2(vO.y*5.,(vO.x+vO.z)*60.))*.6+vn(vec2(vO.y*16.,(vO.x-vO.z)*120.))*.4;vec3 c=lit(mix(vec3(.25,.15,.14),vec3(.58,.36,.25),g*.8+.1),n,1.);vec3 e=normalize(cameraPosition-vP);c+=vec3(1.,.86,.66)*pow(max(0.,dot(reflect(-e,n),SUN)),18.)*.16;gl_FragColor=vec4(hour(c),1.);}`;
const ROPE = `${BEGIN}void main(){vec3 n=normalize(vN);float twist=sin(vP.z*95.+vP.y*60.+n.y*3.);vec3 c=lit(mix(vec3(.50,.38,.26),vec3(.86,.72,.50),.5+.5*twist),n,1.);gl_FragColor=vec4(hour(c),1.);}`;

export interface Stands {
  group: T.Group;
  /** What goes round: its middle is the middle of the wheel. */
  wheel: T.Group;
  /** How brightly the lantern in the wheel lights the brass around it. */
  fire: T.IUniform<number>;
  /** How far the wheel was turned to the sun, from 0 to 1. The sun on it shines so much. */
  sunny: T.IUniform<number>;
  dispose(): void;
}

/**
 * The wheel with its rings, spokes and handles, what carries it, and the posts with their rope: real things and not a part
 * of the painting, so that the light goes round them and their edges stay clean from every side and at every size.
 */
export function stands(now: Now): Stands {
  const [group, wheel] = [new T.Group(), new T.Group()];
  const fire = { value: 0 };
  const sunny = { value: 0 };
  const all: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  const add = (g: T.BufferGeometry, fragmentShader: string, into = group, wide = 0.0085) => {
    const uniforms = { ...now, fire, sunny };
    const skin = new T.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader });
    const round = new T.ShaderMaterial({ uniforms, side: T.BackSide, ...ink("vec3(.10,.06,.11)", wide) });
    for (const m of [new T.Mesh(g, skin), new T.Mesh(g, round)]) {
      all.push(m);
      into.add(m);
    }
  };

  const { x, y, z, r } = WHEEL;
  const ring = (wide: number, thick: number, round = 7) => new T.TorusGeometry(wide, thick, round, 52);
  const spokes: T.BufferGeometry[] = [];
  const knobs: T.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const turn = (g: T.BufferGeometry) => g.rotateZ(-a);
    spokes.push(turn(bar([0, 0.27, 0], [0, r, 0], 0.021)));
    knobs.push(turn(new T.TorusGeometry(0.03, 0.011, 5, 10).rotateX(Math.PI / 2).translate(0, r - 0.055, 0)));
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
    knobs.push(turn(new T.CylinderGeometry(0.034, 0.034, 0.03, 12).translate(0, r + 0.042, 0)));
  }
  add(joined(spokes), WOOD, wheel, 0.0075);
  add(joined([ring(r, 0.04, 9), ring(0.8 * r, 0.018), ring(0.4 * r, 0.024), ...knobs]), BRASS, wheel);
  wheel.position.set(x, y, z);
  group.add(wheel);

  // What it is turned between: the sun above, and the frost below. They stand on the lantern and don't go round with it.
  const [sun, frost] = [0.79, -0.79].map((a) => new T.Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.06));
  const on = (g: T.BufferGeometry, at: T.Vector3) => g.translate(x + at.x, y + at.y, z + at.z);
  const arm = (at: T.Vector3) => bar([at.x * 0.62, at.y * 0.62, 0.03], [at.x * 0.9, at.y * 0.9, 0.05], 0.014);
  const rays = Array.from({ length: 8 }, (_, i) => {
    const g = new T.ConeGeometry(0.021, 0.058, 6).translate(0, 0.118, 0);
    return on(g.rotateZ((i * Math.PI) / 4), sun as T.Vector3);
  });
  const disc = new T.SphereGeometry(0.072, 18, 10).scale(1, 1, 0.55);
  add(joined([on(disc, sun as T.Vector3), ...rays]), SUNNY, group, 0.007);
  // Its light in the air, around the sun and around the lantern.
  for (const [at, wide, much] of [
    [sun as T.Vector3, 0.62, 0.85],
    [new T.Vector3(0, 0, 0.07), 1.5, 0.6],
  ] as const) {
    const glow = new T.Mesh(
      on(new T.PlaneGeometry(wide, wide), at),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { sunny, fire },
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 q;uniform float sunny,fire;void main(){float r=length(q);gl_FragColor=vec4(vec3(1.,.62,.22)*(exp(-r*r*9.)*.7+exp(-r*3.4)*.35)*smoothstep(1.,.5,r)*sunny*min(1.,fire*3.)*${much.toFixed(2)},1.);}`,
      }),
    );
    glow.renderOrder = 3;
    all.push(glow);
    group.add(glow);
  }
  const flake = Array.from({ length: 6 }, (_, i) => {
    const part = joined([
      bar([0, 0, 0], [0, 0.135, 0], 0.0115, 0.0115, 5),
      bar([0, 0.068, 0], [0.036, 0.104, 0], 0.0085, 0.0085, 5),
      bar([0, 0.068, 0], [-0.036, 0.104, 0], 0.0085, 0.0085, 5),
    ]);
    return on(part.rotateZ((i * Math.PI) / 3), frost as T.Vector3);
  });
  add(joined(flake), FROST, group, 0.007);
  add(
    joined([on(arm(sun as T.Vector3), new T.Vector3()), on(arm(frost as T.Vector3), new T.Vector3())]),
    BRASS,
  );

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
      brass.push(new T.CylinderGeometry(0.066, 0.066, 0.03, 12).translate(p.x, p.y + at, p.z));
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
        return new T.TubeGeometry(new T.QuadraticBezierCurve3(from, middle, to), 20, 0.027, 7);
      }),
    ),
    ROPE,
  );
  return {
    group,
    wheel,
    fire,
    sunny,
    dispose() {
      for (const m of all) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
