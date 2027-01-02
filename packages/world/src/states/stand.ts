import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { POSTS, TIED, WHEEL } from "./place";
import { HOUR, type Now } from "./valley";

type At = readonly [x: number, y: number, z: number];
/** A bar from here to there, and a ball. */
const bar = (from: At, to: At, thick: number): T.BufferGeometry => {
  const [a, b] = [new T.Vector3(...from), new T.Vector3(...to)];
  return new T.TubeGeometry(new T.LineCurve3(a, b), 1, thick, 10);
};
const ball = (at: At, wide: number): T.BufferGeometry => new T.SphereGeometry(wide, 12, 8).translate(...at);

/**
 * What carries the wheel, and the posts of the rope: real things and not a part of the painting, so that their edges stay
 * clean from every side and at every size. Each has its line of ink.
 */
export function stands(now: Now): T.Group {
  const { x, y, z } = WHEEL;
  const low = 0.01;
  const behind = z - 0.28;
  const wood = [
    bar([x, y, z - 0.34], [x, y, z - 0.03], 0.06),
    bar([x - 0.6, low + 0.05, behind], [x + 0.6, low + 0.05, behind], 0.055),
  ];
  const bronze = [ball([x - 0.62, low + 0.05, behind], 0.085), ball([x + 0.62, low + 0.05, behind], 0.085)];
  for (const side of [-1, 1]) {
    wood.push(
      bar([x + side * 0.52, low - 0.04, behind], [x + side * 0.05, y + 0.02, behind], 0.055),
      bar([x + side * 0.52, low, behind], [x + side * 0.52, low, z + 0.3], 0.05),
      ball([x + side * 0.52, low, z + 0.3], 0.05),
    );
  }
  for (const p of POSTS) {
    bronze.push(bar([p.x, p.y, p.z], [p.x, p.y + 0.95, p.z], 0.045), ball([p.x, p.y + 1, p.z], 0.075));
    bronze.push(bar([p.x, p.y + TIED - 0.03, p.z], [p.x, p.y + TIED + 0.03, p.z], 0.062));
  }
  const group = new T.Group();
  const skins: [T.BufferGeometry[], dark: string, light: string, shine: number][] = [
    [wood, "vec3(.15,.09,.14)", "vec3(.50,.30,.24)", 0.12],
    [bronze, "vec3(.36,.17,.10)", "vec3(.93,.62,.28)", 0.75],
  ];
  for (const [all, dark, light, shine] of skins) {
    const g = mergeGeometries(all);
    for (const one of all) one.dispose();
    const skin = new T.ShaderMaterial({
      uniforms: { ...now },
      vertexShader:
        "varying vec3 vN,vP;void main(){vN=normal;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 vN,vP;${HOUR}void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float l=dot(n,normalize(vec3(-.55,.62,.42))),s=smoothstep(-.35,.15,l)*.62+smoothstep(.35,.75,l)*.38;
vec3 c=mix(${dark},${light},s);c+=vec3(1.,.86,.60)*pow(max(0.,dot(reflect(-e,n),normalize(vec3(-.55,.62,.42)))),14.)*${shine.toFixed(2)};gl_FragColor=vec4(hour(c),1.);}`,
    });
    const ink = new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: "void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position+normal*.013,1.);}",
      fragmentShader: "void main(){gl_FragColor=vec4(.085,.06,.10,1.);}",
    });
    group.add(new T.Mesh(g, skin), new T.Mesh(g, ink));
  }
  return group;
}
