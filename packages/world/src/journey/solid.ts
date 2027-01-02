import * as T from "three";

/** How something stands in the light: its own colour, the colour of its shade, and how much it shines. */
export interface Look {
  color: string;
  shade: string;
  shine: number;
  /** A painting that lies on it. */
  map?: T.Texture;
}
const vertexShader =
  "varying vec3 n,eye;varying vec2 u;void main(){u=uv;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}";
const fragmentShader = `uniform vec3 color,shade,sun,dim;uniform float shine;
#ifdef PAINTED
uniform sampler2D map;
#endif
varying vec3 n,eye;varying vec2 u;
void main(){vec3 N=normalize(n);float k=smoothstep(-.12,.32,dot(N,sun));vec3 c=color*mix(shade,vec3(1.),k);
#ifdef PAINTED
 c*=texture2D(map,u).rgb;
#endif
 c+=shine*smoothstep(.25,.6,pow(max(0.,dot(N,normalize(sun+normalize(eye)))),38.));gl_FragColor=vec4(c*dim,1.);
 #include <colorspace_fragment>
}`;
const inkVertex =
  "uniform float thick;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);p.xyz+=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal)*thick;gl_Position=projectionMatrix*viewMatrix*p;}";
const inkFragment =
  "uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);\n#include <colorspace_fragment>\n}";

/** What is built in a room: solid things in two steps of light, each with a line of ink around it. */
export class Solids {
  readonly #sun: T.Vector3;
  readonly #own: { dispose(): void }[] = [];
  /** How much of the light is left, when it gets dark. */
  readonly dim = new T.Color(1, 1, 1);
  /** `sun`: where the light comes from, in the street. */
  constructor(sun: T.Vector3) {
    this.#sun = sun;
  }
  /** The same thing at so many places. `thick`: its line of ink, in metres. */
  add(
    to: T.Object3D,
    g: T.BufferGeometry,
    look: Look,
    at: readonly (readonly [x: number, y: number, z: number])[],
    thick: number,
  ) {
    const put = (m: T.InstancedMesh) => {
      const one = new T.Matrix4();
      at.forEach((p, i) => {
        m.setMatrixAt(i, one.makeTranslation(...p));
      });
      m.frustumCulled = false;
      to.add(m);
      this.#own.push(m, m.material as T.Material);
    };
    const { color, shade, shine, map } = look;
    const uniforms = {
      color: { value: new T.Color(color) },
      shade: { value: new T.Color(shade) },
      shine: { value: shine },
      sun: { value: this.#sun },
      dim: { value: this.dim },
      map: { value: map ?? null },
    };
    this.#own.push(g);
    const defines: Record<string, string> = map ? { PAINTED: "" } : {};
    put(
      new T.InstancedMesh(
        g,
        new T.ShaderMaterial({ uniforms, defines, vertexShader, fragmentShader }),
        at.length,
      ),
    );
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
    for (const o of this.#own) o.dispose();
  }
}
