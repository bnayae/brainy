import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LINE, METAL, TONES } from "./metal";

/** One heap is a year of work, a coin for each day: ten stacks of 36. */
const STACKS = { across: 5, deep: 2, coins: 36 };
const COIN = { wide: 0.021, high: 0.0075 };
/** The heaps lie in rows. */
const ROWS = { across: 10, wide: 0.265, deep: 0.155 };
/** And so many slid down, and lie before the last row. */
const LOOSE = 26;

/** Heaps of silver coins that grow one after the other. It knows how many there are, and nothing of what they pay for. */
export class Coins {
  readonly mesh: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #full: { value: number };

  constructor(heaps: number) {
    const tall = STACKS.coins * COIN.high;
    // Nobody sees them from below. There are hundreds, so each is as little as it can be and still round and crooked.
    const g = mergeGeometries([
      new T.CylinderGeometry(COIN.wide, COIN.wide, tall, 6, 1, true).translate(0, tall / 2, 0),
      new T.CircleGeometry(COIN.wide, 6)
        .rotateX(-Math.PI / 2)
        .rotateY(Math.PI / 2)
        .translate(0, tall, 0),
    ]);
    this.#full = { value: 0 };
    const m = new T.ShaderMaterial({
      uniforms: { full: this.#full },
      vertexShader: `attribute float heap;attribute vec2 leans;uniform float full;varying vec3 n,eye;varying vec2 at,face;varying float any;
 void main(){vec3 p=position;float up=clamp(full-heap,0.,1.);any=up;p.y*=up;float high=p.y/${tall};p.xz+=leans*(high*high+.35*sin(high*9.)*high);face=position.xz/${COIN.wide};at=vec2(length(position.xz)/${COIN.wide}*step(.5,abs(normal.y)),p.y/${COIN.high});
 vec4 v=modelViewMatrix*instanceMatrix*vec4(p,1.);n=normalize((modelViewMatrix*instanceMatrix*vec4(normal,0.)).xyz);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 n,eye;varying vec2 at,face;varying float any;${METAL}
 /* An owl, as on the coins of Athens: a body, two eyes, a beak and a small branch. */
 float owl(vec2 p){float b=abs(length((p-vec2(.06,.12))*vec2(1.5,1.05))-.5);float l=1.-ease(.03,.10,b);
  for(int i=-1;i<2;i+=2)l=max(l,1.-ease(.10,.15,length(p-vec2(.06+.16*float(i),-.18))));
  l=max(l,1.-ease(.03,.08,abs(p.x+.62-.3*p.y*p.y)+.3*ease(.3,.5,abs(p.y))));return l;}
 void main(){if(any<.01)discard;float top=step(.01,at.x);vec3 c=metal(normalize(n),vec3(${TONES.silver.join()}),mix(.5,.25,top),0.);
 c=mix(c*(.84+.30*hash(vec2(floor(at.y),floor(face.x*.01))+.5))*mix(1.,1.25,ease(.5,1.,n.z)),vec3(.78,.78,.80),top);
 float e=abs(fract(at.y)-.5),side=ease(.5-fwidth(at.y)*.9,.5,e)*(1.-ease(.5,1.2,fwidth(at.y)));
 c=mix(c,${LINE},(1.-top)*side*.55+top*max(ease(.80,.90,at.x)*.8,owl(face)*.62*(1.-ease(.16,.5,fwidth(face.x)))));
 float edge=(1.-top)*ease(.62,.95,1.-abs(normalize(n).z));c=mix(c,${LINE},edge*.8);gl_FragColor=vec4(c,1.);}`,
    });
    const each = STACKS.across * STACKS.deep;
    const all = heaps * each + LOOSE;
    this.mesh = new T.InstancedMesh(g, m, all);
    const heap = new Float32Array(all);
    const leans = new Float32Array(2 * all);
    const at = new T.Matrix4();
    const step = COIN.wide * 2.12;
    for (let i = 0; i < heaps; i++)
      for (let k = 0; k < each; k++) {
        const x = (i % ROWS.across) - (ROWS.across - 1) / 2;
        const z = Math.floor(i / ROWS.across) - (Math.ceil(heaps / ROWS.across) - 1) / 2;
        // A hand put them there, so no stack stands quite in its row.
        const off = (n: number) => (((i * 7 + k * 3 + n) * 0.618) % 1) * 0.006 - 0.003;
        at.makeTranslation(
          x * ROWS.wide + ((k % STACKS.across) - (STACKS.across - 1) / 2) * step + off(1),
          0,
          z * ROWS.deep + (Math.floor(k / STACKS.across) - 0.5) * step + off(2),
        );
        this.mesh.setMatrixAt(i * each + k, at);
        heap[i * each + k] = i;
        // Most stand straight, and a few are crooked, each to another side.
        const n = (i * 13 + k * 29) % 31;
        if (n < 7) leans.set([Math.cos(n * 2.4) * 0.013, Math.sin(n * 2.4) * 0.013], 2 * (i * each + k));
      }
    const rows = Math.ceil(heaps / ROWS.across);
    const [turn, flat, size] = [new T.Quaternion(), new T.Vector3(), new T.Vector3(1, 1 / STACKS.coins, 1)];
    for (let i = 0; i < LOOSE; i++) {
      const on = (n: number) => ((i * n * 0.618) % 1) - 0.5;
      // Every third one leans on another.
      const tilt = i % 3 ? 0 : 0.28;
      turn.setFromEuler(new T.Euler(tilt, on(5) * 6, 0));
      flat.set(
        on(1) * ROWS.wide * (ROWS.across - 0.4),
        tilt * 0.022,
        (rows / 2) * ROWS.deep + 0.01 + 0.12 * (on(3) + 0.5),
      );
      this.mesh.setMatrixAt(heaps * each + i, at.compose(flat, turn, size));
      heap[heaps * each + i] = (rows - 1) * ROWS.across + Math.floor((on(1) + 0.5) * ROWS.across);
    }
    g.setAttribute("heap", new T.InstancedBufferAttribute(heap, 1));
    g.setAttribute("leans", new T.InstancedBufferAttribute(leans, 2));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  /** So many heaps are there. */
  grow(many: number) {
    this.#full.value = many;
    this.mesh.visible = many > 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
