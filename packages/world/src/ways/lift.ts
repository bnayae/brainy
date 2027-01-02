import * as T from "three";
import { farOf, shapeFrom } from "../town/shape";
import { clamp, type Kit } from "./kit";
import type { Bring, Show, Way, WayKind } from "./way";

/**
 * Down into the mine: an arch in the rock behind the furnace, and in it the cage of a lift with one lantern. Until somebody
 * knows where copper comes from the lantern is out, and one sees only that something is there. Made by model/mine/mouth.py.
 */
const files = {
  shape: new URL("../../assets/town/forge/mouth.bin", import.meta.url).href,
  paint: new URL("../../assets/town/forge/mouth.avif", import.meta.url).href,
  lamp: new URL("../../assets/town/forge/mouth-lamp.avif", import.meta.url).href,
};
/** Where its lantern burns. */
const FLAME = [-0.6, 2.06, -0.95] as const;
/** How long it takes until it burns, in seconds. */
const LIGHTS = 1.6;
/** From here on it is so small in the picture that few triangles are enough, in metres. At the bench one is twice as far. */
const FAR = 15;

class Lift implements Way {
  readonly group = new T.Group();
  /** How bright its lantern burns. It stays lit once it was. */
  readonly #burns = { value: 0 };
  readonly #time: T.IUniform<number>;
  readonly #near = { value: 0 };
  #lit = false;
  /** What glows deep in there. Without the arch before it one would see its edges. */
  readonly #deep: T.Object3D;
  #arch: T.Object3D | null = null;

