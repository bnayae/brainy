import * as T from "three";
import { unpack } from "../street/load";
import { first, INK, PEN, shape } from "./paint";

/** How far out the sails are in the shape itself, in radians. */
const [JIB, MAIN] = [0.286, 0.349];
/** The low sun shines through a sail, so it is lit from either side, and a little less from behind. */
const CLOTH = "if(vS>.5&&dot(n,SUN)<0.)n=normalize(n-1.7*dot(n,SUN)*SUN);";
/**
 * Lets the sails out. What belongs to one goes around the mast, or around the rope in front, and a rope that holds it is
 * tied to the hull at its other end. On the left all of it is the mirror of what it is on the right.
 */
const RIG = (low: string, high: string) => `uniform vec4 ropes;uniform vec2 flaps;varying float vF,vS;
float side=1.;vec3 about(vec3 p,vec3 k,float a);vec3 mast(float y);
bool front(vec3 p,float k){return k<5.5?k>4.5:p.y<1.05&&p.z>-1.3&&p.z<.33&&p.x>.5&&(p.z<-1.2||abs(p.y-.39-.394*(.3-p.z))<.045);}
void rig(inout vec3 p,inout vec3 n,float k){vS=step(3.5,k)*step(k,5.5);if(k<1.5)return;bool j=front(p,k);vec2 r=j?ropes.xy:ropes.zw;float w=1.;
 if(k>5.5){if(j)w=clamp((p.y-.39)/.6,0.,1.);else if(p.z>.9)w=clamp(p.x/.8,0.,1.);else if(p.y>2.4&&p.z>-.66)w=abs(p.y-2.386-1.925*p.x)<.12?1.:clamp(p.x/.37,0.,1.);else w=0.;}
 if(k>5.5&&w<=0.&&!j)return;side=r.x<0.?-1.:1.;p.x*=r.x;n.x*=r.x;n=normalize(n)*side;
 vec3 o=j?${low}:mast(p.y),x=j?normalize(${high}-${low}):normalize(vec3(0.,1.,.018));float a=(r.y-(j?${JIB}:${MAIN}))*r.x;
 p=mix(p,o+about(p-o,x,a),w);n=mix(n,about(n,x,a),w);}`;

/** At these heights a sail is looked at from above: the main sail, and the one in front at the same height over the water. */
const CUTS = { jib: [0.12, 0.34], main: [0.26, 0.5] } as const;
/** From the edge of a sail that meets the wind to the one behind. */
const ALONG = 7;
export type SailName = keyof typeof CUTS;

/** What the boat is painted with in a place: how light falls there. `lit` and `mist` are what sea/paint.ts has. */
export interface Under {
  head: string;
  uniforms: Record<string, T.IUniform>;
}
/** Where one sits at the helm, in the boat, and where the lamp hangs. */
export const SEAT = [-0.01, -0.02, 1.5] as const;
export const LAMP = [-0.27, 1, 1.9] as const;
/** How far the water is from the middle of the boat to its side, at thirteen places from the bow to the stern. */
const SIDES = "0.,.173,.274,.352,.415,.459,.476,.475,.446,.392,.315,.219,.113";
/** Nothing of the water is inside the boat. `b` is a point, seen from the boat. */
export const DRY = `bool dry(vec2 b){float t=(b.y+1.930)/.3325;if(t<0.||t>11.99||abs(b.x)>.5)return false;const float S[13]=float[13](${SIDES});int i=int(t);return abs(b.x)<mix(S[i],S[i+1],fract(t));}`;

/** A sail, seen from above at one height: seven places from the edge that meets the wind to the one behind, in the boat. */
export type Cut = T.Vector3[];
interface Points {
  B0: number[];
  B1: number[];
  G0: number[];
  G1: number[];
  JT: number[];
  JH: number[];
  MZ: number;
}
/**
 * The boat of this world: one shape, one painting, and its own ink. Its sails can be gathered to the mast, and the mast laid
 * down along it, to pass under a bridge.
 */
