import * as T from "three";
import type { Table, Told } from "./data";

// The measures of element_house in model/parts.py.
const CW = 1.34;
const CH = 1.52;
const BASE = 7;
/** Its column and its row, as element_at in model/parts.py. The two long rows below are 8 and 9. */
export const placeOf = (z: number): [column: number, row: number] => {
  const ROWS = [
      [1, 2],
      [3, 10],
      [11, 18],
      [19, 36],
      [37, 54],
      [55, 86],
      [87, 118],
    ] as const,
    row = ROWS.findIndex(([a, b]) => z >= a && z <= b) + 1,
    i = z - (ROWS[row - 1]?.[0] ?? 1);
  if (row === 1) return [i ? 18 : 1, 1];
  if (row < 4) return [i < 2 ? i + 1 : i + 11, row];
  if (row < 6) return [i + 1, row];
  return i < 2 ? [i + 1, row] : i < 17 ? [i + 1, row + 2] : [i - 13, row];
};
const middle = (z: number) => {
  const [c, r] = placeOf(z);
  return r < 8
    ? { x: (c - 9.5) * CW, y: BASE + CH * (7 - r + 0.5), h: CH, out: 0.16 }
    : { x: (c - 10) * CW, y: BASE - 0.62 - (r - 8) * 1.42 - 0.28, h: 1.34, out: 1.26 };
};

/**
 * The house that is the periodic table: a touch on an element lights it, and says its name and where one meets it in life.
 * The words are in model/elements_he.json and the colours in model/element_colours.json. `mesh` is the painted house.
 */
export function table({
  words,
  mesh,
  spot: [X, Y, Z, turn],
  time,
}: Table & { mesh: T.Mesh; time: { value: number } }) {
  const ray = new T.Raycaster(),
    group = new T.Group(),
    u = { tint: { value: new T.Color() }, show: { value: 0 }, time, size: { value: new T.Vector2() } };
  group.position.set(X, Y, Z);
  group.rotation.y = turn;
  group.updateMatrixWorld(true);
  const back = group.matrixWorld.clone().invert(),
    lit = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: u,
        vertexShader:
          "uniform vec2 size;varying vec2 q;void main(){q=position.xy*size;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*size,0.,1.);}",
        // A line of light round the tile, and its glow on the wall
        fragmentShader: `uniform vec3 tint;uniform float show,time;uniform vec2 size;varying vec2 q;void main(){vec2 half_=size*.5-.55,d=abs(q)-half_;float e=length(max(d,0.))+min(max(d.x,d.y),0.);
 float line=smoothstep(.05,.015,abs(e)),glow=exp(-abs(e)*(e>0.?6.5:9.))*.55,edge=smoothstep(.55,.30,e);gl_FragColor=vec4((mix(tint,vec3(1.),.55)*line+tint*glow*(.9+.1*sin(time*2.4)))*show*edge,1.);}`,
      }),
    );
  lit.visible = false;
  lit.renderOrder = 3;
  group.add(lit);
  let on: number | null = null;
  let want = 0;
  // As long as somebody builds a molecule before it the wall is darker, and only the windows of the atoms they use stay lit.
  const calmer = {
    quiet: { value: 0 },
    wins: { value: [1, 8, 6].map((z) => new T.Vector4(middle(z).x, middle(z).y, CW / 2, middle(z).h / 2)) },
    into: { value: back },
  };
  const painted = mesh.material;
  if (painted instanceof T.ShaderMaterial) {
    Object.assign(painted.uniforms, calmer);
    painted.fragmentShader = painted.fragmentShader
      .replace(
        "void main(){",
        "uniform float quiet;uniform vec4 wins[3];uniform mat4 into;vec3 lit_(vec3 p){vec3 q=(into*vec4(p,1.)).xyz;float k=0.;for(int i=0;i<3;i++){vec2 d=abs(q.xy-wins[i].xy)-wins[i].zw;k=max(k,1.-smoothstep(-.06,.02,max(d.x,d.y)));}return mix(vec3(1.),mix(p.y<4.?vec3(.34,.27,.33):vec3(.24,.25,.38),vec3(1.2),k),quiet);}void main(){",
      )
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=texture2D(map,vU);t.rgb*=lit_(vP);");
  }
  const choose = (z: number | null): Told | null => {
    on = z;
    want = z ? 1 : 0;
    const word = z ? words[z - 1] : undefined;
    if (!z || !word) return null;
    const m = middle(z);
    const [symbol, name, where, colour] = word;
    lit.position.set(m.x, m.y, m.out);
    u.size.value.set(CW * 0.9 + 1.1, m.h * 0.9 + 1.1);
    u.tint.value.set(colour).convertLinearToSRGB();
    return { key: `element-${z}`, name: `${name}, ${symbol}`, text: where };
  };
  return {
    group,
    choose,
    /** `quiet`: how dark the rest of the wall is, from 0 to 1. */
    step(dt: number, quiet: number) {
      calmer.quiet.value = quiet;
      u.show.value += (want - u.show.value) * (1 - Math.exp(-dt * 7));
      lit.visible = u.show.value > 0.01;
    },
    /** The element at a point of the screen (from 0 to 1, from the left and from the top), when none of `rest` hides it. */
    tap(x: number, y: number, cam: T.Camera, rest: readonly T.Object3D[]): Told | null {
      ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam);
      const hit = ray.intersectObjects([mesh, ...rest], false)[0];
      if (!hit || hit.object !== mesh || hit.distance > 34) return choose(null);
      const p = hit.point.clone().applyMatrix4(back);
      if (p.z < -0.3) return choose(null);
      for (let z = 1; z <= 118; z++) {
        const m = middle(z);
        if (Math.abs(p.x - m.x) < CW / 2 && Math.abs(p.y - m.y) < m.h / 2) return choose(z);
      }
      return choose(null);
    },
    /** How much the eye should still rise, so that the chosen tile stands under its words and not behind them. */
    rise(cam: T.PerspectiveCamera): number {
      if (!on || !want) return 0;
      const p = lit.getWorldPosition(new T.Vector3()).project(cam);
      return Math.max(0, p.y * 0.5 - 0.02 + (cam.aspect < 1 ? 0 : 0.02));
    },
    near: (key: string) => key === `element-${on}`,
  };
}
