import * as T from "three";
import { before } from "./place";

/** The countries that have a sticker, in the order they are in the picture (packages/world/model/journey/case.py). */
const lands = ["EG", "TZ", "JP", "PE", "BR", "IS"] as const;
/** Where it stands, beside the globe, and how wide it is, in metres. */
export const stands = before(2.5, 1.15);
const WIDE = 1.25;
/** The picture: the suitcase, and under it the stickers, three in a row. */
const PAGE = { wide: 480, high: 628, case: 392, sticker: [160, 118] } as const;
/** Where each one is stuck: its middle, how big it is, and how it leans. The second of them is round. */
const spots = [
  [207, 182, 45, -0.1],
  [280, 253, 47, 0.07],
  [205, 302, 43, 0.09],
  [318, 168, 42, 0.12],
  [322, 330, 43, -0.08],
  [255, 118, 40, 0.05],
] as const;
/** How long a new one takes until it sticks, in seconds. */
const STICKS = 0.45;

const face = `
  #define MANY ${spots.length}
  varying vec2 q;
  uniform sampler2D map;
  uniform vec4 spot[MANY];
  uniform vec2 tile[MANY];
  uniform float stuck[MANY];
  const vec2 page = vec2(${PAGE.wide}., ${PAGE.high}.);
  const vec2 each = vec2(${PAGE.sticker.join("., ")}.);
  vec4 at(vec2 p) { return texture2D(map, vec2(p.x / page.x, 1. - p.y / page.y)); }
  float box(vec2 p, vec2 half_, float round_) { vec2 d = abs(p) - half_ + round_; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - round_; }
  void main() {
    vec2 p = vec2(q.x * page.x, (1. - q.y) * ${PAGE.case}.);
    vec4 c = at(vec2(p.x, min(p.y, ${PAGE.case - 1}.)));
    for (int i = 0; i < MANY; i++) {
      if (stuck[i] <= 0.) continue;
      vec2 d = p - spot[i].xy;
      // It lies on the front of the suitcase, which goes up to the right.
      d.y += d.x * .075;
      float s = sin(spot[i].w), k = cos(spot[i].w), big = spot[i].z * (1. + 1.1 * (1. - stuck[i]));
      d = mat2(k, -s, s, k) * d;
      bool disc = i == 1;
      vec2 size = vec2(big, big * .74);
      float off = disc ? length(d) - big : box(d, size, 7.);
      float lies = disc ? length(d + vec2(0., -2.)) - big : box(d + vec2(0., -2.), size, 7.);
      float there = min(1., stuck[i] * 3.);
      c.rgb = mix(c.rgb, c.rgb * .45, (1. - smoothstep(-1., 7., lies)) * there);
      c.rgb = mix(c.rgb, vec3(.984, .953, .871), (1. - smoothstep(-.8, .8, off)) * there);
      vec2 in_ = d / (disc ? vec2(big * 1.36, big) : size) * .5 + .5;
      vec3 pic = at(vec2(tile[i].x * each.x, ${PAGE.case}. + tile[i].y * each.y) + clamp(in_, .02, .98) * each).rgb;
      c.rgb = mix(c.rgb, pic, (1. - smoothstep(-.8, .8, off + 4.5)) * there);
    }
    if (c.a < .02) discard;
    gl_FragColor = c;
  }`;

/** The suitcase that goes along. Every country that was visited leaves a sticker on it, and it stays there. */
export class Case {
  readonly group = new T.Group();
  readonly #front: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #shade: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  #got: readonly string[] | null = null;
  readonly #stuck = spots.map(() => 0);

  constructor(map: T.Texture) {
    const high = (WIDE * PAGE.case) / PAGE.wide;
    this.#front = new T.Mesh(
      new T.PlaneGeometry(WIDE, high).translate(0, high / 2, 0),
      new T.ShaderMaterial({
        transparent: true,
        uniforms: {
          map: { value: map },
          spot: { value: spots.map((s) => new T.Vector4(...s)) },
          tile: { value: spots.map(() => new T.Vector2()) },
          stuck: { value: this.#stuck },
        },
        vertexShader:
          "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: face,
      }),
    );
    this.#shade = new T.Mesh(
      new T.PlaneGeometry(WIDE * 1.5, WIDE * 0.62).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 q;void main(){float r=length(vec2(max(abs(q.x)-.45,0.)/.55,q.y));gl_FragColor=vec4(.16,.12,.2,.5*pow(clamp(1.-r,0.,1.),1.3));}",
      }),
    );
    this.#shade.position.y = 0.02;
    this.#front.renderOrder = 1;
    this.group.add(this.#shade, this.#front);
    this.group.position.set(stands[0], 0, stands[1]);
  }
  /** These countries were visited, in this order. Those that were there from the beginning are there at once. */
  show(got: readonly string[]) {
    const was = this.#got;
    this.#got = got;
    const tiles = this.#front.material.uniforms.tile?.value as T.Vector2[];
    for (const [i, tile] of tiles.entries()) {
      const land = lands.indexOf(got[i] as (typeof lands)[number]);
      if (land >= 0) tile.set(land % 3, Math.floor(land / 3));
      const same = was?.[i] === got[i];
      this.#stuck[i] = land < 0 ? 0 : same ? (this.#stuck[i] ?? 1) : was ? 0.01 : 1;
    }
  }
  /** It looks at whoever looks at it, and stays upright. */
  step(dt: number, eye: T.Vector3, calm: boolean) {
    this.group.rotation.y = Math.atan2(eye.x - stands[0], eye.z - stands[1]);
    for (const [i, now] of this.#stuck.entries())
      if (now > 0 && now < 1) this.#stuck[i] = calm ? 1 : Math.min(1, now + dt / STICKS);
  }
  dispose() {
    this.group.removeFromParent();
    for (const m of [this.#front, this.#shade]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