export class Boat {
  readonly group = new T.Group();
  /** From 0, a full sail, to 1, gathered along the mast. */
  readonly gather = { value: 0 };
  /** From 0, upright, to 1, lying down. */
  readonly lower = { value: 0 };
  /**
   * Only of a boat that is sailed by its ropes: to which side each sail goes, from -1, left, to 1, right, and how far out it
   * is, in radians. In front first: x and y are the jib, and z and w the main sail.
   */
  readonly ropes = { value: new T.Vector4(1, JIB, 1, MAIN) };
  /** And how much each of them shakes more, because the air runs along both of its sides. */
  readonly flaps = { value: new T.Vector2() };
  /** How much the sails shake, and the time of that. */
  readonly shake = { value: 0.12 };
  readonly time: T.IUniform<number>;

  /** The sails as they are seen from above, before their ropes do anything. */
  readonly #cuts: Record<SailName, T.Vector3[][]> = { jib: [], main: [] };
  #points!: Points;

  /** `ropes`: each of its sails can be let out and pulled in. */
  constructor(file: ArrayBuffer, skin: T.Texture, under: Under, time: T.IUniform<number>, ropes = false) {
    this.time = time;
    const d = unpack(file) as unknown as {
      pos: Int16Array;
      normal: Int8Array;
      uv: Uint16Array;
      color: Uint8Array;
      part: Uint8Array;
      index: Uint16Array;
      inked: number;
      scale: number;
      move: [number, number, number];
      points: Points;
    };
    const g = shape(d);
    const u = {
      ...under.uniforms,
      skin: { value: skin },
      gather: this.gather,
      lower: this.lower,
      shake: this.shake,
      ropes: this.ropes,
      flaps: this.flaps,
      time,
      size: { value: new T.Vector4(...d.move, d.scale) },
    };
    const v = (p: number[]) => `vec3(${p.map((x) => x.toFixed(4)).join(",")})`;
    this.#points = d.points;
    if (ropes) this.#cut(d);
    const { B0, B1, G0, G1, JT, JH, MZ } = d.points;
    const bend = `attribute vec4 paint,part;uniform vec4 size;uniform float gather,lower,shake,time;${ropes ? RIG(v(JT), v(JH)) : ""}
const vec3 B0=${v(B0)},B1=${v(B1)},G0=${v(G0)},G1=${v(G1)};
vec3 about(vec3 p,vec3 k,float a){return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}
vec3 mast(float y){return vec3(0.,y,${MZ.toFixed(3)}+.018*y);}
void bend(inout vec3 p,inout vec3 n){float k=part.x;if(k<.5)return;float u=part.z/255.,v=part.w/255.;
 if(k>1.5&&k<3.5){vec3 o=k<2.5?B0:G0,d=(k<2.5?B1:G1)-o,x=normalize(cross(d,vec3(0.,1.,0.)));float a=gather*(k<2.5?1.50:.62);p=o+about(p-o,x,a);n=about(n,x,a);}
 else if(k<5.5&&k>3.5){vec3 w=k<4.5?normalize(cross(B1-B0,vec3(0.,1.,0.))):vec3(1.,0.,0.);p+=w*${ropes ? "(shake+(k<4.5?flaps.y:flaps.x))" : "shake"}*(sin(u*8.5-v*5.-time*7.)*u+.35*sin(u*15.+v*8.-time*11.)*u)*(1.-gather);vec3 m=k<4.5?mast(mix(B0.y+.1,G0.y+.2,v)):mast(mix(1.1,2.5,v));m.z+=k<4.5?.07:-.07;float r=(.05+.014*sin(u*31.+v*9.))*sqrt(max(0.,sin(3.1416*(v*.94+.03)))),q=u*11.+v*2.;vec3 o=vec3(cos(q),0.,sin(q));p=mix(p,m+o*r,gather);n=normalize(mix(n,o,gather*.98));}
 else if(k>5.5)p=mix(p,mast(.3),smoothstep(0.,.35,gather));
${ropes ? " rig(p,n,k);" : ""}
 if(lower>0.){vec3 o=mast(.36);float a=lower*1.42;p=o+about(p-o,vec3(1.,0.,0.),a);n=about(n,vec3(1.,0.,0.),a);p=o+about(p-o,vec3(0.,1.,0.),lower*.11);p.x+=lower*.10;}}`;
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: u,
        vertexShader: `varying vec3 vN,vP;varying vec2 vU;varying vec4 vC;${bend}
void main(){vec3 p=position*size.w+size.xyz,n=normal;bend(p,n);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vU=uv;vC=paint;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform sampler2D skin;varying vec3 vN,vP;varying vec2 vU;varying vec4 vC;${ropes ? "varying float vS;" : ""}${under.head}
void main(){vec3 n=gl_FrontFacing?vN:-vN;${ropes ? CLOTH : ""}gl_FragColor=vec4(mist(lit(texture2D(skin,vU).rgb*vC.rgb,n,vP,0.,vC.a),vP),1.);}`,
      }),
    );
    // A full sail is one thin sheet: its ropes have a line around them, and the sheet itself has none.
    const ink = new T.Mesh(
      first(g, d.inked),
      new T.ShaderMaterial({
        // A sail on the other side is its own mirror, so there what is inside is told apart by hand.
        side: ropes ? T.DoubleSide : T.BackSide,
        uniforms: u,
        vertexShader: `${PEN}${bend}
void main(){vec3 p=position*size.w+size.xyz,n=normal;bend(p,n);if(part.x>3.5&&part.x<5.5&&gather<.5)p=vec3(0.);vec4 w=modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*pen(viewMatrix*w,normalMatrix*n,p,part.y*.00036);${ropes ? "vF=side;" : ""}}`,
        fragmentShader: ropes
          ? `varying float vF;void main(){if(gl_FrontFacing==(vF>0.))discard;gl_FragColor=${INK};}`
          : `void main(){gl_FragColor=${INK};}`,
      }),
    );
    for (const m of [mesh, ink]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
  }
  #cut({ pos, part, move, scale }: { pos: Int16Array; part: Uint8Array; move: number[]; scale: number }) {
    for (const k of ["jib", "main"] as const)
      this.#cuts[k] = CUTS[k].map((high) =>
        Array.from({ length: ALONG }, (_, i) => {
          const [at, all] = [new T.Vector3(), { n: 0 }];
          for (let j = 0; j < part.length; j += 4) {
            const [u, v] = [(part[j + 2] as number) / 255, (part[j + 3] as number) / 255];
            if (part[j] !== (k === "jib" ? 5 : 4) || Math.round(u * (ALONG - 1)) !== i) continue;
            // The nearer it is to this height, the more it counts.
            const near = Math.max(0, 1 - Math.abs(v - high) / 0.17) + 1e-6;
            at.add(v1.set(pos[j] as number, pos[j + 1] as number, pos[j + 2] as number).multiplyScalar(near));
            all.n += near;
          }
          return at.multiplyScalar(scale / (all.n || 1)).add(v1.fromArray(move));
        }),
      );
  }
  /** Where one of the sails is now, in the world: what `RIG` does to it, for these few places. */
  cut(sail: SailName, level: number, into: T.Vector3[]) {
    const { JT, JH, MZ } = this.#points;
    const r = this.ropes.value;
    const jib = sail === "jib";
    const [side, out] = jib ? [r.x, r.y - JIB] : [r.z, r.w - MAIN];
    if (jib) axis.fromArray(JH).sub(v1.fromArray(JT)).normalize();
    else axis.set(0, 1, 0.018).normalize();
    for (const [i, p] of (this.#cuts[sail][level] ?? []).entries()) {
      const o = jib ? v1.fromArray(JT) : v1.set(0, p.y, MZ + 0.018 * p.y);
      const at = into[i] ?? new T.Vector3();
      into[i] = at.copy(p);
      at.x *= side;
      at.sub(o)
        .applyAxisAngle(axis, out * side)
        .add(o)
        .applyMatrix4(this.group.matrixWorld);
    }
    return into;
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
    this.group.removeFromParent();
  }
}
const [v1, axis] = [new T.Vector3(), new T.Vector3()];