  constructor(kit: Kit) {
    this.#time = kit.time;
    // The light that falls out of it onto the ground, and the flame.
    const spill = kit.pane(
      new T.PlaneGeometry(5.4, 5.2).rotateX(-Math.PI / 2),
      "void main(){vec2 u=vec2(vO.x/2.5,(vO.z+2.1)/4.6);float w=.52+.62*clamp(u.y,0.,1.),k=smoothstep(w,w*.35,abs(u.x))*smoothstep(1.,.15,u.y)*smoothstep(-.02,.12,u.y);gl_FragColor=vec4(vec3(1.,.50,.18)*burns*(.34+.10*near),k);}",
      { burns: this.#burns, near: this.#near },
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    spill.position.set(0, 0.035, 2.35);
    spill.renderOrder = 2;
    const flame = kit.pane(
      new T.PlaneGeometry(1.5, 1.5),
      "void main(){float r=length(vO.xy)/.75,k=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(mix(vec3(1.,.46,.14),vec3(1.,.90,.66),smoothstep(.55,1.,1.-r))*burns*(.94+.06*sin(time*9.)*sin(time*5.3)),k*.95);}",
      { burns: this.#burns },
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    flame.position.set(...FLAME);
    flame.renderOrder = 4;
    // Deep in there it glows too, and one doesn't see where the rock ends. It is round above, as the arch is, and hides behind it.
    const deep = kit.pane(
      new T.PlaneGeometry(3.3, 3.8),
      "void main(){if(vO.y>.3&&length(vec2(vO.x/1.65,(vO.y-.3)/1.6))>1.)discard;vec2 u=vec2(vO.x/1.5,(vO.y-.10)/1.75);float r=length(u),k=pow(max(0.,1.-r*.86),1.5);vec3 dark=vec3(.045,.022,.030),warm=mix(vec3(.62,.17,.035),vec3(1.,.74,.34),smoothstep(.45,.98,k));gl_FragColor=vec4(mix(dark,warm,k*burns*(.95+.05*sin(time*2.1)*sin(time*1.3))),1.);}",
      { burns: this.#burns },
      {},
    );
    deep.position.set(0, 1.9, -3.55);
    deep.visible = false;
    this.#deep = deep;
    this.group.add(spill, deep, flame);
  }
  async brings({ bytes, picture }: Bring) {
    const [file, paint, lamp] = await Promise.all([
      bytes(files.shape),
      picture(files.paint),
      picture(files.lamp),
    ]);
    const look = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        paint: { value: paint },
        lamp: { value: lamp },
        burns: this.#burns,
        time: this.#time,
        near: this.#near,
      },
      vertexShader:
        "attribute float shade;varying vec3 P,N,V;varying vec2 q;varying float M;void main(){P=position;N=normalize(mat3(modelMatrix)*normal);q=vec2(uv.x,1.-uv.y);M=shade;vec4 w=modelMatrix*vec4(position,1.);V=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
      // What is baked is kept as c = sqrt(v / (v + 1)), as everything of the mine (model/mine/pack.py).
      fragmentShader: `varying vec3 P,N,V;varying vec2 q;varying float M;uniform sampler2D paint,lamp;uniform float burns,time,near;
void main(){vec3 c=texture2D(paint,q).rgb;c*=c;float l=texture2D(lamp,q).r;l*=l;l=l/(1.004-l);vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 // Before it is lit one sees it in what the forge throws so far back, and deep inside it is dark.
 float in_=smoothstep(.1,-2.6,P.z),top=.5+.5*n.y;
 vec3 o=c*(mix(vec3(.30,.24,.46),vec3(.62,.50,.80),top)*(1.-.86*in_)+vec3(.95,.48,.22)*.55*max(0.,dot(n,normalize(vec3(.75,.35,.55))))*(1.-in_));
 // The stones of the arch are of a warmer kind than the rock, and they catch what falls out of it.
 float arch=smoothstep(-.5,-.3,P.z)*smoothstep(1.,.6,P.z);c*=mix(vec3(1.),vec3(1.22,1.,.68),arch);o+=c*vec3(1.,.62,.28)*burns*arch*(.34+.5*max(0.,dot(n,normalize(vec3(-.35,.25,.9)))));
 o+=c*vec3(1.,.55,.23)*l*burns*(3.1+.5*near)*(.96+.04*sin(time*9.)*sin(time*5.3));
 vec3 h=reflect(-normalize(V),n);o+=M*burns*vec3(1.,.66,.34)*pow(max(0.,dot(h,normalize(vec3(-.2,.5,.6)))),14.)*.35;
 o=o/(1.+.32*o);gl_FragColor=vec4(pow(o,vec3(.4545)),1.);}`,
    });
    const shape = shapeFrom(file, "mouth");
    const it = new T.LOD();
    it.addLevel(new T.Mesh(shape, look));
    it.addLevel(new T.Mesh(farOf(shape, file, "mouth"), look), FAR);
    it.visible = false;
    this.#arch = it;
    this.group.add(it);
    return it;
  }
  step({ dt, near, load, open, calm }: Show) {
    // Nobody is near to what is still closed, so the first time that one is it has been opened.
    if (near > 0) this.#lit = true;
    this.#near.value = near * (0.4 + 0.3 * load + 0.3 * open);
    this.#deep.visible = !!this.#arch?.visible;
    const now = this.#burns.value;
    this.#burns.value = calm ? Number(this.#lit) : clamp(now + (this.#lit ? dt / LIGHTS : 0));
  }
  /** It was opened: the lantern burns, also for whoever is still far away. */
  opens() {
    this.#lit = true;
  }
}

export const kind: WayKind = {
  pictures: [],
  light: "#ffb060",
  hole: [1.5, 1.05],
  stand: [0, 2.3],
  tall: { from: [0.25, 2.1, 7.4], to: [0, 1.5, -0.6], fov: 58 },
  wide: { from: [0.5, 1.95, 6.2], to: [0, 1.5, -0.6], fov: 44 },
  beyond: 2.3,
  least: 1.8,
  // The posts of the arch, and the cart beside it.
  stops: [
    [-1.5, 0, 0.32, 0.4, 2.6],
    [1.5, 0, 0.32, 0.4, 2.6],
    [1.98, 1.55, 0.5, 0.75, 1.2],
  ],
  // The rock that is there otherwise.
  gap: [-1.24, 1.24, -4.6, 1.2, 3.02],
  fills: true,
  build: (kit) => new Lift(kit),
};
