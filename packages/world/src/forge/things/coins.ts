import * as T from "three";
import { LINE, METAL, TONES } from "./metal";

/** One heap is a year of work, a coin for each day: ten stacks of 36. */
const STACKS = { across: 5, deep: 2, coins: 36 };
const COIN = { wide: 0.021, high: 0.0075 };
/** The heaps lie in rows. */
const ROWS = { across: 10, wide: 0.265, deep: 0.155 };

/** Heaps of silver coins that grow one after the other. It knows how many there are, and nothing of what they pay for. */
export class Coins {
  readonly mesh: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #full: { value: number };

  constructor(heaps: number) {
    const tall = STACKS.coins * COIN.high;
    const g = new T.CylinderGeometry(COIN.wide, COIN.wide, tall, 12).translate(0, tall / 2, 0);
    this.#full = { value: 0 };
    const m = new T.ShaderMaterial({
      uniforms: { full: this.#full },
      vertexShader: `attribute float heap;uniform float full;varying vec3 n,eye;varying vec2 at;varying float any;
 void main(){vec3 p=position;float up=clamp(full-heap,0.,1.);any=up;p.y*=up;at=vec2(length(position.xz)/${COIN.wide}*step(.5,abs(normal.y)),p.y/${COIN.high});
 vec4 v=modelViewMatrix*instanceMatrix*vec4(p,1.);n=normalize((modelViewMatrix*instanceMatrix*vec4(normal,0.)).xyz);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec3 n,eye;varying vec2 at;varying float any;${METAL}
 void main(){if(any<.01)discard;float top=step(.01,at.x);vec3 c=metal(normalize(n),vec3(${TONES.silver.join()}),mix(.5,.25,top),0.);
 c=mix(c,vec3(.70,.70,.74),top);
 float e=abs(fract(at.y)-.5),side=ease(.5-fwidth(at.y)*.9,.5,e)*(1.-ease(.5,1.2,fwidth(at.y)));
 c=mix(c,${LINE},(1.-top)*side*.55+top*ease(.84,.95,at.x)*.7);gl_FragColor=vec4(c,1.);}`,
    });
    const each = STACKS.across * STACKS.deep;
    this.mesh = new T.InstancedMesh(g, m, heaps * each);
    const heap = new Float32Array(heaps * each);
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
      }
    g.setAttribute("heap", new T.InstancedBufferAttribute(heap, 1));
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
