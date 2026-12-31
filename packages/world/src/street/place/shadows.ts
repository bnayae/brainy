import {
  BufferGeometry,
  DepthTexture,
  type Group,
  LessEqualCompare,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  UnsignedIntType,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { type Area, towards } from "./area";

/** The light on the ground is a picture of its own, and this is how many dots it has across. */
const LIGHT = 2048;

/**
 * The shadows of a day. Nothing in an area moves, so they are worked out once: how far the sun sees (for the walls),
 * and from that a picture of the light on the ground with soft edges, because the ground fills most of the screen.
 */
export function shadows(
  gl: WebGLRenderer,
  { mood, floor }: Area,
  casters: readonly { geometry: BufferGeometry; matrix?: Matrix4; trees?: Texture | null }[],
  fine: number,
  vertex: { standing: string; turning: string },
) {
  const { dir, middle, wide } = mood.sun;
  const sun = new Vector3(...towards(dir));
  const from = new Vector3(...middle).addScaledVector(sun, 180);
  const eye = new OrthographicCamera(-wide, wide, wide, -wide, 1, 400);
  eye.position.copy(from);
  eye.lookAt(new Vector3(...middle));
  eye.updateMatrixWorld(true);
  const cast = new Matrix4()
    .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(eye.projectionMatrix)
    .multiply(eye.matrixWorldInverse);

  const depth = new DepthTexture(fine, fine, UnsignedIntType);
  // The chip compares by itself, and mixes the four nearest answers.
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = LinearFilter;
  depth.magFilter = LinearFilter;
  const seen = new WebGLRenderTarget(fine, fine, { depthTexture: depth });
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false;
  const nothing = "varying vec2 vMap; void main() { gl_FragColor = vec4(1.0); }";
  const solid = new ShaderMaterial({ vertexShader: vertex.standing, fragmentShader: nothing, side: 2 });
  for (const { geometry, matrix, trees } of casters) {
    const m = new Mesh<BufferGeometry, ShaderMaterial>(
      geometry,
      trees === undefined
        ? solid
        : new ShaderMaterial({
            uniforms: { map: { value: trees }, from: { value: from }, time: { value: 0 } },
            vertexShader: vertex.turning,
            fragmentShader:
              "uniform sampler2D map; varying vec2 vMap; void main() { if (texture2D(map, vMap).a < 0.5) discard; gl_FragColor = vec4(1.0); }",
            side: 2,
          }),
    );
    if (matrix) m.matrixWorld.copy(matrix);
    m.frustumCulled = false;
    scene.add(m);
  }
  const before = gl.getRenderTarget();
  gl.setRenderTarget(seen);
  gl.clear();
  gl.render(scene, eye);

  // The light where the sun reaches the ground, and then made soft, first across and then along.
  const flat = new WebGLRenderTarget(LIGHT, LIGHT, { depthBuffer: false, minFilter: LinearFilter });
  const soft = new WebGLRenderTarget(LIGHT, LIGHT, { depthBuffer: false, minFilter: LinearFilter });
  const light = new WebGLRenderTarget(LIGHT, LIGHT, {
    depthBuffer: false,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  const all = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const first = new ShaderMaterial({
    uniforms: {
      depths: { value: depth },
      sunsEye: { value: cast },
      place: { value: new Vector3(middle[0], middle[2], 2 * wide) },
      step_: { value: new Vector2(floor.edge, floor.rise) },
    },
    depthTest: false,
    vertexShader: all,
    fragmentShader: /* glsl */ `
precision highp float;
varying vec2 at;
uniform highp sampler2DShadow depths;
uniform mat4 sunsEye;
uniform vec3 place;
uniform vec2 step_;
void main() {
  vec2 u = (at - 0.5) * place.z + place.xy;
  vec3 q = (sunsEye * vec4(u.x, (u.y < step_.x ? step_.y : 0.0) + 0.03, u.y, 1.0)).xyz;
  gl_FragColor = vec4(vec3(texture(depths, q - vec3(0.0, 0.0, 0.0009))), 1.0);
}`,
  });
  const blur = (map: Texture, x: number, y: number) =>
    new ShaderMaterial({
      uniforms: { map: { value: map }, by: { value: new Vector2(x, y).divideScalar(LIGHT) } },
      depthTest: false,
      vertexShader: all,
      fragmentShader: /* glsl */ `
varying vec2 at;
uniform sampler2D map;
uniform vec2 by;
void main() {
  float s = 0.0;
  for (int i = -4; i <= 4; i++) s += texture2D(map, at + by * float(i)).r / 9.0;
  gl_FragColor = vec4(vec3(${y ? "smoothstep(0.12, 0.88, s)" : "s"}), 1.0);
}`,
    });
  const sheet = new PlaneGeometry(2, 2);
  for (const [to, material] of [
    [flat, first],
    [soft, blur(flat.texture, 1, 0)],
    [light, blur(soft.texture, 0, 1)],
  ] as const) {
    const m = new Mesh(sheet, material);
    m.frustumCulled = false;
    gl.setRenderTarget(to);
    gl.render(new Scene().add(m), eye);
    material.dispose();
  }
  gl.setRenderTarget(before);
  sheet.dispose();
  flat.dispose();
  soft.dispose();
  for (const m of scene.children as Mesh<BufferGeometry, ShaderMaterial>[]) m.material.dispose();
  return {
    cast,
    depths: depth as Texture,
    light: light.texture,
    dispose() {
      seen.dispose();
      depth.dispose();
      light.dispose();
    },
  };
}
export type Shadows = ReturnType<typeof shadows>;

/** What stands here now, as something that throws a shadow. */
export const castersOf = (standing: readonly Group[]) => {
  const all: { geometry: BufferGeometry; matrix: Matrix4 }[] = [];
  for (const g of standing) {
    g.updateMatrixWorld(true);
    g.traverse((o: Object3D) => {
      if (o instanceof Mesh && o.userData.shared && o.geometry instanceof BufferGeometry)
        all.push({ geometry: o.geometry, matrix: o.matrixWorld });
    });
  }
  return all;
};
