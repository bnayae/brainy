import * as T from "three";
import { type Hour, NOISE } from "./light";
import { type Orbit, thrown } from "./motion";

/** From its middle to the sea, in metres, and where it hangs over the path. */
export const WIDE = 1.16;
export const MIDDLE = new T.Vector3(0, 3.0, -13.6);
/** From how high over its middle one throws, as a part of that: a mountain that is much too high, so that one sees it. */
const HIGH = 1.22;
const COLOURS = { lands: "#8fd0ff", round: "#ffd06a", away: "#ff9a86" } as const;
/** How far two dots of the way are from one another, in metres. */
const APART = 0.085;

/** A small earth with one high mountain, and the ways of what was thrown from it. */
export class Earth {
  readonly group = new T.Group();
  readonly #ball: T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
  readonly #ways = new Map<number, { dots: T.Points<T.BufferGeometry, T.ShaderMaterial>; orbit: Orbit }>();
  /** How much of it is there, from 0 to 1. */
  grown = 0;

  constructor(map: T.Texture | undefined, now: Hour, speeds: readonly number[]) {
    const u = { ...now, map: { value: map }, show: { value: 0 } };
    this.#ball = new T.Mesh(
      new T.SphereGeometry(1, 48, 28),
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader:
          "varying vec3 vN,vP;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
        fragmentShader: `varying vec3 vN,vP;varying vec2 vU;uniform sampler2D map;uniform vec3 sun;uniform float show;
void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP),c=texture2D(map,vU).rgb;float d=smoothstep(-.35,.9,dot(n,normalize(sun+vec3(0.,.25,.35)))),k=1.-max(0.,dot(n,e));
 c*=.34+.86*d;c+=vec3(.25,.55,1.)*pow(k,2.6)*.85;c+=vec3(1.,.97,.9)*pow(max(0.,dot(n,normalize(e+sun))),60.)*.35;gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.#ball.rotation.set(0.32, 3.5, 0, "XYZ");
    const peak = new T.ConeGeometry(0.2, 0.3, 20, 5);
    const at = peak.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const k = 1 + 0.22 * Math.sin(Math.atan2(z, x) * 5 + y * 9) * (0.15 - y) * 3;
      at.setXYZ(i, x * k, y, z * k);
    }
    peak.computeVertexNormals();
    const mountain = new T.Mesh(
      peak.translate(0, 1.08, 0),
      new T.ShaderMaterial({
        uniforms: now as unknown as Record<string, T.IUniform>,
        vertexShader:
          "varying vec3 vN,vO;void main(){vO=position;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 vN,vO;uniform vec3 sun;${NOISE}void main(){float d=smoothstep(-.3,.8,dot(normalize(vN),sun)),s=smoothstep(1.06,1.13,vO.y+.05*vn(vO.xz*30.));gl_FragColor=vec4(mix(vec3(.38,.36,.44),vec3(.95,.97,1.),s)*(.5+.6*d),1.);}`,
      }),
    );
    // The air around it: a soft ring of light.
    const air = new T.Mesh(
      new T.PlaneGeometry(3.4, 3.4),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying vec2 q;void main(){q=position.xy;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(vec3(.22,.46,.95)*exp(-max(0.,r-.98)*7.)*smoothstep(1.7,1.2,r)*.75,1.);}",
      }),
    );
    air.renderOrder = 2;
    this.group.add(this.#ball, mountain, air);
    for (const speed of speeds) this.#way(speed);
    this.group.position.copy(MIDDLE);
  }
  /** The way of this speed, drawn in the colour of how it ends. */
  #way(speed: number) {
    const had = this.#ways.get(speed);
    if (had) return had;
    const orbit = thrown(speed, HIGH, 3.1);
    const made = { dots: way(orbit, COLOURS[orbit.ends]), orbit };
    this.#ways.set(speed, made);
    this.group.add(made.dots);
    return made;
  }
  /** How long the whole way of it takes here, next to one time around. */
  long(speed: number) {
    const { points, every } = this.#way(speed).orbit;
    return (points.length * every) / (2 * Math.PI * HIGH ** 1.5);
  }
  /** What becomes of what is thrown like this. */
  ends(speed: number) {
    return this.#way(speed).orbit.ends;
  }
  /** How much of a way is drawn, from 0 to 1. */
  draw(speed: number, much: number) {
    (this.#way(speed).dots.material.uniforms.seen as T.IUniform<number>).value = much;
  }
  clear() {
    for (const speed of this.#ways.keys()) this.draw(speed, 0);
  }
  /** Where the apple is on that way, in the world, and which way it flies there. */
  at(speed: number, k: number, out: T.Vector3) {
    const { points } = this.#way(speed).orbit;
    const [x, y] = points[Math.min(points.length - 1, Math.floor(k * (points.length - 1)))] ?? [0, HIGH];
    return out
      .set(x, y, 0)
      .multiplyScalar(WIDE * this.grown)
      .add(this.group.position);
  }
  step(dt: number, high: number, calm: boolean) {
    this.group.visible = this.grown > 0.01;
    this.group.scale.setScalar(Math.max(1e-3, WIDE * this.grown));
    if (!calm) this.#ball.rotation.y += dt * 0.035;
    for (const { dots } of this.#ways.values()) {
      const { seen, size } = dots.material.uniforms as Record<"seen" | "size", T.IUniform<number>>;
      dots.visible = seen.value > 0;
      size.value = high * 0.05;
    }
  }
}
/** A way as dots of light, evenly apart. */
function way({ points }: Orbit, colour: string) {
  const at: number[] = [];
  const along: number[] = [];
  let gone = 0;
  let next = 0;
  points.forEach(([x, y], i) => {
    const was = points[i - 1];
    if (was) gone += Math.hypot(x - was[0], y - was[1]) * WIDE;
    if (gone < next) return;
    next += APART;
    at.push(x, y, 0);
    along.push(i / points.length);
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 1));
  const dots = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        seen: { value: 0 },
        size: { value: 1 },
        colour: { value: new T.Color().setStyle(colour, T.LinearSRGBColorSpace) },
      },
      vertexShader:
        "attribute float along;uniform float seen,size;varying float k;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;k=step(along,seen);gl_PointSize=size*1.9/-p.z;}",
      fragmentShader:
        "uniform vec3 colour;varying float k;void main(){float r=length(gl_PointCoord-.5)*2.,w=smoothstep(.46,.32,r);gl_FragColor=vec4(mix(colour,vec3(1.),w*.55),max(w,exp(-r*r*4.)*.5*smoothstep(1.,.8,r))*k);}",
    }),
  );
  dots.frustumCulled = false;
  dots.renderOrder = 4;
  return dots;
}
