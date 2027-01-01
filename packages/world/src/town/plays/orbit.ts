import * as T from "three";
import { earthMap } from "../globe/map";
import type { Stage } from "../live";
import type { Ground } from "./grounds";
import { NOISE, Setting, type Sheets } from "./setting";

/** The balcony: its middle before the map, and how far it goes. */
const [DECK, WIDE] = [1.4, 8.6] as const;
/** The earth: where its middle is, and how big it is. On its side there is room for all of it beside the map. */
const EARTH = { up: [0, 7.3, -13, 6.9], wide: [12.4, 3.4, -12, 6.2] } as const;
const POSTS = 30;

/** A balcony over the earth itself. Here every land is as large as it is, and the map that lies stands before it. */
export class Orbit extends Setting {
  /** The place of the earth that is turned to whoever looks. */
  at: readonly [lon: number, lat: number] = [10, 30];
  readonly #turn = { value: new T.Vector2(10, 30) };
  readonly #street: T.Object3D;
  #new = true;

  constructor(stage: Stage, ground: Ground) {
    super(stage, ground);
    this.#street = stage.scene.scene;
  }
  protected sheets(): Sheets {
    return {};
  }
  /** The globe of the street wears the same map. */
  protected override borrow() {
    return earthMap(this.#street);
  }
  protected build(tex: Readonly<Record<string, T.Texture>>, upright: boolean) {
    const map = tex.lent;
    if (!map) return;
    const [x, y, z, r] = EARTH[upright ? "up" : "wide"];
    this.group.add(this.#space(), this.#earth(map, x, y, z, r), ...this.#balcony());
  }
  /** What is around all of it: the night, with far clouds of light in it, and stars. */
  #space() {
    const m = new T.Mesh(
      new T.SphereGeometry(70, 24, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { time: this.time },
        vertexShader:
          "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p;uniform float time;${NOISE}
float many(vec2 q){return soft(q)*.5+soft(q*2.1+7.)*.28+soft(q*4.3+3.)*.14+soft(q*9.1)*.08;}
float star(vec2 q){vec2 i=floor(q),f=fract(q)-.5;float r=rnd(i+7.),o=rnd(i+31.);vec2 d=f-(vec2(rnd(i+3.),rnd(i+5.))-.5)*.7;
return step(.84,r)*smoothstep(.13*(.35+o),.0,length(d))*(.6+.4*sin(time*(1.+o*2.)+o*40.));}
void main(){vec3 d=normalize(p);vec2 q=vec2(atan(d.x,-d.z),d.y);
vec3 c=mix(vec3(.055,.065,.19),vec3(.03,.10,.24),smoothstep(-.5,.5,d.y));
float band=exp(-pow((q.y-.28-q.x*.42+(many(q*2.)-.5)*.5)*2.2,2.)),n=many(q*3.2+3.);
c+=band*(vec3(.30,.16,.46)*smoothstep(.3,.75,n)+vec3(.05,.30,.42)*smoothstep(.62,.3,n)*.8);
c+=vec3(.9,.55,.75)*band*pow(smoothstep(.5,.85,many(q*6.+9.)),2.)*.35;
c+=vec3(.9,.95,1.)*(star(q*18.)+star(q*34.+5.)*.7+star(q*60.+11.)*.45*band);
gl_FragColor=vec4(c,1.);}`,
      }),
    );
    m.renderOrder = -4;
    return m;
  }
  #earth(map: T.Texture, x: number, y: number, z: number, r: number) {
    const g = new T.Group();
    g.position.set(x, y, z);
    const air = new T.Mesh(
      new T.PlaneGeometry(r * 3.2, r * 3.2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        // The air around it, more of it where the sun is.
        vertexShader:
          "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 v;void main(){float d=length(v)*1.6;float s=.55+.6*dot(normalize(v),normalize(vec2(-.6,.75)));
gl_FragColor=vec4(vec3(.30,.66,1.)*(exp(-max(0.,d-1.)*13.)*.85+exp(-max(0.,d-1.)*3.6)*.28)*s*smoothstep(1.6,1.2,d),1.);}`,
      }),
    );
    air.renderOrder = -3;
    const ball = new T.Mesh(
      new T.SphereGeometry(r, 72, 48),
      new T.ShaderMaterial({
        uniforms: { t: { value: map }, turn: this.#turn, time: this.time },
        vertexShader:
          "varying vec3 n,w;void main(){n=normalize(position);w=normalize(mat3(modelMatrix)*position);vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;}",
        fragmentShader: `varying vec3 n,w;uniform sampler2D t;uniform vec2 turn;uniform float time;${NOISE}
float many(vec2 q){return soft(q)*.5+soft(q*2.1+7.)*.28+soft(q*4.3+3.)*.14+soft(q*9.1)*.08;}
void main(){vec3 N=normalize(n);float a=radians(turn.y),s=sin(a),k=cos(a);
vec3 p=vec3(N.x,N.y*k+N.z*s,N.z*k-N.y*s);float lat=asin(clamp(p.y,-1.,1.)),lon=atan(p.x,p.z)+radians(turn.x);
vec2 uv=vec2(fract(lon/6.2831853+.5),lat/3.1415927+.5);
// Where the map begins again there is no jump, so its small picture isn't taken there.
vec3 c=textureGrad(t,uv,vec2(dFdx(lat),0.)*.3,vec2(0.,dFdy(lat))*.3).rgb;
float sea=smoothstep(.02,.16,c.b-c.r);
c=mix(c*1.06,c*vec3(.72,.92,1.10),sea);
// Clouds in bands, as they are painted, and their shade on the ground.
vec2 q=vec2(lon*2.2+time*.006,lat*4.6);float warp=many(q*.8+3.),cl=many(q+vec2(warp*1.8,warp*.5));
float cloud=smoothstep(.56,.70,cl),shade=smoothstep(.56,.70,many(q+vec2(warp*1.8+.05,warp*.5-.07)));
c*=1.-.22*shade;
vec3 L=normalize(vec3(-.62,.58,.62));float l=dot(N,L);
c=mix(c,vec3(.97,.97,.99),cloud*.80);
c*=mix(vec3(.13,.17,.40),vec3(1.10,1.06,.98),smoothstep(-.16,.44,l));
// It shines where the sun is mirrored in the sea, and the air is blue at its edge.
c+=vec3(1.,.95,.8)*sea*(1.-cloud)*pow(max(0.,dot(reflect(-L,N),vec3(0.,0.,1.))),22.)*.35;
float rim=pow(1.-max(0.,N.z),2.6);c=mix(c,vec3(.46,.78,1.)*(.35+.75*smoothstep(-.2,.5,l)),rim*.85);
gl_FragColor=vec4(c,1.);}`,
      }),
    );
    ball.renderOrder = -2;
    g.add(air, ball);
    return g;
  }
  /** Boards in a round, a rim of brass, and a rail around all of it but the side that one comes from. */
  #balcony() {
    const brass = new T.ShaderMaterial({
      vertexShader:
        "varying vec3 n;void main(){n=normalize(mat3(modelMatrix)*normal);\n#ifdef USE_INSTANCING\nvec4 p=instanceMatrix*vec4(position,1.);\n#else\nvec4 p=vec4(position,1.);\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}",
      fragmentShader:
        "varying vec3 n;void main(){float l=dot(normalize(n),normalize(vec3(-.55,.72,.42)));vec3 c=mix(vec3(.30,.17,.20),vec3(.86,.60,.28),smoothstep(-.2,.5,l));c=mix(c,vec3(1.,.90,.62),smoothstep(.78,.95,l));gl_FragColor=vec4(c,1.);}",
    });
    const floor = new T.Mesh(
      new T.CircleGeometry(WIDE, 72).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: {},
        vertexShader:
          "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 q;${NOISE}
void main(){float r=length(q),a=atan(q.x,q.y),ring=floor(r/1.43),many=max(6.,floor(ring*7.+6.));
float t=(a/6.2831853+.5)*many+ring*.37,nth=floor(t),f=fract(t),g=fract(r/1.43);
float wide=r*6.2831853/many,own=rnd(vec2(nth,ring+2.));
vec3 c=mix(vec3(.44,.28,.20),vec3(.62,.42,.28),own);
float grain=soft(vec2(f*wide*16.+own*40.,r*1.6+own*9.))*.6+soft(vec2(f*wide*44.,r*3.1+own*5.))*.4;
c*=.80+.36*grain;
float gap=min(min(f,1.-f)*wide,min(g,1.-g)*1.43);c=mix(vec3(.16,.09,.10),c,smoothstep(.012,.045,gap));
c*=1.+.16*smoothstep(.09,.03,gap)*smoothstep(.03,.05,gap);
// A rose of the winds in its middle, let into the wood.
float p=abs(fract(a/1.5707963+.5)-.5)*1.5707963,star_=r*(cos(p)+sin(p)*3.4);
float half_=step(0.,fract(a/1.5707963+.5)-.5);
c=mix(c,mix(vec3(.93,.74,.40),vec3(.60,.38,.20),half_),smoothstep(2.05,2.0,star_)*smoothstep(.0,.06,2.0-star_));
c=mix(c,vec3(.86,.64,.33),smoothstep(.05,.03,abs(r-2.35))+smoothstep(.03,.015,abs(r-2.52)));
// The light of the earth lies on the boards, and it gets darker to the edge.
c*=mix(1.05,.62,smoothstep(3.,${WIDE.toFixed(1)},r));c+=vec3(.10,.22,.38)*smoothstep(3.5,-7.,q.y)*.55;
gl_FragColor=vec4(c,1.);}`,
      }),
    );
    floor.position.set(0, -0.01, DECK);
    const rim = new T.Mesh(new T.TorusGeometry(WIDE, 0.13, 10, 90).rotateX(Math.PI / 2), brass);
    rim.position.set(0, -0.02, DECK);
    const [from, to] = [-0.16 * Math.PI, 1.16 * Math.PI];
    const rail = (high: number, thick: number) => {
      const t = new T.Mesh(
        new T.TorusGeometry(WIDE - 0.1, thick, 8, 80, to - from).rotateZ(from).rotateX(-Math.PI / 2),
        brass,
      );
      t.position.set(0, high, DECK);
      return t;
    };
    const posts = new T.InstancedMesh(
      new T.CylinderGeometry(0.045, 0.06, 1, 8).translate(0, 0.5, 0),
      brass,
      POSTS,
    );
    const m = new T.Matrix4();
    for (let i = 0; i < POSTS; i++) {
      const a = from + ((to - from) * i) / (POSTS - 1);
      posts.setMatrixAt(
        i,
        m.makeTranslation(Math.cos(a) * (WIDE - 0.1), 0, DECK - Math.sin(a) * (WIDE - 0.1)),
      );
    }
    posts.frustumCulled = false;
    return [floor, rim, rail(1, 0.075), rail(0.5, 0.035), posts];
  }
  protected moves(dt: number) {
    const k = this.calm || this.#new ? 1 : 1 - Math.exp(-dt * 2.2);
    this.#new = false;
    const v = this.#turn.value;
    v.x += (((((this.at[0] - v.x) % 360) + 540) % 360) - 180) * k;
    v.y += (this.at[1] - v.y) * k;
  }
}
