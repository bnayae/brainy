import * as T from "three";

type Point = readonly [number, number, number];
/** Small bulbs on cables over the street: from, to, how low they hang, and how many there are. */
const CABLES: readonly (readonly [Point, Point, number, number])[] = [
  [[-6.9, 12.2, -3.5], [6.9, 13.6, -7.5], 1.7, 15],
  [[-7.2, 11.2, -14], [6.9, 12.6, -11.5], 1.5, 14],
];
const DARK = new T.Color("#5b6784");
const WARM = new T.Color("#ffdca0");

/** They hang over the street also while there is no power: then they are grey glass. */
export class Strings {
  readonly group = new T.Group();
  readonly halo: T.Points<T.BufferGeometry, T.PointsMaterial>;
  readonly #bulbs: T.MeshBasicMaterial;

  constructor() {
    const bulbs: T.Vector3[] = [];
    const ropes = new T.MeshBasicMaterial({ color: "#12121c" });
    for (const [a, b, sag, count] of CABLES) {
      const at = (t: number) =>
        new T.Vector3(...a)
          .lerp(new T.Vector3(...b), t)
          .setY(a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t));
      const line = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
      this.group.add(new T.Mesh(new T.TubeGeometry(line, 24, 0.022, 3), ropes));
      for (let i = 1; i < count; i++) bulbs.push(at(i / count).add(new T.Vector3(0, -0.16, 0)));
    }
    this.#bulbs = new T.MeshBasicMaterial({ color: DARK });
    const all = new T.InstancedMesh(
      new T.SphereGeometry(0.1, 6, 4).scale(1, 1.35, 1),
      this.#bulbs,
      bulbs.length,
    );
    bulbs.forEach((p, i) => {
      all.setMatrixAt(i, new T.Matrix4().makeTranslation(p));
    });
    all.frustumCulled = false;
    this.group.add(all);
    const points = new T.BufferGeometry().setFromPoints(bulbs);
    this.halo = new T.Points(
      points,
      new T.PointsMaterial({
        size: 0.95,
        color: "#ffb45c",
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: 0,
      }),
    );
    // A soft round light, and not a square.
    this.halo.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb*=pow(max(0.,1.-length(gl_PointCoord-.5)*2.),2.4);",
      );
    };
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 5;
    this.group.add(this.halo);
  }
  set(much: number) {
    this.#bulbs.color.lerpColors(DARK, WARM, much);
    this.halo.material.opacity = 0.8 * much;
    this.halo.visible = much > 0.01;
  }
  dispose() {
    for (const o of this.group.children)
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
        if (o instanceof T.InstancedMesh) o.dispose();
      }
  }
}
