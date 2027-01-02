import * as T from "three";
import type { Ways } from "../inside";

/** The window in the hull: from the left, from the bottom, to the right, to the top, and how round its corners are. */
export const windows: Ways<readonly [number, number, number, number, number]> = {
  tall: [-1.72, 0.52, 1.72, 5.35, 0.8],
  wide: [-4.3, 0.62, 4.3, 3.62, 0.75],
};
const BRASS = { color: "#d9a13e", shade: "#8a5a3a", shine: 0.5 };
const RIVET = { color: "#b9b6ad", shade: "#6f5a50", shine: 0.5 };
const STEEL = { color: "#e9e4d8", shade: "#7f8fb0", shine: 0 };

const vertexShader =
  "varying vec3 n,eye;void main(){n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}";
const fragmentShader = `uniform vec3 color,shade,sun;uniform float shine;varying vec3 n,eye;
void main(){vec3 N=normalize(n);float k=smoothstep(-.12,.32,dot(N,sun));vec3 c=color*mix(shade,vec3(1.),k);
 c+=shine*smoothstep(.25,.6,pow(max(0.,dot(N,normalize(sun+normalize(eye)))),38.));gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
const inkVertex =
  "uniform float thick;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);p.xyz+=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal)*thick;gl_Position=projectionMatrix*viewMatrix*p;}";
const inkFragment =
  "uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);\n#include <colorspace_fragment>\n}";

/** The wall of the ship under the water line: steel, a ring of brass around the window, and a rail before it. */
export class Hull {
  readonly group = new T.Group();
  readonly #sun: T.Vector3;
  readonly #own: { dispose(): void }[] = [];

  constructor(tall: boolean, sun: T.Vector3) {
    this.#sun = sun;
    const [left, low, right, top, r] = windows[tall ? "tall" : "wide"];
    const edge = <P extends T.Path>(p: P): P => {
      p.moveTo(left + r, low);
      p.lineTo(right - r, low);
      p.quadraticCurveTo(right, low, right, low + r);
      p.lineTo(right, top - r);
      p.quadraticCurveTo(right, top, right - r, top);
      p.lineTo(left + r, top);
      p.quadraticCurveTo(left, top, left, top - r);
      p.lineTo(left, low + r);
      p.quadraticCurveTo(left, low, left + r, low);
      return p;
    };
    const wall = new T.Shape();
    const far = right + 7;
    wall.moveTo(-far, -0.1).lineTo(far, -0.1).lineTo(far, 9).lineTo(-far, 9).closePath();
    wall.holes.push(edge(new T.Path()));
    const steel = new T.ExtrudeGeometry(wall, { depth: 0.22, bevelEnabled: false, curveSegments: 16 });
    this.#add(steel, STEEL, [[0, 0, -0.95]], 0);

    const points = edge(new T.Path())
      .getSpacedPoints(tall ? 160 : 200)
      .map((p) => new T.Vector3(p.x, p.y, 0));
    points.pop();
    const curve = new T.CatmullRomCurve3(points, true);
    this.#add(new T.TubeGeometry(curve, tall ? 200 : 240, 0.075, 14, true), BRASS, [[0, 0, -0.68]], 0.012);
    const many = tall ? 46 : 60;
    const rivets = Array.from({ length: many }, (_, i): [number, number, number] => {
      const [p, q] = [curve.getPointAt(i / many), curve.getTangentAt(i / many)];
      return [p.x + q.y * 0.19, p.y - q.x * 0.19, -0.7];
    });
    this.#add(new T.SphereGeometry(0.03, 12, 8), RIVET, rivets, 0.007);
    const long = (right + 3) * 2;
    this.#add(
      new T.CylinderGeometry(0.045, 0.045, long, 16).rotateZ(Math.PI / 2),
      BRASS,
      [[0, 0.98, -0.42]],
      0.012,
    );
    const posts = tall ? [-1.5, 0, 1.5] : [-4.5, -3, -1.5, 0, 1.5, 3, 4.5];
    this.#add(
      new T.CylinderGeometry(0.035, 0.035, 0.98, 14),
      BRASS,
      posts.map((x): [number, number, number] => [x, 0.49, -0.42]),
      0.012,
    );
  }
  #add(g: T.BufferGeometry, look: typeof BRASS, at: readonly [number, number, number][], thick: number) {
    const put = (m: T.InstancedMesh) => {
      const one = new T.Matrix4();
      at.forEach((p, i) => {
        m.setMatrixAt(i, one.makeTranslation(...p));
      });
      m.frustumCulled = false;
      this.group.add(m);
      this.#own.push(m, m.material as T.Material);
    };
    const uniforms = {
      color: { value: new T.Color(look.color) },
      shade: { value: new T.Color(look.shade) },
      shine: { value: look.shine },
      sun: { value: this.#sun },
    };
    this.#own.push(g);
    put(new T.InstancedMesh(g, new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }), at.length));
    if (!thick) return;
    const ink = { thick: { value: thick }, ink: { value: new T.Color("#1c1620") } };
    put(
      new T.InstancedMesh(
        g,
        new T.ShaderMaterial({
          uniforms: ink,
          vertexShader: inkVertex,
          fragmentShader: inkFragment,
          side: T.BackSide,
        }),
        at.length,
      ),
    );
  }
  dispose() {
    this.group.removeFromParent();
    for (const o of this.#own) o.dispose();
  }
}
