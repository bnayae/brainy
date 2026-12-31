// What wakes in the street of chemistry when somebody comes near, and goes quiet again behind them: the pool, the air, a candle, the gold and an iron gate.
// From far each of them is an ordinary thing of the street. All the balls of all of them are drawn in one go (glass.js).
import * as T from "three";
import { glassMolecules } from "./glass.js";

const ease = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * t * (t * (6 * t - 15) + 10);
  },
  mix = (a, b, t) => a + (b - a) * t,
  f = (v) => (Number.isInteger(v) ? `${v}.` : `${v}`);
const NOISE = `float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}`;

// ---- names. No frame: white letters of the app over a soft shadow, each in the colour of its element
const INK = { H: "#ffffff", O: "#ff8272", C: "#d3d7de", N: "#9db0ff", Au: "#ffd75e", Fe: "#ffa27a" };
export const NAMES = {
  water: [
    ["H", "H"],
    ["2", "H"],
    ["O", "O"],
  ],
  carbon: [
    ["C", "C"],
    ["O", "O"],
    ["2", "O"],
  ],
  oxygen: [
    ["O", "O"],
    ["2", "O"],
  ],
  nitrogen: [
    ["N", "N"],
    ["2", "N"],
  ],
  gold: [["Au", "Au"]],
  rust: [
    ["Fe", "Fe"],
    ["2", "Fe"],
    ["O", "O"],
    ["3", "O"],
  ],
};
/** the names of what is made of others, and not only there */
const FORMED = new Set(["water", "carbon", "rust"]);
const paper = (w, h) => {
  if (globalThis.CANVAS) return globalThis.CANVAS(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
const LONG = {}, // how much of its picture a name fills
  UP_ = new T.Vector3(0, 1, 0);
const written = (name) => {
  const w = 256,
    h = 96,
    c = paper(w, h),
    x = c.getContext("2d"),
    size = 58,
    font = (t) => `600 ${/\d/.test(t) ? size * 0.62 : size}px RubikV, Rubik, sans-serif`;
  let long = 0;
  for (const [t] of NAMES[name]) {
    x.font = font(t);
    long += x.measureText(t).width;
  }
  LONG[name] = long / w;
  let q = (w - long) / 2;
  x.save();
  x.translate(w / 2, h / 2);
  x.scale(long * 0.86, h * 0.5);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(8,12,22,.46)");
  g.addColorStop(0.55, "rgba(8,12,22,.22)");
  g.addColorStop(1, "rgba(8,12,22,0)");
  x.fillStyle = g;
  x.fillRect(-1, -1, 2, 2);
  x.restore();
  x.shadowColor = "rgba(8,12,22,.8)";
  x.shadowBlur = 9;
  for (const [t, k] of NAMES[name]) {
    x.font = font(t);
    x.fillStyle = INK[k];
    x.fillText(t, q, h / 2 + 20 + (/\d/.test(t) ? 10 : 0));
    q += x.measureText(t).width;
  }
  const px = x.getImageData(0, 0, w, h).data,
    out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) out.set(px.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
  const t = new T.DataTexture(out, w, h);
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
};
class Name {
  constructor() {
    this.o = new T.Mesh(
      new T.PlaneGeometry(1, 96 / 256),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { map: { value: null }, show: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(length(modelMatrix[0].xyz));gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform sampler2D map;uniform float show;varying vec2 q;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
      }),
    );
    this.o.renderOrder = 12;
    this.o.frustumCulled = false;
    this.o.visible = false;
  }
  /** beside a thing: `at` its middle, `far` how wide it is, `right` the direction of the right of the picture. Never smaller than can be read */
  set(name, at, far, right, show, cam, tall, up = far) {
    this.o.visible = show > 0.01;
    if (!this.o.visible) return;
    this.made ??= {};
    this.made[name] ??= written(name);
    const d = at.distanceTo(cam.position),
      metre = tall / (2 * d * Math.tan((cam.fov * Math.PI) / 360)), // points of the screen to a metre there
      size = Math.min(Math.max(0.27, 15 / metre), Math.max(tall * 0.05, 15) / metre); // how high the letters stand
    this.o.material.uniforms.map.value = this.made[name];
    this.o.material.uniforms.show.value = show;
    this.o.scale.setScalar(size * (256 / 42));
    this.o.position.copy(at).addScaledVector(right, far + size * 1.25);
    // a name is always whole in the picture: where there is no room beside the thing it stands over it
    const half = this.o.scale.x * 0.5 * LONG[name],
      end = new T.Vector3().copy(this.o.position).addScaledVector(right, half).project(cam).x;
    if (end > 0.95) {
      this.o.position.copy(at).addScaledVector(UP_, up + size * 0.9);
      const over = new T.Vector3().copy(this.o.position).addScaledVector(right, half).project(cam).x - 0.95;
      if (over > 0)
        this.o.position.addScaledVector(right, -over * d * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect);
    }
  }
}

// ---- a small round cloud with body, lit by the evening from above and by the pool from below. Each of its puffs comes at its own time
const PUFFS = [
  [0, 0, 0, 0.62],
  [-0.56, -0.1, 0.08, 0.44],
  [0.55, -0.08, 0.05, 0.47],
  [-0.24, 0.3, -0.05, 0.44],
  [0.28, 0.34, 0.02, 0.46],
  [-0.94, -0.2, 0, 0.27],
  [0.95, -0.19, 0, 0.29],
];
const cloud = () => {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { grow: { value: 0 }, fed: { value: 0 }, time: { value: 0 } },
      vertexShader:
        "varying vec2 q;void main(){q=position.xy*vec2(1.55,1.10);vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=q*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader: `varying vec2 q;uniform float grow,fed,time;${NOISE}
 void main(){vec2 p=q-vec2(0.,.04);float t=time*.10,w1=vn(p*3.1+vec2(t,-t*.6)),w2=vn(p*7.3-vec2(t*1.3,t)),w3=vn(p*15.+t);vec2 e=p+(vec2(w1,vn(p*3.1+9.-t))-.5)*.13+(vec2(w2,vn(p*7.3+4.))-.5)*.060;
 float far=0.,sum=0.;vec3 n=vec3(0.);
 ${PUFFS.map(([x, y, z, r], i) => `{float k=smoothstep(${f(i * 0.09)},${f(+(i * 0.09 + 0.45).toFixed(2))},grow),r=${f(r)}*(k*.92+.08*k*sin(time*.5+${f(i * 1.7)}));vec2 d=e-vec2(${f(x)},${f(y)})*(.45+.55*k);float g=1.-dot(d,d)/max(r*r,1e-4);if(g>-.9&&k>0.){float s=exp(3.4*g)*k;vec3 m=vec3(d/max(r,.01),sqrt(max(g,0.))+${f(0.12 + z)});n+=m*s;sum+=s;far=max(far,g+.0);}}`).join("\n ")}
 if(sum<=0.)discard;n=normalize(n/sum+vec3((w2-.5)*.55,(w3-.5)*.34+(w1-.5)*.3,.05));
 float a=smoothstep(-.02,.62,far+(w2-.5)*.30+(w3-.5)*.12);
 float sky=clamp(n.y*.62+.42,0.,1.),sun=clamp(dot(n,normalize(vec3(-.75,.12,.35))),0.,1.),low=clamp(-n.y*.9+.10,0.,1.);
 vec3 c=mix(vec3(.36,.34,.62),vec3(.86,.88,1.),sky*sky*(3.-2.*sky));c+=vec3(.52,.24,.20)*pow(sun,1.6)*.62+vec3(.05,.42,.48)*low*(.55+.8*fed);c+=vec3(.85,.93,1.)*(1.-a)*.16;c*=1.+.12*fed;
 a*=mix(.66,.90,smoothstep(.1,.8,far));gl_FragColor=vec4(c,1.)*a;}`,
    }),
  );
  m.renderOrder = 6;
  m.frustumCulled = false;
  return m;
};

// ---- the water of the pool: dark and still, and full of light when somebody is near
const surface = ({ at: [x, y, z], r, mir, mv, low }) => {
  const u = {
      mir,
      mv,
      low,
      time: { value: 0 },
      wake: { value: 0 },
      rings: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -9, 0)) },
      lit: { value: new T.Vector3() },
    },
    m = new T.Mesh(
      new T.CircleGeometry(r, 64).rotateX(-Math.PI / 2).translate(x, y, z),
      new T.ShaderMaterial({
        uniforms: u,
        depthWrite: false,
        vertexShader:
          "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p;uniform sampler2D mir;uniform mat4 mv;uniform float time,wake,low;uniform vec4 rings[4];uniform vec3 lit;${NOISE}
 float light(vec2 p,float t){float v=1.;for(int k=0;k<2;k++){vec2 e=p*(k==0?1.7:2.6)+vec2(t*.10,-t*.07)*(k==0?1.:-1.4);e+=.35*vec2(vn(e*1.3+t*.2),vn(e*1.3-t*.17+7.));vec2 i=floor(e),f=fract(e);float d=1.,d2=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h(i+g),h(i+g+31.));o=.5+.42*sin(t*.55+6.28*o);float r=length(g+o-f);if(r<d){d2=d;d=r;}else d2=min(d2,r);}v*=smoothstep(.30,.0,d2-d);}return v;}
 void main(){if(low>-1.)discard;vec2 w=p.xz-vec2(${f(x)},${f(z)});float r=length(w)/${f(r)},line=0.;vec2 bend=vec2(0.);
 for(int i=0;i<4;i++){float a=time-rings[i].z;if(a<0.||a>3.2)continue;vec2 e=w-rings[i].xy;float d=length(e),R=a*.52+.03,k=exp(-pow((d-R)*13.,2.))*exp(-a*1.15)*rings[i].w,k2=exp(-pow((d-R*.62)*15.,2.))*exp(-a*1.7)*.5*rings[i].w;bend+=normalize(e+1e-4)*(k+k2);line+=k+k2;}
 bend+=(vec2(vn(w*2.1+time*.35),vn(w*2.1-time*.3+9.))-.5)*.55;
 vec4 m=mv*vec4(p.x,0.,p.z,1.);vec3 up=texture2D(mir,m.xy/m.w+bend*.022).rgb;float f=pow(1.-max(0.,normalize(cameraPosition-p).y),2.4),deep=exp(-r*r*2.4);
 vec3 c=mix(vec3(.030,.085,.125),vec3(.045,.17,.21),deep);
 c+=vec3(.10,.62,.68)*wake*(.10+.44*deep)+vec3(.42,.95,.92)*pow(light(w,time),1.4)*(.05+wake*(.10+.22*deep));
 c=mix(c,up,clamp(.10+.72*f,0.,.72)*(1.-.42*wake));c+=vec3(.75,1.,1.)*line*.34;
 c*=mix(.52,1.,smoothstep(1.,.90,r));c+=vec3(.55,.85,.95)*smoothstep(.022,.0,abs(r-.985))*(.12+.22*wake);
 vec2 e=w-lit.xy;c+=vec3(.70,1.,.98)*lit.z*(exp(-dot(e,e)*7.)*.42+exp(-dot(e,e)*80.)*.5);
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
  m.renderOrder = 1;
  return { m, u };
};

// ---- a flame: blue at its foot, bright in the middle
const flame = () => {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { on: { value: 0 }, time: { value: 0 } },
      vertexShader:
        "varying vec2 q;void main(){q=position.xy;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=q*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader: `varying vec2 q;uniform float on,time;${NOISE}
 void main(){float y=(q.y+.42)/(.62*on+.02),s=(vn(vec2(time*2.6,q.y*2.+time*1.7))-.5)*.10*max(y,0.);float w=.150*sqrt(max(0.,y+.10))*pow(max(0.,1.-y),.78)*2.1,x=abs(q.x-s*.7);
 float a=smoothstep(w,w*.55,x)*step(-.1,y)*step(y,1.),core=smoothstep(w*.62,.0,x)*smoothstep(1.,.35,y);vec3 c=mix(vec3(1.,.45,.10),vec3(1.,.86,.46),core)*a;c=mix(c,vec3(.18,.35,1.)*a,smoothstep(.22,.0,y)*.8);
 c+=vec3(1.,.55,.22)*exp(-dot(q-vec2(0.,-.1),q-vec2(0.,-.1))*5.)*.40*on*(.92+.08*sin(time*9.))*smoothstep(1.,.6,length(q));gl_FragColor=vec4(c*min(1.,on*1.6),1.);}`,
    }),
  );
  m.renderOrder = 5;
  m.frustumCulled = false;
  return m;
};

const spin = (s, t, much = 1) =>
  new T.Quaternion().setFromEuler(
    new T.Euler(
      0.35 * Math.sin(t * 0.5 + s),
      0.9 * Math.sin(t * 0.33 + s * 2),
      s * 0.7 + t * 0.16 * much * (s > 2.5 ? -1 : 1),
    ),
  );
const ROUND = 15, // seconds until the pool begins again
  RISE = 3.0,
  BIG = 0.4,
  FEW = 0.25;
const CAST = [
  { shape: "water", x: -1.0, z: 0.35, size: BIG, from: 1.0, end: "cloud", label: true, spin: 0.2 },
  { shape: "carbon", x: 1.0, z: 0.1, size: BIG * 0.92, from: 7.6, end: "air", label: true, spin: 1.7 },
  { shape: "water", x: 0.75, z: -0.9, size: FEW * 0.9, from: 0.4, end: "cloud", spin: 3.3 },
  { shape: "water", x: -1.7, z: 0.2, size: FEW, from: 1.9, end: "stay", rest: -0.2, spin: 2.4 },
  { shape: "carbon", x: 1.5, z: -0.2, size: FEW, from: 2.6, end: "stay", rest: -0.26, spin: 0.9 },
  { shape: "water", x: 1.75, z: 0.75, size: FEW * 1.05, from: 3.4, end: "stay", rest: -0.17, spin: 4.1 },
  { shape: "water", x: -0.6, z: -0.6, size: FEW * 0.95, from: 4.2, end: "cloud", spin: 5.4 },
  { shape: "carbon", x: -1.05, z: 0.55, size: FEW * 0.95, from: 5.4, end: "air", spin: 5.0 },
  { shape: "water", x: -0.75, z: 1.1, size: FEW, from: 6.0, end: "stay", rest: -0.3, spin: 1.2 },
  { shape: "water", x: -1.3, z: 0.7, size: FEW * 0.95, from: 6.4, end: "cloud", spin: 0.4 },
];

// what a touch on a thing says. A sentence or two, and only when asked
const SAY = {
  pool: {
    water: [
      "H₂O",
      "מים. חמצן אחד ושני מימנים בכל מולקולה. כשהן עולות לאוויר ומתקררות, הן נעשות טיפות קטנות: ענן.",
    ],
    carbon: ["CO₂", "פחמן דו-חמצני, הגז שבבועות של סודה. באוויר הוא מתפזר, ואי אפשר לראות אותו."],
  },
  air: [
    "O₂",
    "חמצן, מה שהגוף לוקח מהאוויר. מכל חמש מולקולות באוויר רק אחת היא חמצן. כמעט כל השאר הן חנקן, N₂.",
  ],
  candle: [
    "O₂ → CO₂ + H₂O",
    "הנר לוקח חמצן מהאוויר. מהשעווה ומהחמצן נוצרים פחמן דו-חמצני ומים, ויוצאים אור וחום.",
  ],
  gold: ["Au", "זהב. כל האטומים בו זהים, ומסודרים בשורות. הוא לא מחליד, ולכן תכשיטים עתיקים עוד מבריקים."],
  gate: ["Fe₂O₃", "חלודה. ברזל שפוגש חמצן ומים מחליד לאט, ולכן צובעים שערים."],
};

/** `spots`: what wakes and where (areas.py). `mir`, `mv`: the street upside down, as the ground has it. `behind`: the picture without the glass */
export function wakes({ spots, mir, mv, low, behind, rust }) {
  const over = new T.Scene(),
    under = new T.Group(),
    glass = glassMolecules({ behind, max: 110 }),
    names = [new Name(), new Name(), new Name()],
    R = new T.Vector3(),
    E = new T.Vector3(),
    UP = new T.Vector3(0, 1, 0);
  over.add(glass.group, ...names.map((n) => n.o));
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const S = Object.fromEntries(
    Object.entries(spots).map(([k, s]) => [k, { ...s, on: 0, t: 0, near: false }]),
  );
  let list,
    dots,
    tags,
    wide,
    fresh = [];

  const DO = {
    pool(s, dt, cam) {
      s.water ??= (() => {
        const w = surface({ at: s.at, r: s.r, mir, mv, low });
        under.add(w.m);
        return w;
      })();
      const u = s.water.u;
      u.time.value += dt;
      u.wake.value = s.on;
      u.lit.value.z = 0;
      if (s.on <= 0) {
        s.side = null;
        if (s.cloud) s.cloud.visible = false;
        return;
      }
      // the side of the cloud is chosen as she comes, and stays
      if (!s.side) {
        s.side = R.clone();
        s.front = V(-E.x, 0, -E.z).normalize();
        s.high = wide ? 3.15 : 3.35;
        s.sky = null;
        s.lead = {};
        if (!s.cloud) {
          s.cloud = cloud();
          over.add(s.cloud);
        }
      }
      const spread = wide ? 1 : 0.86,
        at = (x, y, z) =>
          V(s.at[0], s.at[1] + y, s.at[2])
            .addScaledVector(s.side, x)
            .addScaledVector(s.front, z),
        t = s.t,
        // where in the picture a place is: -1 its left edge, 1 its right
        across = (q) => q.project(cam).x;
      // the cloud keeps to the left of the pool, whole in the picture, and drifts softly when the picture turns
      const goal = V(s.at[0], s.at[1] + s.high, s.at[2]).addScaledVector(R, wide ? -2.3 : -0.95),
        edge = 1 - (wide ? 0.2 : 0.5),
        is = across(goal.clone()),
        inside = Math.min(edge, Math.max(-edge, is)),
        metre = across(goal.clone().add(R)) - is;
      goal.addScaledVector(R, Math.min(2.5, Math.max(-2.5, (inside - is) / Math.max(0.05, metre))));
      for (
        let i = 0;
        i < 12 &&
        goal.y > s.at[1] + 1.8 &&
        goal
          .clone()
          .add(V(0, 0.75, 0))
          .project(cam).y > 0.94;
        i++
      )
        goal.y -= 0.12;
      if (s.sky) s.sky.lerp(goal, 1 - Math.exp(-dt * 0.9));
      else s.sky = goal;
      const O = s.sky.clone().sub(V(s.at[0], s.at[1], s.at[2])),
        C = [O.dot(s.side), O.y, O.dot(s.front)],
        hers = s.her ? across(V(s.her.x, s.at[1] + 0.8, s.her.z)) : 9;
      // where one of the two that lead rises: near its place, inside the picture with room for its name, and not behind her
      const clear = (m) => {
        let best = null;
        for (let i = -8; i <= 8; i++) {
          const x = i * 0.2,
            q = across(at(x, 0.6, m.z)),
            out = Math.max(0, -(wide ? 0.85 : 0.7) - q, q - (wide ? 0.72 : 0.42)),
            hid = Math.max(0, (wide ? 0.13 : 0.3) - Math.abs(q - hers)),
            cost = Math.abs(x - m.x * spread) * 0.12 + out * 9 + hid * 4;
          if (!best || cost < best[0]) best = [cost, x];
        }
        return best[1];
      };
      const place = (m, a) => {
        s.lead[m.shape] ??= { x: clear(m), a: 0 };
        const l = s.lead[m.shape];
        if (a < l.a) l.x = clear(m); // a new one begins
        l.a = a;
        if (a < RISE * 0.7) l.x += (clear(m) - l.x) * (1 - Math.exp(-dt * 2));
        return l.x;
      };
      let ring = 0,
        fed = 0;
      for (const m of CAST) {
        const stay = m.end === "stay";
        if (t < m.from) continue;
        const a = stay ? t - m.from : (t - m.from) % ROUND,
          x = m.label ? place(m, a) : m.x * spread,
          up = ease(0, RISE * 1.12, a);
        let y = mix(-1.05, stay ? m.rest : 0.02, up),
          px = x + 0.05 * Math.sin(a * 0.9 + m.spin),
          z = m.z,
          size = m.size * (!m.label ? 1 : wide ? 1.1 : 1.25) * mix(0.55, 1, ease(0.3, RISE, a)),
          show = ease(0, 1.1, a) * (stay ? 0.8 : 1),
          blur = 1 - ease(0.7, RISE * 0.96, a) * (stay ? 0.86 : 1),
          deep = stay ? 0.72 : 1 - ease(RISE * 0.82, RISE * 1.12, a);
        if (stay) y += 0.035 * Math.sin(a * 1.1 + m.spin);
        const b = a - RISE;
        if (!stay && b > -0.2 && b < 3 && ring < 4) {
          const q = at(x, 0, m.z);
          u.rings.value[ring++].set(
            q.x - s.at[0],
            q.z - s.at[2],
            u.time.value - b - 0.12,
            (m.label ? 1 : 0.6) * s.on,
          );
          const k = ease(-0.2, 0.05, b) * (1 - ease(0.05, 0.9, b)) * (m.label ? 1 : 0.5) * s.on;
          if (k > u.lit.value.z) u.lit.value.set(q.x - s.at[0], q.z - s.at[2], k);
        }
        if (!stay && b > 0) {
          const l = m.end === "cloud" ? 3.9 : 4.0,
            k = Math.min(1, b / l),
            e = k * k * (1.6 - 0.6 * k);
          if (m.end === "cloud") {
            px =
              mix(px, C[0] + 0.14 * Math.sin(m.spin), ease(0.08, 1, k)) +
              Math.sin(k * Math.PI) * 0.22 * spread;
            y = mix(y, C[1] - 0.12, e * (2 - e) * 0.35 + e * 0.65);
            fed = Math.max(fed, ease(l - 0.5, l, b) * (1 - ease(l, l + 1.6, b)));
          } else {
            px += 0.14 * Math.sin(b * 0.9) * spread;
            y += 1.5 * e;
          }
          z = mix(z, m.end === "cloud" ? C[2] : 0, ease(0, 1, k));
          size *= mix(1, m.end === "cloud" ? 0.42 : 0.5, ease(0.25, 1, k));
          show *= 1 - ease(m.end === "cloud" ? 0.86 : 0.5, 1, k);
          blur = 0.75 * ease(m.end === "cloud" ? 0.84 : 0.55, 1, k);
          if (m.end === "air")
            for (let i = 0; i < 9; i++) {
              const g = ease(0.5 + i * 0.03, 0.72 + i * 0.02, k) * (1 - ease(0.78, 1, k));
              if (g > 0.01)
                dots.push({
                  at: at(
                    px + Math.sin(i * 2.4 + b * 0.3) * (0.08 + 0.3 * k) * 0.8,
                    y + Math.cos(i * 1.9) * 0.14 + 0.25 * (k - 0.5) * (i % 3),
                    0,
                  ),
                  size: 0.012 + 0.006 * (i % 3),
                  colour: [0.8, 0.95, 1],
                  show: g * 0.8 * s.on,
                });
            }
          if (m.label)
            tags.push([
              m.shape,
              at(px, y, z),
              size * 1.25,
              ease(0.35, 1.0, b) * (1 - ease(2.3, 3.1, b)) * s.on,
            ]);
        }
        // when nobody is near they sink back and fade
        const gone = 1 - s.on;
        y -= gone * (y < 0.1 ? 0.5 : 0);
        if (y < 0) y *= 0.34; // under water a thing looks less deep than it is
        list.push({
          shape: m.shape,
          at: at(px, y, z),
          turn: spin(m.spin, t),
          size,
          show: show * s.on,
          blur: Math.max(blur, gone * 0.8),
          deep,
          light: 1,
        });
      }
      while (ring < 4) u.rings.value[ring++].z = -99;
      for (let i = 0; i < 20; i++) {
        const an = i * 2.399,
          q = 0.3 + 1.7 * Math.sqrt((i + 0.5) / 20);
        dots.push({
          at: V(
            s.at[0] + Math.cos(an) * q + 0.06 * Math.sin(t * 0.3 + i),
            s.at[1] - 0.16 + 0.03 * Math.sin(t * 0.4 + i * 1.7),
            s.at[2] + Math.sin(an) * q,
          ),
          size: 0.045 + 0.03 * (i % 3),
          colour: i % 4 ? [0.7, 0.98, 1] : [1, 0.5, 0.42],
          show: s.on * ease(0, 2, t) * (0.28 + 0.24 * Math.sin(t * 0.8 + i * 2.1)),
        });
      }
      // the first drops make it: it is not there before them
      const grow = ease(5.4, 13, t) * s.on,
        c = s.cloud;
      c.visible = grow > 0.005;
      c.position.copy(s.sky);
      c.position.y += 0.05 * Math.sin(t * 0.4);
      c.scale.setScalar(wide ? 0.98 : 0.8);
      c.material.uniforms.grow.value = grow;
      c.material.uniforms.fed.value = fed;
      c.material.uniforms.time.value = t;
    },
    // most of the air is nitrogen: of every five molecules about one is oxygen
    air(s, dt) {
      if (s.on <= 0) {
        s.mid = s.head = null;
        return;
      }
      s.mid ??= V(s.her.x, s.at[1], s.her.z).addScaledVector(V(E.x, 0, E.z).normalize(), 0.9);
      // the one with the name floats beside her, inside the picture, with room for its letters
      const beside = V(s.her.x, s.at[1] + 0.35, s.her.z)
        .addScaledVector(V(E.x, 0, E.z).normalize(), 1.0)
        .addScaledVector(R, wide ? 1.0 : 0.62);
      if (s.head) s.head.lerp(beside, 1 - Math.exp(-dt * 1.8));
      else s.head = beside;
      for (let i = 0; i < 15; i++) {
        const an = i * 2.399 + s.t * 0.035 * (i % 2 ? 1 : -1),
          q = 0.5 + s.r * Math.sqrt((i + 0.5) / 15),
          o = i % 5 === 2,
          lead = i === 2,
          k = ease(0.1 * i, 0.1 * i + 1.6, s.t) * s.on,
          p = lead
            ? s.head.clone().add(V(0.07 * Math.sin(s.t * 0.6), 0.1 * Math.sin(s.t * 0.5), 0))
            : V(
                s.mid.x + Math.cos(an) * q,
                s.at[1] + 1.0 * Math.sin(i * 1.9) + 0.12 * Math.sin(s.t * 0.5 + i),
                s.mid.z + Math.sin(an) * q,
              ),
          away = p.distanceTo(s.eye),
          far = lead ? 0 : Math.max(ease(5, 11, away), 1 - ease(1.6, 3.4, away)); // very near to the eye it only softens the picture
        list.push({
          shape: o ? "oxygen" : "nitrogen",
          at: p,
          turn: spin(i * 1.3, s.t * 1.4, 1.6),
          size: lead ? 0.42 : o ? 0.3 : 0.26,
          show: k * (lead ? 1 : 0.95 - 0.35 * far),
          blur: Math.max(1 - k, 0.55 * far),
          deep: 0,
          light: 1,
        });
        if (lead) tags.push(["oxygen", p, 0.4, ease(1.6, 2.6, s.t) * s.on]);
      }
    },
    // the flame takes oxygen from the air, and gives back carbon dioxide and water
    candle(s, dt) {
      if (!s.fire) {
        s.fire = flame();
        over.add(s.fire);
      }
      s.fire.visible = s.on > 0.01;
      s.fire.position.set(...s.at);
      s.fire.scale.setScalar(0.62);
      s.fire.material.uniforms.on.value = ease(0, 0.9, s.t) * s.on;
      s.fire.material.uniforms.time.value += dt;
      if (s.on <= 0) return;
      for (let i = 0; i < 9; i++) {
        const l = 5.4,
          a = s.t - 0.8 - i * 0.62;
        if (a < 0) continue;
        const k = (a % l) / l,
          n = Math.floor(a / l),
          an = i * 2.399 + n * 1.1,
          into = i % 3 !== 0,
          lead = i === 1 || i === 3;
        if (into) {
          const q = 1.35 * (1 - ease(0, 1, k)) + 0.05,
            // the one with a name comes from the right, so its letters never stand on the flame
            p = lead
              ? V(...s.at)
                  .addScaledVector(R, q * 0.8)
                  .add(V(0, -0.1 + 0.45 * (1 - k), 0))
              : V(
                  s.at[0] + Math.cos(an) * q,
                  s.at[1] - 0.25 + 0.5 * Math.sin(i * 2.1) * (1 - k),
                  s.at[2] + Math.sin(an) * q,
                );
          list.push({
            shape: "oxygen",
            at: p,
            turn: spin(i, s.t, 2),
            size: lead ? 0.17 : 0.12,
            show: ease(0, 0.2, k) * (1 - ease(0.88, 1, k)) * s.on,
            blur: Math.max(1 - ease(0, 0.25, k), 0),
            deep: 0,
            light: 1,
          });
          if (lead) tags.push(["oxygen", p, 0.2, ease(0.12, 0.25, k) * (1 - ease(0.7, 0.86, k)) * s.on]);
        } else {
          const shape = (i / 3 + n) % 2 ? "carbon" : "water",
            p = V(
              s.at[0] + 0.22 * Math.sin(k * 5 + i),
              s.at[1] + 0.35 + 1.5 * k,
              s.at[2] + 0.18 * Math.cos(k * 4 + i),
            );
          list.push({
            shape,
            at: p,
            turn: spin(i + n, s.t, 1),
            size: 0.15,
            show: ease(0, 0.16, k) * (1 - ease(0.7, 1, k)) * s.on,
            blur: Math.max(1 - ease(0, 0.2, k), ease(0.65, 1, k) * 0.8),
            deep: 0,
            light: 1,
          });
          if (lead) tags.push([shape, p, 0.22, ease(0.16, 0.3, k) * (1 - ease(0.6, 0.78, k)) * s.on]);
        }
      }
    },
    // the atoms of gold stand in rows, one beside the other, as in every piece of it
    gold(s) {
      if (s.on <= 0) return;
      const a = 0.25,
        turn = new T.Quaternion().setFromAxisAngle(UP, s.t * 0.22),
        P = [];
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) if ((x + y + z + 3) % 2 === 0) P.push([x, y, z]);
      P.forEach(([x, y, z], i) => {
        const k = ease(0.3 + i * 0.09, 1.8 + i * 0.09, s.t) * s.on,
          p = V(x * a, y * a, z * a)
            .applyQuaternion(turn)
            .multiplyScalar(mix(0.25, 1, k))
            .add(V(s.at[0], s.at[1] - 0.8 * (1 - k), s.at[2]));
        list.push({ shape: "gold", at: p, turn, size: 0.31, show: k, blur: 1 - k, deep: 0, light: 1 });
      });
      tags.push(["gold", V(...s.at), 0.62, ease(2.4, 3.3, s.t) * s.on]);
    },
    // iron, and the oxygen of the air that comes to it: together they are rust. Where the oxygen lands the gate itself turns brown, and the brown spreads
    gate(s) {
      const T_ = s.t % 17;
      // what has rusted stays until she has gone
      s.brown =
        s.on > 0
          ? Math.max(s.brown ?? 0, Math.min(1.5, 1.2 * ease(5, 12.5, T_) + 0.3 * Math.floor(s.t / 17)))
          : 0;
      // on the bars it stands exactly behind the atoms, from wherever she looks
      if (s.brown <= 0) s.spot = null;
      else if (!s.spot) {
        const eye = V(...s.eye),
          a = V(s.at[0], s.at[1] + 0.12, s.at[2]).addScaledVector(V(...s.out), 0.16),
          d = a.clone().sub(eye),
          o = V(...s.out),
          far =
            V(...s.at)
              .addScaledVector(o, -0.2)
              .sub(eye)
              .dot(o) / d.dot(o);
        s.spot = eye.addScaledVector(d, far);
      }
      if (s.spot) rust?.value.set(s.spot.x, s.spot.y, s.spot.z, s.brown * ease(0, 0.8, s.on));
      else rust?.value.setW(0);
      if (s.on <= 0) return;
      const side = V(...s.side),
        out = V(...s.out),
        a = 0.3, // the size of everything here, as that of the molecules of the air
        at = (x, y, z) =>
          V(...s.at)
            .addScaledVector(side, x * a)
            .addScaledVector(UP, y * a + 0.12)
            .addScaledVector(out, z * a + 0.16),
        end = 1 - ease(15.6, 16.8, T_),
        still = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), out);
      for (let i = 0; i < 4; i++) {
        const k = ease(0.3 + i * 0.12, 1.6 + i * 0.12, T_) * s.on * end;
        list.push({
          shape: "iron",
          at: at((i % 2 ? 1 : -1) * 1.25, (i >> 1 ? 1 : -1) * 1.0, 0),
          turn: still,
          size: a,
          show: k,
          blur: 1 - k,
          deep: 0,
          light: 1,
        });
      }
      const HOME = [
        [
          [0, 1.0, 0],
          [0, -1.0, 0],
        ],
        [
          [-1.25, 0, 0],
          [1.25, 0, 0],
        ],
        [
          [0, 0, 0.45],
          [0, 0, -0.45],
        ],
      ];
      for (let i = 0; i < 3; i++) {
        const go = ease(3 + i * 1.5, 6.5 + i * 1.5, T_),
          part = ease(0.72, 1, go),
          from = [(i - 1) * 4.6 + 1.2, 3.4 + i + 0.2 * Math.sin(s.t + i), 3],
          p = at(...from.map((v, m) => mix(v, m === 2 ? 1.2 : 0, go))),
          k = ease(1.6 + i * 0.4, 2.8 + i * 0.4, T_) * s.on * end;
        if (part < 0.02)
          list.push({
            shape: "oxygen",
            at: p,
            turn: spin(i * 2, s.t, 1.4),
            size: 0.24,
            show: k,
            blur: 1 - k,
            deep: 0,
            light: 1,
          });
        else
          for (const h of HOME[i])
            list.push({
              shape: "one",
              at: p.clone().lerp(at(...h), part),
              turn: still,
              size: 0.25,
              show: k,
              blur: 0,
              deep: 0,
              light: 1,
            });
        if (i === 0) tags.push(["oxygen", p, 0.24, k * (1 - ease(0.6, 0.8, go))]);
      }
      const all = ease(9.4, 10.6, T_) * s.on * end;
      if (all > 0.01)
        list.push({
          shape: "rust",
          lines: true,
          at: at(0, 0, 0),
          turn: still,
          size: a,
          show: all,
          blur: 1 - all,
          deep: 0,
          light: 1,
        });
      tags.push(["rust", at(1.25, 0, 0), 0.14, ease(10.2, 11.2, T_) * s.on * end, 0.42]);
    },
  };

  /** `her`: where the player stands, or nobody. `w`, `h`: the screen as it is read, and `ratio` its real points to each of those. Gives whether there is anything to draw over the picture */
  const step = (dt, her, cam, w, h, ratio = 1) => {
    list = [];
    dots = [];
    tags = [];
    wide = w >= h;
    cam.updateMatrixWorld();
    R.setFromMatrixColumn(cam.matrixWorld, 0);
    cam.getWorldDirection(E);
    // one thing leads: only what she is nearest to wakes
    let first = null;
    for (const s of Object.values(S)) {
      s.d = her ? Math.hypot(her.x - s.at[0], her.z - s.at[2]) / (s.far + (s.near ? 0.8 : 0)) : 9;
      if (s.d < 1 && s.d < (first?.d ?? 1)) first = s;
    }
    for (const [k, s] of Object.entries(S)) {
      s.near = s === first;
      s.on = Math.min(1, Math.max(0, s.on + (s.near ? dt / 1.3 : -dt / 1.7)));
      s.t = s.on > 0 ? s.t + dt : 0;
      s.eye = cam.position;
      s.her = her;
      const from = list.length;
      if (s.on > 0 || k === "pool" || s.fire) DO[k]?.(s, dt, cam);
      for (let i = from; i < list.length; i++) list[i].key = k;
    }
    glass.set(list, dots, cam, w * ratio, h * ratio);
    // one name for each thing, and the nearest first
    tags.sort((a, b) => b[3] - a[3]);
    fresh = tags
      .filter(([name, , , show]) => FORMED.has(name) && show > 0.01)
      .map(([name, at, far, show]) => ({ name, at: at.clone(), far, show }));
    names.forEach((n, i) => {
      if (tags[i]) n.set(tags[i][0], tags[i][1], tags[i][2], R, tags[i][3], cam, h, tags[i][4]);
      else n.o.visible = false;
    });
    return list.length + dots.length > 0;
  };
  /** what has just come about, the clearest first: its name (water, carbon, rust), where it stands, how far it reaches, and 0 to 1 for how much of it is there. A small sign for an explanation goes by this */
  const made = () => fresh;
  /** what stands at a place of the screen (both from 0 to 1, down from the top), if it is awake */
  const tap = (x, y, cam, aspect) => {
    let best = null;
    for (const m of list ?? []) {
      if (m.show < 0.3 || !m.key) continue;
      const p = m.at.clone().project(cam),
        d = Math.hypot((p.x * 0.5 + 0.5 - x) * aspect, 0.5 - p.y * 0.5 - y);
      if (p.z < 1 && d < (best?.d ?? 0.11)) best = { d, key: m.key, shape: m.shape };
    }
    if (!best) return null;
    const s = SAY[best.key],
      [name, text] = Array.isArray(s) ? s : s[best.shape];
    return { key: best.key, name, text };
  };
  return { over, under, step, tap, made, near: (k) => !!S[k]?.near, spots: S };
}
