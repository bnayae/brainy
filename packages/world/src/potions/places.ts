import * as T from "three";

/** Where one stands for each of three answers: on the floor before the cauldron, from the left. */
export const PLACES = [
  [-1.35, -1.7],
  [0, -1.7],
  [1.35, -1.7],
] as const;
/** Between two of them and nearer to the eye, so that no sign is hidden. One begins there, and comes back to it. */
export const START = [-0.68, -0.9] as const;
/** From where one sees all of the cauldron. */
export const ASIDE = [-1.55, -1.1] as const;
/** So close one stands in it. */
export const REACH = 0.52;
const WIDE = 0.43;
const DOTS = 320;

/** What lies on the floor in a place: lines in a square of 24, or a drop of colour. */
export interface Sign {
  drawing?: string;
  colour?: string;
  /** A number. */
  text?: string;
}

/** Three rings on the floor, as part of it. They light up when one stands in them. */
export class Places {
  readonly group = new T.Group();
  readonly #all: {
    mesh: T.Mesh;
    u: Record<"on" | "seen" | "gone", { value: number }>;
    page: T.CanvasTexture;
  }[];
  readonly #shape = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  /** In which of them one stands. */
  stands: number | null = null;
  /** Which are there, and which were tried and are closed. */
  there = false;
  readonly closed = new Set<number>();
  #time = 0;
  constructor() {
    this.#all = PLACES.map(([x, z]) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = DOTS;
      const page = new T.CanvasTexture(canvas);
      page.colorSpace = T.NoColorSpace;
      page.anisotropy = 4;
      const u = { on: { value: 0 }, seen: { value: 0 }, gone: { value: 0 } };
      const mesh = new T.Mesh(
        this.#shape,
        new T.ShaderMaterial({
          uniforms: { ...u, page: { value: page } },
          transparent: true,
          depthWrite: false,
          vertexShader:
            "varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: /* glsl */ `
uniform sampler2D page;
uniform float on, seen, gone;
varying vec2 at;
void main() {
  float r = length(at) * 1.25, w = fwidth(r);
  float ring = smoothstep(0.035 + w, 0.02, abs(r - 0.96));
  float inside = smoothstep(1.0, 0.96, r);
  vec4 sign = texture2D(page, vec2(at.x, -at.y) * 0.5 * 1.25 + 0.5);
  float shade = 0.34 * smoothstep(1.24, 0.8, r);
  // Warm light from under the floor for whoever stands in it.
  vec3 c = mix(vec3(0.04, 0.03, 0.07), vec3(1.0, 0.72, 0.28), on * inside * (0.35 + 0.4 * r));
  float a = max(shade, on * inside * 0.55);
  float halo = on * smoothstep(1.25, 0.98, r) * smoothstep(0.9, 1.0, r);
  c = mix(c, vec3(1.0, 0.8, 0.4), halo * 0.6);
  a = max(a, halo * 0.6);
  c = mix(c, sign.rgb / max(sign.a, 0.01), sign.a);
  a = max(a, sign.a);
  c = mix(c, mix(vec3(1.0), vec3(1.0, 0.9, 0.62), on), ring);
  a = max(a, ring * 0.95);
  gl_FragColor = vec4(c, a * seen * mix(1.0, 0.32, gone));
}`,
        }),
      );
      mesh.position.set(x, 0.012, z);
      mesh.scale.setScalar(WIDE * 1.25);
      mesh.renderOrder = -3;
      this.group.add(mesh);
      return { mesh, u, page };
    });
  }
  /** What lies in each of them. */
  signs(all: readonly Sign[]) {
    this.#all.forEach(({ page }, i) => {
      const canvas = page.image as HTMLCanvasElement;
      const c = canvas.getContext("2d");
      const sign = all[i];
      if (!c) return;
      c.clearRect(0, 0, DOTS, DOTS);
      if (sign?.colour) {
        c.beginPath();
        c.arc(DOTS / 2, DOTS / 2, DOTS * 0.33, 0, 7);
        c.fillStyle = sign.colour;
        c.fill();
        c.lineWidth = 7;
        c.strokeStyle = "rgba(16,10,24,.85)";
        c.stroke();
        c.beginPath();
        c.ellipse(DOTS * 0.4, DOTS * 0.38, DOTS * 0.09, DOTS * 0.055, -0.6, 0, 7);
        c.fillStyle = "rgba(255,255,255,.75)";
        c.fill();
      }
      if (sign?.text) {
        // It lies flat, so it is drawn higher than it is wide.
        c.save();
        c.translate(DOTS / 2, DOTS * 0.52);
        c.scale(1, 1.5);
        c.font = `700 ${DOTS * (sign.text.length > 2 ? 0.27 : 0.36)}px "Rubik Variable", sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineJoin = "round";
        c.lineWidth = 14;
        c.strokeStyle = "rgba(16,10,24,.6)";
        c.strokeText(sign.text, 0, 0);
        c.fillStyle = "#fff";
        c.fillText(sign.text, 0, 0);
        c.restore();
      }
      if (sign?.drawing) {
        const k = (DOTS * 0.56) / 24;
        const p = new Path2D(sign.drawing);
        c.save();
        c.translate(DOTS / 2 - 12 * k, DOTS / 2 - 12 * k);
        c.scale(k, k);
        c.lineCap = c.lineJoin = "round";
        for (const [w, s] of [
          [4.2, "rgba(16,10,24,.55)"],
          [2, "#fff"],
        ] as const) {
          c.lineWidth = w;
          c.strokeStyle = s;
          c.stroke(p);
        }
        c.restore();
      }
      page.needsUpdate = true;
    });
  }
  /** Which of them is here, or null. */
  at(x: number, z: number): number | null {
    const i = PLACES.findIndex(([a, b]) => Math.hypot(a - x, b - z) < REACH);
    return i < 0 ? null : i;
  }
  step(dt: number, calm: boolean) {
    this.#time += dt;
    const k = calm || !dt ? 1 : 1 - Math.exp(-dt * 7);
    this.#all.forEach(({ u, mesh }, i) => {
      const to = (v: { value: number }, goal: number) => {
        v.value += (goal - v.value) * k;
      };
      const closed = this.closed.has(i);
      to(u.seen, this.there ? 1 : 0);
      to(u.on, this.there && this.stands === i && !closed ? 1 : 0);
      to(u.gone, closed ? 1 : 0);
      mesh.visible = u.seen.value > 0.01;
    });
  }
  dispose() {
    this.#shape.dispose();
    for (const { mesh, page } of this.#all) {
      (mesh.material as T.Material).dispose();
      page.dispose();
    }
  }
}
