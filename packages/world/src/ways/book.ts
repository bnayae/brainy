import * as T from "three";
import { Far } from "./far";
import { at, block, chance, colour, contact, framed, type Kit, type Look, soft } from "./kit";
import type { Show, Way, WayKind } from "./way";

/**
 * To the street of the words: a giant book. Its cover opens, its leaves turn, and on the last page a drawing in pencil
 * takes on colour until one can step into it. Letters of many languages rise from the page.
 */
const [W, H, D, FOOT] = [1.72, 2.5, 0.4, 0.3];
const LEAVES = 6;
const LETTERS = 26;
/** Where it turns: along its spine. */
const SPINE = [-W / 2 + 0.02, FOOT + H / 2, D / 2] as const;

class Book implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #open = { value: 0 };
  readonly #turns: T.IUniform<number[]> = { value: Array(LEAVES + 1).fill(0) };
  readonly #page;
  readonly #letters;
  readonly #life = new Float32Array(LETTERS);
  readonly #spill;
  readonly #dust;

  constructor(kit: Kit, far: Far) {
    const wood: Look = { map: kit.picture("wood"), size: [1, 1], tint: "#a08880" };
    const stone: Look = { map: kit.picture("slab"), size: [1.4, 0.235], tint: "#cbc5d2" };
    const hide: Look = { map: kit.picture("leather"), once: [W, H], shine: 0.16 };
    const brass: Look = { tint: "#9a6d38", metal: 0.85 };
    // The light of the open page is on the paper that stands in the shade.
    const lines =
      "vec2 q=vO.xy;float row=fract(q.y*7.),n_=floor(q.y*7.),ln=smoothstep(.10,.05,abs(row-.5))*step(-.62,q.x)*step(q.x,.62-.5*hash(vec2(n_,3.)))*step(abs(q.y),.95),word=step(.18,fract(q.x*(5.+3.*hash(vec2(n_,1.)))+n_*.37));c=mix(c,vec3(.36,.28,.30),ln*word*.75);own+=vec3(.30,.20,-.06)*(1.-lit)*(1.-.6*ln*word);";
    const paper: Look = { tint: "#ccbf9f", more: lines };
    const edge: Look = {
      tint: "#ead9b4",
      more: "c*=.80+.20*smoothstep(.2,.5,abs(fract(vO.z*46.)-.5)*2.);own+=vec3(.24,.16,-.05)*(1.-lit);",
    };
    const [x, y] = [W / 2, H / 2];
    // The cover turns on the spine, and the leaves after it, each a little later. They bend as they go.
    const it = kit.solid({
      head: "attribute float leaf;",
      code: `int i=int(floor(leaf+.5));if(i>=0){vec3 o=vec3(${SPINE.map((v) => v.toFixed(3))});p-=o;float k=turns[i],a=-k;
 if(i<${LEAVES}){a*=2.52-.03*leaf;p.z+=sin(k*3.1416)*sin(p.x/${(W - 0.09).toFixed(3)}*3.1416)*.32;}
 float s=sin(a),c=cos(a);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)+o;if(i<${LEAVES})p.z-=.045+.003*leaf;n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);}`,
      uniforms: { turns: this.#turns },
    });
    const still = { leaf: [-1] };
    it.add(block(2.5, 0.14, 1.15), stone, [0, 0.07, 0], 0.012, still)
      .add(block(2.15, 0.14, 0.72, 0.02), wood, [0, 0.21, 0], 0.012, still)
      .add(block(W, H, 0.06, 0.02), hide, [0, FOOT + y, -D / 2], 0.012, still)
      // The leaves that stay, with a deep opening in them.
      .add(
        framed(
          [
            [-x + 0.03, 0.05],
            [x - 0.06, 0.05],
            [x - 0.06, H - 0.05],
            [-x + 0.03, H - 0.05],
          ],
          [
            [-x + 0.17, 0.17],
            [x - 0.17, 0.17],
            [x - 0.17, H - 0.17],
            [-x + 0.17, H - 0.17],
          ],
          D - 0.1,
        ),
        edge,
        [0, FOOT, -D / 2 + 0.03],
        0.006,
        still,
      )
      .add(
        new T.CylinderGeometry(D / 2 + 0.02, D / 2 + 0.02, H, 16, 1, false, Math.PI, Math.PI),
        { tint: "#7d2430", shine: 0.16 },
        [-x + 0.02, FOOT + y, 0],
        0.012,
        still,
      );
    for (const up of [0.35, 0.95, 1.55, 2.15])
      it.add(
        new T.TorusGeometry(D / 2 + 0.03, 0.022, 6, 16, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2),
        brass,
        [-x + 0.02, FOOT + up, 0],
        0.005,
        still,
      );

    this.#page = kit.pane(
      new T.PlaneGeometry(W - 0.1, H - 0.1),
      `${Far.glsl}float L(vec2 o){return dot(see(o),vec3(.3,.59,.11));}
void main(){vec2 px=vec2(.0022,.0028),s=vO.xy;float gx=L(vec2(px.x,0.))-L(vec2(-px.x,0.)),gy=L(vec2(0.,px.y))-L(vec2(0.,-px.y));vec3 full=see(vec2(0.));float l=dot(full,vec3(.3,.59,.11));
 float line=smoothstep(.05,.26,length(vec2(gx,gy))*1.6),h1=smoothstep(.55,.2,abs(fract((s.x+s.y)*38.+vn(s*9.)*.5)-.5)*2.)*smoothstep(.55,.2,l),h2=smoothstep(.5,.2,abs(fract((s.x-s.y)*38.)-.5)*2.)*smoothstep(.32,.08,l);
 vec3 pap=vec3(.95,.89,.76)*(.94+.10*vn(s*5.))*(.96+.05*vn(s*60.)),pencil=mix(pap,vec3(.20,.17,.24),clamp(line*.95+h1*.34+h2*.4,0.,1.));
 float drawn=smoothstep(0.,.35,load*1.2-.02-.5*(1.-(vU.y*.5+.5*vn(s*3.)))),reach=load*1.75-.55,d=length((vU-vec2(.5,.42))*vec2(.9,1.15))+.30*(fbm(s*3.2)-.5),col=smoothstep(reach,reach-.22,d);
 vec3 c=mix(mix(pap,pencil,drawn),mix(pap*full*1.25,full,smoothstep(0.,.6,col)),col);c+=glow*exp(-pow((d-reach+.05)*16.,2.))*.25*step(.05,load)*(1.-open);
 vec2 q=abs(vU*2.-1.);float b=max(q.x,q.y);c=mix(c,pap,smoothstep(.90,.93,b)*(1.-open));c*=1.-.35*smoothstep(-.70,-.86,vO.x/.86);c=mix(c,pap*.8,smoothstep(.985,1.,b));gl_FragColor=vec4(c,1.);}`,
      {
        ...far.uniforms,
        load: this.#load,
        open: this.#open,
        glow: { value: colour("#ffd890") },
      },
    );

    const [sx, sy, sz] = SPINE;
    const cover = { leaf: [LEAVES] };
    it.add(block(W, H, 0.06, 0.02), hide, [sx + x - 0.02, sy, sz], 0.012, cover).add(
      new T.PlaneGeometry(W - 0.1, H - 0.1),
      paper,
      [sx + x - 0.02, sy, sz - 0.034, 0, Math.PI],
      0,
      cover,
    );
    for (const up of [-0.62, 0.62])
      it.add(block(0.2, 0.13, 0.05, 0.02), brass, [sx + W - 0.1, sy + up, sz + 0.03], 0.006, cover);
    for (let i = 0; i < LEAVES; i++)
      it.add(new T.PlaneGeometry(W - 0.09, H - 0.1, 12, 1), paper, [sx + x - 0.02, sy, sz], 0, { leaf: [i] });

    const quad = new T.PlaneGeometry(0.2, 0.2);
    const cells = new Float32Array(LETTERS).map((_, i) => i % 16);
    quad.setAttribute("cell", new T.InstancedBufferAttribute(cells, 1));
    quad.setAttribute("life", new T.InstancedBufferAttribute(this.#life, 1));
    this.#letters = new T.InstancedMesh(
      quad,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { letters: { value: kit.picture("letters") } },
        vertexShader:
          "attribute float cell,life;varying vec2 u;varying float k;void main(){u=(uv+vec2(mod(cell,4.),3.-floor(cell/4.)))/4.;k=life;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 u;varying float k;uniform sampler2D letters;void main(){float a=texture2D(letters,u).r;gl_FragColor=vec4(mix(vec3(1.,.80,.42),vec3(1.,.95,.80),a)*1.15,min(1.,a*k*1.5));}",
      }),
      LETTERS,
    );
    this.#letters.frustumCulled = false;
    this.#letters.renderOrder = 6;

    this.#spill = kit.spill(0.95, 4.2, "#ffd894");
    this.#spill.mesh.position.z = 0.55;
    this.#dust = kit.sparks(
      60,
      (i, t) => {
        const q = (t * 0.22 + chance(i)) % 1;
        const much = this.#near.value * this.#load.value * Math.sin(q * Math.PI) * 0.8;
        return [(chance(i, 2) - 0.5) * 1.6, FOOT + chance(i, 3) * H + q * 0.4, D / 2 + 0.05 + q * 1.3, much];
      },
      "#ffe2a4",
      0.035,
    );
    this.group.add(
      it.build(),
      at(this.#page, 0, FOOT + y, D / 2 - 0.07),
      this.#letters,
      at(contact(3.1, 1.9), 0, 0.012, 0),
      this.#spill.mesh,
      this.#dust.mesh,
    );
  }
  step({ t, near, load, open, calm, pixels }: Show) {
    this.#near.value = near;
    this.#load.value = soft(0.22, 1, load);
    this.#open.value = open;
    // It is ajar as soon as someone comes, and then it opens.
    const turns = this.#turns.value;
    turns[LEAVES] = 0.1 * soft(0.3, 1, near) * (1 - soft(0, 0.1, load)) + 2.62 * soft(0, 0.24, load);
    for (let i = 0; i < LEAVES; i++) turns[i] = soft(0.12 + i * 0.055, 0.25 + i * 0.055, load);
    this.#page.visible = load > 0;
    this.#letters.visible = !calm && load > 0.35;
    if (this.#letters.visible) this.#rise(t, load * near);
    this.#spill.power = 0.08 * near + 0.55 * load;
    this.#dust.step(t, pixels, !calm && near > 0.02);
  }
  /** The letters come up out of the page. */
  #rise(t: number, much: number) {
    for (let i = 0; i < LETTERS; i++) {
      const q = (t * 0.16 + chance(i)) % 1;
      this.#life[i] = Math.sin(q * Math.PI) * soft(0.35, 0.6, much);
      const big = 1 + chance(i, 5) * 0.9;
      m.makeRotationFromEuler(turn.set(0, 0.5 * Math.sin(t + i), 0.3 * Math.sin(t * 0.7 + i * 2)));
      m.scale(size.setScalar(big)).setPosition(
        (chance(i, 2) - 0.5) * 1.5 + (chance(i, 6) - 0.5) * 1.4 * q,
        FOOT + 0.4 + chance(i, 3) * 1.7 + q * 0.75,
        D / 2 + 0.12 + q * 1.1,
      );
      this.#letters.setMatrixAt(i, m);
    }
    this.#letters.instanceMatrix.needsUpdate = true;
    (this.#letters.geometry.getAttribute("life") as T.BufferAttribute).needsUpdate = true;
  }
}
const m = new T.Matrix4();
const turn = new T.Euler();
const size = new T.Vector3();

export const kind: WayKind = {
  pictures: ["wood", "slab", "leather", "letters"],
  light: "#ffd08a",
  hole: [1.5, 0.85],
  stand: [0.85, 2.35],
  tall: { from: [0.1, 2.05, 7.1], to: [-0.12, 1.5, 0], fov: 60 },
  wide: { from: [0.35, 1.9, 5.8], to: [-0.2, 1.5, -0.5], fov: 46 },
  beyond: 3.4,
  least: 5,
  stops: [[0, 0, 1.26, 0.58, 2.9]],
  sign: [0, 0, -0.4],
  step: (k, [x, z]) => {
    const far = z + (-3.4 - z) * k;
    return { x: x * (1 - soft(0, 0.45, k)), y: 0.34 * soft(0.9, 0.45, far) * soft(-1, -0.4, far), z: far };
  },
  build: (kit, far) => new Book(kit, far),
};
