import * as T from "three";
import { Far } from "./far";
import { block, chance, colour, contact, type Kit, type Look, soft, turned } from "./kit";
import type { Show, Way, WayKind } from "./way";

/**
 * To the street of the countries, and only there: a globe on its foot. The painted earth turns to glass, the other street
 * hangs in it upside down as in a drop, and then the glass grows until one steps in. (Inside that street a globe is
 * something to turn and to learn from, and never a way out.)
 */
const [HIGH, R] = [1.62, 0.72];
const EARTH = 0.409;
type Part = { part: number[] };

class Globe implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #open = { value: 0 };
  readonly #turn = { value: 0.35 };
  readonly #mid = { value: new T.Vector3() };
  readonly #earth: T.Mesh;
  /** Where the middle of the ball is and how big it is, for the ink around it. 0: it has none any more. */
  readonly #ball = { value: new T.Vector4(0, HIGH, 0, R) };
  /** The frame around it, which goes once the glass grows. */
  readonly #frame = { value: 1 };
  readonly #spill;
  readonly #dust;

  constructor(kit: Kit, far: Far) {
    const stone: Look = { map: kit.picture("slab"), size: [1.5, 0.25], tint: "#cbc5d2" };
    const brass: Look = { tint: "#94693a", metal: 0.85 };
    const red: Look = { tint: "#b0433c", shine: 0.5 };
    // Of the parts, 0 is the foot, 1 the frame and 2 the ink around the ball. The axis leans as the earth's does.
    const [foot, frame, ball] = [0, 1, 2].map((part) => ({ part: [part] })) as [Part, Part, Part];
    const it = kit
      .solid({
        head: "attribute float part;",
        code: `if(part>1.5){p=p*ball.w+ball.xyz;n*=step(.001,ball.w);}else if(part>.5){float s=${Math.sin(-EARTH).toFixed(5)},c=${Math.cos(EARTH).toFixed(5)};p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)*frame+vec3(0.,${HIGH},0.);n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z)*frame;}`,
        uniforms: { ball: this.#ball, frame: this.#frame },
      })
      .add(
        turned(
          [
            [0, 0],
            [0.86, 0],
            [0.86, 0.13],
            [0.7, 0.15],
            [0.7, 0.27],
            [0.4, 0.31],
            [0.24, 0.42],
            [0.2, 0.6],
            [0.27, 0.7],
            [0.3, 0.76],
            [0, 0.76],
          ],
          40,
        ),
        stone,
        [],
        0.012,
        foot,
      )
      .add(new T.CylinderGeometry(0.05, 0.075, 0.12, 16), brass, [0.06, 0.8, 0], 0.006, foot)
      .add(new T.SphereGeometry(1, 32, 24), null, [], 0.012, ball);
    // The board with the clocks stands behind it, on two posts of its own.
    const steel: Look = { tint: "#3b3d49", metal: 0.4 };
    for (const x of [-1.33, 1.33]) it.add(block(0.12, 4.14, 0.1, 0.02), steel, [x, 2.07, -1.15], 0.008, foot);
    it.add(
      new T.TorusGeometry(R + 0.12, 0.034, 10, 48, Math.PI),
      brass,
      [0, 0, 0, 0, 0, -Math.PI / 2],
      0.007,
      frame,
    );
    for (const y of [-1, 1])
      it.add(new T.SphereGeometry(0.052, 12, 10), red, [0, y * (R + 0.12), 0], 0.006, frame).add(
        new T.CylinderGeometry(0.018, 0.018, 0.14, 8),
        brass,
        [0, y * (R + 0.05), 0],
        0.004,
        frame,
      );

    this.#earth = kit.pane(
      new T.SphereGeometry(1, 48, 32),
      `${Far.glsl}
vec3 land(vec3 q){float side=step(0.,q.z),s=side*2.-1.;vec2 a=q.xy*.985*107.,c=side>.5?vec2(112.,112.):vec2(393.,112.);vec2 u=(c+vec2(a.x*s,-a.y))/vec2(505.,225.);return texture2D(earth,vec2(u.x,1.-u.y)).rgb;}
void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP),o=normalize(vO);float f=1.-max(0.,dot(n,V)),c=cos(turn),s=sin(turn);
 float lean=${EARTH.toFixed(3)};vec3 l=vec3(o.x*cos(lean)-o.y*sin(lean),o.x*sin(lean)+o.y*cos(lean),o.z);
 vec3 e=vec3(l.x*c-l.z*s,l.y,l.x*s+l.z*c),ground=pow(land(e),vec3(1.1))*mix(vec3(.55,.52,.72),vec3(1.12,1.0,.92),smoothstep(-.05,.12,dot(n,normalize(vec3(-.55,.62,-.56)))+.2*(vn(o.xy*5.)-.5)));
 // Glass: what is behind it stands on its head, and rights itself when one steps in.
 vec2 m=where(mid),q=where(vP)-m;float shape=wide.x/wide.y,tn=3.14159*(1.-smoothstep(0.,1.,open));q.x*=shape;q=mat2(cos(tn),-sin(tn),sin(tn),cos(tn))*q;q.x/=shape;
 vec3 deep_=look(m+q*mix(2.4,1.,open)*(1.+1.2*f*f*(1.-open)))*(1.-.35*f*(1.-open)),R=reflect(-V,n);
 float cloud=.5+.45*o.y+.45*(fbm(o.xy*2.5+3.)-.5);vec3 col=mix(ground,deep_,smoothstep(load*1.5-.02,load*1.5-.34,cloud));
 col+=glow*exp(-pow((load*1.5-.18-cloud)*13.,2.))*step(.02,load)*(1.-step(.99,load))*.8;
 col+=vec3(1.,.97,.9)*smoothstep(.955,.975,dot(R,normalize(vec3(-.45,.72,-.52))))*.6*(1.-open);
 col+=mix(vec3(.20,.20,.34),glow,.6)*pow(f,2.4)*(.35+.9*load)*(1.-.4*open)+glow*near*.06;col=mix(col,vec3(.07,.05,.12),smoothstep(.90,.97,f)*(1.-load));gl_FragColor=vec4(col,1.);}`,
      {
        ...far.uniforms,
        near: this.#near,
        load: this.#load,
        open: this.#open,
        turn: this.#turn,
        mid: this.#mid,
        earth: { value: kit.picture("earth") },
        glow: { value: colour("#a8dcff") },
      },
    );
    this.#spill = kit.spill(0.8, 3.6, "#a9d8ff");
    this.#spill.mesh.position.z = 0.7;
    this.#dust = kit.sparks(
      80,
      (i, t) => {
        const a = t * (0.4 + 0.4 * chance(i, 2)) + i;
        const r = this.#earth.scale.x + 0.12 + 0.3 * chance(i, 3);
        const y = (chance(i, 4) - 0.5) * 1.6;
        const q = Math.sqrt(Math.max(0, 1 - y * y * 0.6));
        const much = (0.15 + 0.85 * this.#load.value) * (0.5 + 0.5 * Math.sin(t * 2 + i * 3));
        return [
          Math.cos(a) * r * q,
          this.#earth.position.y + y * r * 0.8,
          Math.sin(a) * r * q,
          this.#near.value * much * (1 - this.#open.value),
        ];
      },
      "#cfeaff",
      0.04,
    );
    this.group.add(it.build(), this.#earth, contact(2.7, 2.7), this.#spill.mesh, this.#dust.mesh);
  }
  step({ t, dt, near, load, open, calm, pixels }: Show) {
    this.#near.value = near;
    this.#load.value = load;
    this.#open.value = open;
    // It turns slowly on its own, and faster for whoever comes.
    if (!calm) this.#turn.value -= dt * (0.12 + 0.7 * near * (1 - soft(0.1, 0.6, load)));
    const big = R + 0.1 * load + 0.85 * open;
    const y = HIGH - 0.05 * open;
    this.#earth.scale.setScalar(big);
    this.#earth.position.set(0, y, 0.5 * open);
    this.#ball.value.set(0, y, 0.5 * open, open < 0.5 ? big : 0);
    this.#frame.value = open < 0.35 ? 1 : 0;
    this.group.localToWorld(this.#mid.value.copy(this.#earth.position));
    this.#spill.power = 0.05 * near + 0.5 * load;
    this.#dust.step(t, pixels, !calm && near > 0.02 && open < 0.98);
  }
}

export const kind: WayKind = {
  pictures: ["slab", "earth"],
  light: "#9fd4ff",
  hole: [HIGH, R + 0.95],
  stand: [-0.8, 2.5],
  tall: { from: [-0.16, 2.05, 7], to: [0.04, 1.4, 1], fov: 60 },
  wide: { from: [-0.4, 1.9, 6], to: [0, 1.4, 0], fov: 44 },
  beyond: 3.6,
  least: 3,
  stops: [
    [0, 0, 0.86, 0.86, 2.3],
    [-1.33, -1.15, 0.08, 0.08, 4.2],
    [1.33, -1.15, 0.08, 0.08, 4.2],
  ],
  round: 1.3,
  sign: [0, 0, -1.15],
  build: (kit, far) => new Globe(kit, far),
};
