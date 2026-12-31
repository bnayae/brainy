// A painted area. The paintings already hold the light, so nothing here is lit again: only graded, wet ground, glow, mist, moving water and the last sun.
// What stands where, and in which mood, comes from area.json. Nothing in this file knows which area it draws.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROUND, SWAY, SWAY_GLSL } from "./sway.js";

const f = (v) => (Number.isInteger(v) ? `${v}.` : `${v}`),
  V = (a) => `vec${a.length}(${a.map(f).join(",")})`;
const grade = (m) => `
vec3 grade(vec3 c,float s){float l=dot(c,vec3(.3,.59,.11)),w=smoothstep(.10,.34,c.r-c.b)*smoothstep(.42,.72,l);
 ${m.night ? `float own=smoothstep(.62,.86,max(c.r,max(c.g,c.b)))*smoothstep(.16,.42,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)));c*=mix(${V(m.night)},vec3(1.08),max(own,w));${m.white ? `c=mix(c,c*${V(m.white)},smoothstep(.46,.72,l));` : ""}` : ""}
 vec3 cool=pow(c,vec3(1.16))*${V(m.shade)}*mix(${V(m.dark)},vec3(1.),s);return mix(cool,c*${V(m.warm)},w);}
vec3 lamps(vec3 c,vec3 p,vec3 n){${m.day ? "return c;" : ""}vec3 g=vec3(0.);for(int i=0;i<NL;i++){vec3 d=L[i]-p;float r=dot(d,d);g+=${m.night ? "LC[i]" : "vec3(1.,.58,.24)"}*(.4+.6*max(0.,dot(n,d*inversesqrt(r))))/(1.+r*.20);}return c+(c*.9+.03)*g*1.5;}
vec3 mist(vec3 c,vec3 p){float d=distance(p,cameraPosition);return mix(c,${V(m.mist)},(1.-exp(-max(0.,d-16.)*.0075))*.8);}
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
${
  m.sun?.cast
    ? day(m.sun, m.cast)
    : m.sun
      ? `// the last sun comes in over the roofs on one side, and climbs up the walls on the other
vec3 sunny(vec3 c,vec3 p,vec3 n){vec3 D=${V(m.sun.dir)};float t=(p.x-(${f(m.sun.wall)}))/${f(-m.sun.dir[0])};if(t<4.)return c;float h=p.y+t*D.y,z=p.z+t*D.z,H=17.;
${m.sun.roofs.map(([a, b, h]) => ` if(z>=${f(a)}&&z<${f(b)})H=${f(h)};`).join("\n")}
 float lit=smoothstep(-.05,.12,h-H)*smoothstep(.06,.24,dot(n,normalize(D)));return mix(c,c*${V(m.sun.colour)}+vec3(.05,.015,0.),lit);}`
      : "vec3 sunny(vec3 c,vec3 p,vec3 n){return c;}"
}`;
// daylight: everything in the area throws a real shadow. Nothing in it moves, so the shadows are worked out once, when the area opens
const day = (s, size) => `
uniform sampler2D shadeMap;uniform mat4 castM;uniform float asDepth;
float deep(vec4 v){return dot(v,vec4(1.,1./255.,1./65025.,1./16581375.));}
vec4 split(float d){vec4 v=fract(d*vec4(1.,255.,65025.,16581375.));return v-v.yzww*vec4(1./255.,1./255.,1./255.,0.);}
float seen(vec2 u,float z){vec2 t=u*${f(size)}-.5,i=floor(t),k=smoothstep(.2,.8,t-i);
#define AT(a,b) step(z,deep(texture2D(shadeMap,(i+vec2(a,b)+.5)/${f(size)})))
 return mix(mix(AT(0.,0.),AT(1.,0.),k.x),mix(AT(0.,1.),AT(1.,1.),k.x),k.y);}
vec3 sunny(vec3 c,vec3 p,vec3 n){float k=dot(n,${V(unit(s.dir))}),lit=0.;if(k>.0){vec4 q=castM*vec4(p+n*.09,1.);lit=q.x<0.||q.x>1.||q.y<0.||q.y>1.?1.:(seen(q.xy,q.z-.0007)+seen(q.xy+vec2(1.3,.6)/${f(size)},q.z-.0009)+seen(q.xy-vec2(.6,1.3)/${f(size)},q.z-.0009))/3.;}
 return mix(c*${V(s.shade)},c*${V(s.colour)},lit*smoothstep(.03,.20,k));}`;
const unit = (a) => {
  const l = Math.hypot(...a);
  return a.map((v) => v / l);
};
const VERT = `attribute float shade;varying vec3 vP;varying vec2 vU;varying float vS;void main(){vU=uv;vS=shade;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export function build({ list, bin, tex, phone = false }) {
  const scene = new T.Scene(),
    LAMPS = list.lamps,
    STALLS = list.lights,
    GLOWS = list.glows ?? [],
    M = { ...list.mood, cast: phone ? 3072 : 4096 },
    L = { value: (M.day ? [[0, -99, 0]] : [...LAMPS, ...STALLS, ...GLOWS]).map((p) => new T.Vector3(...p)) },
    // at night every light has a colour of its own
    LC = {
      value: [...LAMPS, ...STALLS, ...GLOWS].map(
        ([, , , r = 1, g = 0.58, b = 0.24]) => new T.Vector3(r, g, b),
      ),
    },
    NL = L.value.length,
    still = [];
  const low = { value: -1e3 },
    time = { value: 0 },
    // where the sun stands, for the shadows
    cast = { value: null },
    castM = { value: new T.Matrix4() },
    asDepth = { value: 0 },
    litMap = { value: null },
    sky = M.sun?.cast ? { shadeMap: cast, castM, asDepth } : M.night ? { LC } : {},
    END = M.sun?.cast ? "if(asDepth>.5)gl_FragColor=split(gl_FragCoord.z);" : "";
  const HEAD = `precision highp float;\n#define NL ${NL}\nuniform vec3 L[NL];${M.night ? "uniform vec3 LC[NL];" : ""}varying vec3 vP;varying vec2 vU;varying float vS;uniform sampler2D map;uniform float low;\n${grade(M)}`;
  // a part that moves, or that is round: see sway.js
  const MOVING = VERT.replace(
    "void main(){",
    `attribute vec4 sway;attribute vec3 skin;varying vec3 vN;uniform float time;${SWAY_GLSL}void main(){vN=skin;`,
  ).replace("vec4(position,1.)", "vec4(swayed(position,sway,time),1.)");
  const painted = (map, holes, moves) =>
    new T.ShaderMaterial({
      uniforms: { L, map: { value: map }, low, time, ...sky },
      vertexShader: moves ? MOVING : VERT,
      side: T.DoubleSide,
      fragmentShader: `${HEAD}${moves ? "varying vec3 vN;" : ""}void main(){if(vP.y<low)discard;vec4 t=texture2D(map,vU);${holes ? `if(t.a<.5)discard;${M.leaf ? `if(t.g>t.r*.98)t.rgb*=${V(M.leaf)};` : ""}` : ""}vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));${moves ? "if(dot(vN,vN)>.01)n=normalize(vN);" : ""}gl_FragColor=vec4(mist(sunny(lamps(grade(t.rgb,vS),vP,n),vP,n),vP),1.);${END}}`,
    });
  const mats = {},
    behind = {};
  // everything that shares a painting becomes one mesh, so the phone draws it in one go
  const groups = {};
  for (const p of list.parts) {
    const D = { P: Float32Array, U: Float32Array, S: Uint8Array, I: p.wide ? Uint32Array : Uint16Array },
      a = (k) => new D[k](bin, p[k][0], p[k][1]);
    groups[p.sheet] ??= [];
    groups[p.sheet].push({ name: p.name, P: a("P"), U: a("U"), S: a("S"), I: a("I"), spots: p.spots });
  }
  for (const [sheet, G] of Object.entries(groups)) {
    const n = G.reduce((s, p) => s + p.S.length * p.spots.length, 0),
      P = new Float32Array(n * 3),
      U = new Float32Array(n * 2),
      S = new Uint8Array(n),
      I = new Uint32Array(G.reduce((s, p) => s + p.I.length * p.spots.length, 0));
    const W = G.some((p) => SWAY[p.name]) ? new Float32Array(n * 4) : null,
      N = W && new Float32Array(n * 3);
    let v = 0,
      k = 0;
    for (const p of G)
      for (const [x, y, z, turn] of p.spots) {
        const c = Math.cos(turn),
          s = Math.sin(turn),
          m = p.S.length;
        for (let i = 0; i < m; i++) {
          const a = p.P[i * 3],
            b = p.P[i * 3 + 2];
          P[(v + i) * 3] = x + a * c + b * s;
          P[(v + i) * 3 + 1] = y + p.P[i * 3 + 1];
          P[(v + i) * 3 + 2] = z - a * s + b * c;
          const o = W && ROUND[p.name]?.(a, p.P[i * 3 + 1], b);
          if (o) N.set([o[0] * c + o[2] * s, o[1], o[2] * c - o[0] * s], (v + i) * 3);
          const w = SWAY[p.name]?.(a, p.P[i * 3 + 1], b, [x, y, z]);
          if (w)
            W.set(
              [w[0] * c + w[2] * s, w[1], w[2] * c - w[0] * s, w[4] + (((w[3] % 1) + 1) % 1) * 0.999],
              (v + i) * 4,
            );
        }
        U.set(p.U, v * 2);
        S.set(p.S, v);
        for (const q of p.I) I[k++] = q + v;
        v += m;
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(P, 3));
    g.setAttribute("uv", new T.BufferAttribute(U, 2));
    g.setAttribute("shade", new T.BufferAttribute(S, 1, true));
    g.setIndex(new T.BufferAttribute(I, 1));
    if (W) g.setAttribute("sway", new T.BufferAttribute(W, 4));
    if (W) g.setAttribute("skin", new T.BufferAttribute(N, 3));
    mats[sheet] = painted(tex[sheet], false, !!W);
    scene.add(new T.Mesh(g, mats[sheet]));
  }
  // what rises far behind the houses: painted, cut out, and standing still
  for (const [sheet, u0, v0, u1, v1, x, z, turn, w, h] of list.flats ?? []) {
    const g = new T.PlaneGeometry(w, h)
        .translate(0, h / 2, 0)
        .rotateY(turn)
        .translate(x, 0, z),
      uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
    g.setAttribute("shade", new T.Float32BufferAttribute([1, 1, 1, 1], 1));
    behind[sheet] ??= [];
    behind[sheet].push(g);
  }
  for (const [sheet, G] of Object.entries(behind))
    scene.add(new T.Mesh(mergeGeometries(G), painted(tex[sheet], true)));
  // cards: trees and tables, cut out of one painting, always facing the player
  {
    const at = [],
      corner = [],
      uv = [],
      shade = [],
      idx = [];
    for (const [k, x, z, h, y = 0] of list.cards) {
      const [u0, v0, u1, v1, asp] = list.boxes[k],
        w = h * asp,
        n = at.length / 3;
      for (const [a, b, u, v] of [
        [-0.5, 0, u0, v0],
        [0.5, 0, u1, v0],
        [0.5, 1, u1, v1],
        [-0.5, 1, u0, v1],
      ]) {
        at.push(x, y, z);
        corner.push(a * w, b * h);
        uv.push(u, v);
        shade.push(1);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("corner", new T.Float32BufferAttribute(corner, 2));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("shade", new T.Float32BufferAttribute(shade, 1));
    g.setIndex(idx);
    const m = painted(tex.props, true);
    m.vertexShader =
      "attribute float shade;attribute vec2 corner;uniform float time;varying vec3 vP;varying vec2 vU;varying float vS;void main(){vU=uv;vS=shade;vec2 d=normalize(cameraPosition.xz-position.xz+vec2(1e-4));float x=corner.x+corner.y*(.011*sin(time*.9+position.x)+.005*sin(time*2.3+position.z));vP=position+vec3(d.y*x,corner.y,-d.x*x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}";
    // the light on a flat tree is asked at its trunk, a step towards the sun, or half of it lies in the shadow of its other half
    const sun = M.sun ? unit(M.sun.dir) : [0, 0, 0];
    m.vertexShader = m.vertexShader
      .replace("varying vec3 vP;", "varying vec3 vP,vT;")
      .replace(
        "gl_Position=",
        `vT=vec3(position.x,vP.y,position.z)+${V([sun[0] * 0.5, 0, sun[2] * 0.5])};gl_Position=`,
      );
    m.fragmentShader = m.fragmentShader
      .replace("void main(){", "varying vec3 vT;void main(){")
      .replace("vP,n),vP,n)", "vP,n),vT,n)");
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    scene.add(o);
  }
  // round house numbers
  if (list.numbers.length) {
    const N = [],
      B = [];
    for (const [i, x, y, z] of list.numbers) {
      for (const a of [0, Math.PI]) {
        const g = new T.CircleGeometry(0.72, 40),
          u = g.attributes.uv;
        for (let k = 0; k < u.count; k++) u.setX(k, (u.getX(k) + i) / 8);
        g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(u.count).fill(1), 1));
        N.push(g.rotateY(a).translate(x, y, z + (a ? -0.03 : 0.03)));
      }
      B.push(new T.BoxGeometry(1.3, 0.06, 0.06).translate(x + Math.sign(x) * 0.1, y + 0.78, z));
    }
    scene.add(
      new T.Mesh(mergeGeometries(N), painted(tex.numbers)),
      new T.Mesh(mergeGeometries(B), new T.MeshBasicMaterial({ color: 0x14141f })),
    );
  }
  // the sky and the far city, twice around. Where the picture meets its mirror image other clouds are laid over it, or it looks like an ink blot
  const dome = new T.Mesh(
    new T.SphereGeometry(400, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { map: { value: tex.sky } },
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;uniform sampler2D map;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)/3.14159265+.5,m=abs(mod(a+1.,2.)-1.);float e=asin(n.y)/3.14159*180.;float v=(e+5.)/${f(M.tall ?? 62)};vec3 c=texture2D(map,vec2(m,clamp(v,.004,.996))).rgb;float s=min(m,1.-m);c=mix(c,texture2D(map,vec2(abs(mod(a+1.37,2.)-1.),clamp(v,.004,.996))).rgb,(1.-smoothstep(.11,.21,s))*smoothstep(.17,.25,v));c=mix(c,${V(M.top)},smoothstep(.86,1.05,v));gl_FragColor=vec4(pow(c,vec3(1.12))*vec3(.96,.96,1.05),1.);}`,
    }),
  );
  const light = []; // what throws no shadow
  dome.renderOrder = -1;
  scene.add(dome);
  // the glass towers behind the houses
  if (list.towers?.length) {
    const B = [];
    for (const [x, z, w, h, twist = 0] of list.towers) {
      const g = new T.BoxGeometry(w, h, w, 1, twist ? 20 : 1, 1),
        u = g.attributes.uv,
        n = g.attributes.normal,
        at = g.attributes.position;
      // a tower may turn a little on every floor
      for (let i = 0; i < at.count; i++) {
        const t = (at.getY(i) / h + 0.5) * twist,
          [a, b] = [at.getX(i), at.getZ(i)];
        at.setXYZ(i, a * Math.cos(t) - b * Math.sin(t), at.getY(i), a * Math.sin(t) + b * Math.cos(t));
      }
      g.translate(x, h / 2, z);
      for (let i = 0; i < u.count; i++)
        n.getY(i) ? u.setXY(i, 0.01, 0.001) : u.setXY(i, (u.getX(i) * w) / 26, (u.getY(i) * h) / 92);
      g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(u.count).fill(1), 1));
      B.push(g);
    }
    scene.add(new T.Mesh(mergeGeometries(B), painted(tex.tower)));
  }
  // cables with small lamps over the street
  const bulbs = [],
    rope = [];
  for (const [a, b, sag, n] of list.cables) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      pt = (t) =>
        A.clone()
          .lerp(B, t)
          .add(new T.Vector3(0, -sag * 4 * t * (1 - t), 0));
    rope.push(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => pt(i / 12))),
        24,
        0.02,
        3,
      ),
    );
    for (let i = 1; i < n; i++) bulbs.push(pt(i / n).add(new T.Vector3(0, -0.1, 0)));
  }
  if (rope.length) scene.add(new T.Mesh(mergeGeometries(rope), new T.MeshBasicMaterial({ color: 0x15151f })));
  if (bulbs.length) {
    const m = new T.InstancedMesh(
      new T.SphereGeometry(0.075, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffe2a8 }),
      bulbs.length,
    );
    bulbs.forEach((p, i) => {
      m.setMatrixAt(i, new T.Matrix4().makeTranslation(p));
    });
    m.frustumCulled = false;
    scene.add(m);
  }
  // glow, all of it in one draw
  if (!M.day) {
    const at = [
        ...LAMPS,
        ...STALLS,
        ...GLOWS.map((p) => p.slice(0, 3)),
        ...bulbs.map((p) => p.toArray()),
      ].flat(),
      col = [
        ...LAMPS.map(() => [0.62, 0.38, 0.16, 2.3]),
        ...STALLS.map(() => [0.34, 0.19, 0.07, 2.6]),
        ...GLOWS.map((p) => [p[3] * 0.55, p[4] * 0.55, p[5] * 0.55, p[6]]),
        ...bulbs.map(() => [0.75, 0.46, 0.18, 0.42]),
      ].flat(),
      g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("col", new T.Float32BufferAttribute(col, 4));
    const m = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { h: { value: 1 } },
        vertexShader:
          "uniform float h;attribute vec4 col;varying vec3 c;void main(){c=col.rgb;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(h*projectionMatrix[1][1]*col.a/max(.1,-p.z),h*.8);p.z+=min(.3,-p.z*.05);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-r),2.8),1.);}",
      }),
    );
    m.frustumCulled = false;
    light.push(m);
    m.renderOrder = 5;
    scene.add(m);
    still.push((h) => {
      m.material.uniforms.h.value = h;
    });
  }
  // a rainbow in the spray of the falls: red outside, violet inside. It is seen from the front and fades as she comes close
  if (list.bow) {
    const { at, r, wide } = list.bow,
      m = new T.Mesh(
        new T.RingGeometry(r - wide, r, 64, 1, 0, Math.PI).translate(...at),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          vertexShader:
            "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
          fragmentShader: `varying vec3 p;void main(){vec2 d=p.xy-${V([at[0], at[1]])};float t=(length(d)-${f(r - wide)})/${f(wide)};vec3 c=clamp(vec3(abs(t*4.4-1.1)-.9+step(.62,t)*2.,1.35-abs(t*3.6-1.95),1.5-abs(t*3.6-.75)),0.,1.);c=mix(c,vec3(1.),.18);gl_FragColor=vec4(c,.42*smoothstep(5.,14.,cameraPosition.z-p.z)*smoothstep(0.,.18,t)*smoothstep(1.,.82,t)*smoothstep(.02,.30,d.y/${f(r)}));}`,
        }),
      );
    m.renderOrder = 2;
    light.push(m);
    scene.add(m);
  }
  // small lights that drift over the grass
  if (list.flies) {
    const { count, area: R, high, colour } = list.flies,
      h = (i, k) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1,
      g = new T.BufferGeometry(),
      at = Array.from({ length: count }, (_, i) => [
        R[0] + Math.abs(h(i, 1)) * (R[1] - R[0]),
        high[0] + Math.abs(h(i, 2)) ** 1.6 * (high[1] - high[0]),
        R[2] + Math.abs(h(i, 3)) * (R[3] - R[2]),
      ]).flat();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    const m = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time, h: { value: 1 } },
        vertexShader:
          "uniform float h,time;varying float k;void main(){float i=position.x*7.+position.z*3.;vec3 q=position+vec3(sin(time*.31+i)*.9,sin(time*.53+i*1.7)*.35,cos(time*.27+i*.6)*.9);k=.25+.75*smoothstep(-.2,.9,sin(time*1.3+i*5.));vec4 p=modelViewMatrix*vec4(q,1.);gl_PointSize=clamp(h*projectionMatrix[1][1]*.13/max(.1,-p.z),2.,h*.05);gl_Position=projectionMatrix*p;}",
        fragmentShader: `varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(${V(colour)},vec3(1.),smoothstep(.35,.0,r))*pow(max(0.,1.-r),1.8)*k,1.);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    light.push(m);
    scene.add(m);
    still.push((h) => {
      m.material.uniforms.h.value = h;
    });
  }
  // leaves that come down slowly, and turn as they fall
  if (list.leaves) {
    const { count, area: R, high, colours, size = 0.085 } = list.leaves,
      h = (i, k) => Math.abs((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1),
      at = [],
      corner = [],
      col = [],
      idx = [];
    for (let i = 0; i < count; i++) {
      const c = colours[i % colours.length],
        n = i * 4;
      for (const [a, b] of [
        [-1, -0.55],
        [1, -0.55],
        [1, 0.55],
        [-1, 0.55],
      ]) {
        at.push(R[0] + h(i, 1) * (R[1] - R[0]), h(i, 2) * high, R[2] + h(i, 3) * (R[3] - R[2]));
        corner.push(a, b, h(i, 4));
        col.push(...c);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("corner", new T.Float32BufferAttribute(corner, 3));
    g.setAttribute("col", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { time },
        vertexShader: `uniform float time;attribute vec3 corner,col;varying vec3 c;varying vec2 q;void main(){c=col;q=corner.xy;float s=corner.z*6.28,t=time*(.7+.4*corner.z),y=mod(position.y-t*.55,${f(high)}),a=t*1.6+s,b=.7*sin(t*1.3+s);if(y<.04){a=s;b=0.;}vec3 e=vec3(cos(a),b*.6,sin(a)),u=normalize(cross(e,vec3(sin(s+t),1.,cos(s))));vec3 p=vec3(position.x+sin(t*.9+s)*.7,max(y,.03),position.z+cos(t*.7+s*2.)*.6)+(e*corner.x+u*corner.y)*${f(size)};gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader:
          "varying vec3 c;varying vec2 q;void main(){float r=abs(q.y)/(.55*(1.-q.x*q.x)+.02);if(r>1.)discard;gl_FragColor=vec4(c*(.72+.28*step(.12,abs(q.y)))*(r>.8?.6:1.),1.);}",
      }),
    );
    m.frustumCulled = false;
    light.push(m);
    scene.add(m);
  }
  // the wet ground: paving, what is laid in it, puddles, and the street upside down in them
  const mirror = new T.WebGLRenderTarget(8, 8, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }),
    mv = { value: new T.Matrix4() },
    F = list.floor;
  const LAID = {
    table: () =>
      `vec3 c=texture2D(map,u/${f(F.tile)}).rgb;vec2 q=(u-${V([F.x, F.z])})/${f(F.w)};if(abs(q.x)<.5&&abs(q.y)<.5){c=texture2D(table,vec2(q.x+.5,.5-q.y)).rgb;c=pow(c,vec3(.80))*vec3(1.22,1.16,1.06);on=1.;}`,
    square: () =>
      `if(u.x>${f(F.canal[0])}&&u.x<${f(F.canal[1])}&&u.y>${f(F.canal[2])}&&u.y<${f(F.canal[3])})discard;
 vec3 c=texture2D(map,u/vec2(4.284,-3.36)).rgb;c*=.90+.16*vn(u*.21);vec2 e=u-${V([F.x, F.z])};float R=length(e);
 if(R>7.485&&R<11.015){float a=atan(e.x,e.y)*1.909859;c=textureGrad(table,vec2(a,(R-7.485)/3.53),dFdx(e)*.212,dFdy(e)*.283).rgb;on=.35;}
 if(u.x>${f(F.tram[0])}&&u.x<${f(F.tram[1])}&&u.y>${f(F.tram[2])}){c=texture2D(map,u.yx/vec2(4.284,3.36)).rgb*vec3(.60,.60,.68);float k=min(abs(u.x-${f(F.rails[0])}),abs(u.x-${f(F.rails[1])})),g=min(u.x-${f(F.tram[0])},${f(F.tram[1])}-u.x);if(g<.16)c=g<.02||g>.14?vec3(.10,.09,.13):vec3(.66,.60,.56);if(k<.085)c=vec3(.08,.08,.12);if(k<.048)c=vec3(.62,.64,.74);on=.2;}`,
    // one picture holds the three floors. Six-sided stones: every stone of the ground is one of the painted stones, so no two places repeat and there is no seam.
    // Square slabs on the raised side. And between them a court of painted shapes, whose edges stay sharp from any distance
    shapes: () => {
      const [w, h] = F.size,
        at = (x, y) => `vec2(${f(0.5 + x / w)},${f(0.5 + y / h)})`,
        side = (P) => {
          const turn = Math.sign(
            P.reduce((s, [x, y], i) => s + x * P[(i + 1) % P.length][1] - y * P[(i + 1) % P.length][0], 0),
          );
          return P.map(([x, y], i) => {
            const [a, b] = P[(i + 1) % P.length],
              l = Math.hypot(a - x, b - y) * turn;
            return `dot(u-${V([x, y])},${V([(b - y) / l, (x - a) / l])})`;
          }).reduce((a, b) => `max(${a},${b})`);
        };
      return `vec3 c;vec2 dx=dFdx(u),dy=dFdy(u),S=1./${V([w, h])};float fw=length(dx)+length(dy);dx.y=-dx.y;dy.y=-dy.y;vec2 p=vec2(u.x,-u.y);
 if(vP.y>.06){vec2 e=p/.9,i=floor(e),k=floor(vec2(hash(i),hash(i+7.))*${V(F.slabs.count)});c=textureGrad(map,${at(...F.slabs.at)}+(k*.9+fract(e)*.9)*S,dx*S,dy*S).rgb;c*=.94+.12*hash(i+3.);vec2 o=min(fract(e),1.-fract(e))*.9;c=mix(vec3(.30,.24,.22),c,.62+.38*smoothstep(0.,.016+fw,min(o.x,o.y)));if(u.y>${f(F.edge - 0.24)})c=textureGrad(map,${at(...F.paint.at)}+(vec2(fract(u.x*.25)*2.,.4+u.y*.0))*S,dx*S*.5,dy*S*.5).rgb*vec3(.93,.90,.86)*mix(.35,1.,smoothstep(0.,.014+fw,min(u.y+${f(0.24 - F.edge)},min(fract(u.x/1.2),1.-fract(u.x/1.2))*1.2)));}
 else{const vec2 r=${V([F.hex * Math.sqrt(3), F.hex * 3])};vec2 a=mod(p,r)-r*.5,b=mod(p-r*.5,r)-r*.5,g=dot(a,a)<dot(b,b)?a:b,id=floor((p-g)/r*2.+.5);float q=floor(hash(id*1.7+5.)*${f(F.stones.length)});vec2 m=${F.stones.map((o, i) => (i < F.stones.length - 1 ? `q<${f(i + 0.5)}?${at(...o)}:` : at(...o))).join("")};
 c=textureGrad(map,m+g*S,dx*S,dy*S).rgb;c*=.95+.10*hash(id+3.);g=abs(g);c=mix(vec3(.25,.20,.18),c,smoothstep(.002,.012+fw,${f(F.hex * 0.866)}-max(g.x,g.x*.5+g.y*.866)));float d=1e3,l=.8;vec3 k=vec3(1.);
 if(u.y>${f(F.court[0])}&&u.y<${f(F.court[1])}){float t;${F.fields.map(([P, col]) => `t=${side(P)};if(t<d){d=t;k=${V(col)};}`).join("")}}
 if(d<0.){vec2 e=abs(fract(p/8.)*2.-1.);vec3 w=textureGrad(map,${at(...F.paint.at)}+e*vec2(3.9,3.)*S,dx*S*.9,dy*S*.75).rgb;l=dot(w,vec3(.3,.59,.11));float worn=smoothstep(.62,.80,vn(u*.9)*.55+vn(u*3.7)*.30+vn(u*13.)*.15);c=mix(k*(.42+.72*l),c,worn*.45);c=mix(c,vec3(.95,.93,.86)*(.5+.55*l),smoothstep(-.075,-.055,d)*(1.-worn*.7));on=1.;
}
 ${F.rings.map(([x, z, r, col]) => `t2=length(u-${V([x, z])});${col ? `if(t2<${f(r)})c=${V(col)}*(.45+.7*l);` : ""}c=mix(c,vec3(.97,.95,.90)*(.5+.55*l),smoothstep(.062,.045,abs(t2-${f(r)})));`).join("")}
 ${F.marks.map(([x, z, r]) => `{vec2 o=u-${V([x, z])};float t3=max(max(dot(o,vec2(.8660,-.5)),dot(o,vec2(-.8660,-.5))),o.y)-${f(r / 2)};c=mix(c,vec3(.97,.95,.90)*(.5+.55*l),smoothstep(.05,.036,abs(t3)));}`).join("")}}`;
    },
    // warm stones on both banks of a canal. Here and there a stone is cut into equal parts, with one part in colour: halves, thirds, quarters two ways, and eighths
    cut: () => {
      const [w, h] = F.size,
        at = (x, y) => `vec2(${f(0.5 + x / w)},${f(0.5 + y / h)})`,
        [a, b] = F.seed;
      return `if(u.x>${f(F.canal[0])}&&u.x<${f(F.canal[1])}&&u.y>${f(F.canal[2])}&&u.y<${f(F.canal[3])})discard;
 vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y),i=floor(p/1.2),e=fract(p/1.2);float fw=length(dx)+length(dy);
 float t=floor(hash(i+31.)*4.);vec2 r=t<.5?e:t<1.5?vec2(e.y,1.-e.x):t<2.5?1.-e:vec2(1.-e.y,e.x);vec2 k=floor(vec2(hash(i+3.),hash(i+17.))*${V(F.warm.count)});
 vec3 c=textureGrad(map,${at(...F.warm.at)}+(k+.06+r*.88)*1.2*S,dx*S,dy*S).rgb;c*=.93+.13*hash(i+9.);vec2 o=min(e,1.-e)*1.2;float j=min(o.x,o.y);
 vec2 I=floor(p/2.4);if(hash(I+${V([a, b])})<=${f(F.share)}&&abs((I.x+.5)*2.4)>5.8){vec2 g=fract(p/2.4);float K=floor(hash(I+${V([a + 7, b + 3])})*5.),n=floor(hash(I+${V([a + 19, b + 11])})*5.),d=min(min(g.x,1.-g.x),min(g.y,1.-g.y)),A=abs(g.x-g.y)*.7071,B=abs(g.x+g.y-1.)*.7071,H=abs(g.x-.5),G=abs(g.y-.5);bool one;
  if(K<.5){d=min(d,A);one=g.y<g.x;}else if(K<1.5){d=min(d,min(abs(g.x-1./3.),abs(g.x-2./3.)));one=g.x<1./3.;}else if(K<2.5){d=min(d,min(H,G));one=g.x<.5&&g.y<.5;}else if(K<3.5){d=min(d,min(A,B));one=g.y<g.x&&g.y<1.-g.x;}else{d=min(d,min(min(A,B),min(H,G)));one=g.x<.5&&g.y<g.x;}
  c=textureGrad(map,${at(...F.pale)}+(.08+g*.84)*2.4*S,dx*S,dy*S).rgb*(.95+.10*hash(I+5.));if(one){vec3 k2=${F.colours.map((v, i) => (i < F.colours.length - 1 ? `n<${f(i + 0.5)}?${V(v)}:` : V(v))).join("")};c=k2*(.36+.74*dot(c,vec3(.3,.59,.11)));}j=d*2.4;}
 c=mix(vec3(.27,.17,.15),c,.28+.72*smoothstep(.004,.018+fw,j));c*=1.+.07*smoothstep(.05,.03,abs(j-.045))*step(fw,.05);`;
    },
    // grass, and in it a path like the vein of a leaf: one stem and pairs of branches. Along its edge runs a thin line of light
    vein: () => {
      const [w, h] = F.size,
        [cx, cz, cr] = F.court;
      return `soak=0.;vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy),d=length(u-${V([cx, cz])})-${f(cr)};
 ${F.veins.map(([a, b, c, e, r]) => `{vec2 a=${V([a, b])},s=${V([c - a, e - b])},q=u-a;float t=clamp(dot(q,s)/dot(s,s),0.,1.);{float D=length(q-s*t-vec2(0.,${f(c === a ? 0 : 1.3)}*sin(t*3.1416)*.6))-${f(r)}*(1.-.35*t*${f(c === a ? 0 : 1)}),k=clamp(.5+.5*(d-D)/1.6,0.,1.);d=mix(d,D,k)-1.6*k*(1.-k);}}`).join("")}
 d+=(vn(u*1.7)-.5)*.22;vec2 e=abs(fract(p/12.8)*2.-1.),g=abs(fract(p/12.8+.5)*2.-1.);
 vec3 c;if(d>.0){vec2 k=abs(fract(p/vec2(6.4,7.))*2.-1.);c=textureGrad(map,vec2(.5-(k.x*6.4+.4)/${f(w)},.5+(k.y-.5)*7./${f(h)}),dx*S*2.,dy*S*2.).rgb;c*=.72+.50*vn(u*.33)*vn(u*1.1+9.)*2.;c=mix(c*.55,c,smoothstep(.0,.35,d));}
 else{vec2 k=abs(fract(p/vec2(6.0,6.6))*2.-1.);c=textureGrad(map,vec2(.5+(k.x*6.0+.6)/${f(w)},.5+(k.y-.5)*6.6/${f(h)}),dx*S*2.,dy*S*2.).rgb*1.02;soak=.55*wet;}
 beam=vec3(.22,.95,.70)*(smoothstep(.055+fw,.02,abs(d-.02))*.55+smoothstep(.9,.0,abs(d))*.07);
 ${F.pools.map(([x, z, r]) => `{float q=length(u-${V([x, z])})-${f(r)}+(vn(u*1.3)-.5)*.3;if(q<.55){c=mix(textureGrad(map,vec2(.5+(1.+fract(p.x/5.)*5.)/${f(w)},.5+(fract(p.y/5.)-.5)*5./${f(h)}),dx*S,dy*S).rgb,c,smoothstep(.45,.55,q));beam*=smoothstep(.3,.6,q);}}`).join("")}`;
    },
    // five grounds that melt into each other on the way north, a path of slabs with the line of longitude in brass, and the lines that have a name
    climes: () => {
      const [w, h] = F.size;
      return `vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy),G=(${f(F.zero)}-u.y)/42.*90.,N=clamp((${f(F.zero + 4)}-u.y)/10.05+(vn(u*.5)-.5)*.42+(vn(u*2.3)-.5)*.16,0.,4.99),a=floor(N),t=smoothstep(.90,1.,N-a);
 vec2 wp=p+vec2(vn(u*.55),vn(u*.55+9.))*.5,k=abs(fract(wp/vec2(4.6,14.4))*2.-1.)*vec2(2.3,7.2)+vec2(.1,.15),k3=abs(fract((wp.yx*.9+vec2(1.3,4.1))/vec2(4.6,14.4))*2.-1.)*vec2(2.3,7.2)+vec2(.1,.15);k=mix(k,k3,step(.5,vn(u*.42+20.)+(vn(u*5.)-.5)*.35));
 vec3 c=textureGrad(map,vec2((a*2.5+k.x)*S.x,k.y*S.y),dx*S,dy*S).rgb,c2=textureGrad(map,vec2((min(a+1.,4.)*2.5+k.x)*S.x,k.y*S.y),dx*S,dy*S).rgb;c=mix(c,c2,t);c*=.92+.16*vn(u*.31);
 float d=abs(u.x)-${f(F.path)}-(vn(u*1.9)-.5)*.16;if(d<0.){vec2 m=vec2(mod(p.x+1.25,2.5),abs(fract(p.y/14.4)*2.-1.)*7.2+.15);vec3 s=textureGrad(map,vec2((12.5+clamp(m.x,.04,2.46))*S.x,m.y*S.y),dx*S,dy*S).rgb;c=mix(s,mix(s,c,.55),smoothstep(3.,4.4,N)*smoothstep(.35,.62,vn(u*.8+3.)));}else c*=.78+.22*smoothstep(.0,.22,d);
 vec3 B=vec3(.83,.62,.28);c=mix(c,B,smoothstep(.055+fw,.05,abs(u.x))*step(-1.,G)*step(G,91.));
 ${F.lines.map(([z, dash]) => `{float e=abs(u.y-(${f(z)}));${dash ? "if(fract(u.x/1.2)<.62)" : ""}c=mix(c,B,smoothstep(.055+fw,.05,e));}`).join("")}`;
    },
    // the small stones of an old street, and a painted panel laid in them
    lanes: () => {
      const [w, h] = F.size;
      return `vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y)+vec2(vn(u*.35),vn(u*.35+9.))*.5,k=abs(fract(p/${V([w * 1.9, h * 1.9])})*2.-1.);
 vec3 c=textureGrad(map,.5+(k-.5)*.95,dx*S,dy*S).rgb;c*=.84+.30*vn(u*.27);
 ${F.panels.map(([x, z, pw, ph, tw, th]) => `{vec2 e=u-${V([x, z])};if(abs(e.x)<${f(pw / 2)}&&abs(e.y)<${f(ph / 2)}){c=textureGrad(table,.5+vec2(e.x,-e.y)/${V([tw, th])},dx/${V([tw, th])},dy/${V([tw, th])}).rgb;on=1.;}}`).join("")}`;
    },
    // the wet stones of a harbour, laid like bricks, and one track in them that parts into three
    dock: () => {
      const [w, h] = F.size;
      return `if(${F.canals.map(([a, b]) => `(u.x>${f(a)}&&u.x<${f(b)})`).join("||")}){if(u.y>${f(F.ends[0])}&&u.y<${f(F.ends[1])})discard;}
 vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy),row=floor(p.y/.65),X=p.x/1.3+.5*mod(row,2.);vec2 id=vec2(floor(X),row),e=vec2(fract(X),fract(p.y/.65));
 float R=floor(hash(id+3.)*${f(F.stones.rows)}),C=floor(hash(id+17.)*${f(F.stones.count)});if(hash(id+29.)>.5)e=1.-e;vec2 at=vec2(${f(F.stones.at[0])}+(C+.5*mod(R+${f(F.stones.odd)},2.)+.03+e.x*.94)*1.3,${f(F.stones.at[1])}+(R+.05+e.y*.90)*.65);
 vec3 c=textureGrad(map,.5+at*S,dx*S,dy*S).rgb;c*=.86+.26*hash(id+9.);vec2 o=min(e,1.-e)*vec2(1.3,.65);float j=min(o.x,o.y);c=mix(vec3(.13,.14,.18),c,.35+.65*smoothstep(.004,.018+fw,j));
 if(u.y>${f(F.stop)}){float t=clamp((${f(F.split[0])}-u.y)/${f(F.split[0] - F.split[1])},0.,1.);t=t*t*(3.-2.*t);float r=min(min(abs(abs(u.x-(${f(F.tracks[0])})*t)-.5),abs(abs(u.x-(${f(F.tracks[1])})*t)-.5)),abs(abs(u.x-(${f(F.tracks[2])})*t)-.5));if(r<.085)c=vec3(.08,.08,.11);if(r<.045)c=vec3(.60,.63,.70);}`;
    },
  };
  const ground = new T.Mesh(
    F.kind === "shapes"
      ? mergeGeometries([
          new T.PlaneGeometry(400, 200).rotateX(-Math.PI / 2).translate(0, 0, 100 + F.edge),
          new T.PlaneGeometry(400, 200).rotateX(-Math.PI / 2).translate(0, F.rise, F.edge - 100),
          new T.PlaneGeometry(400, F.rise).translate(0, F.rise / 2, F.edge),
        ])
      : new T.PlaneGeometry(F.kind === "square" ? 320 : 160, F.kind === "square" ? 320 : 160).rotateX(
          -Math.PI / 2,
        ),
    new T.ShaderMaterial({
      uniforms: {
        L,
        ...sky,
        ...(F.dry ? { litMap } : {}),
        low: { value: 0 },
        map: {
          value:
            tex.paving ??
            tex.bricks ??
            tex.ground ??
            tex.stones ??
            tex.setts ??
            tex.turf ??
            tex.lanes ??
            tex.climes,
        },
        table: { value: tex.floor ?? tex.ring ?? tex.ladder ?? tex.ground },
        mir: { value: mirror.texture },
        mv,
        wet: { value: phone ? 0.85 : 1 },
      },
      vertexShader:
        "varying vec3 vP;varying vec2 vU;varying float vS;void main(){vS=1.;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vU=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: `${HEAD}uniform sampler2D table,mir;uniform mat4 mv;uniform float wet;${F.dry ? "uniform sampler2D litMap;" : ""}
 void main(){float on=0.,t2,soak=wet;vec3 beam=vec3(0.);vec2 u=vP.xz;${LAID[F.kind]()}
 ${
   F.dry
     ? `vec3 up=normalize(cross(dFdx(vP),dFdy(vP)));c=grade(c,1.);vec2 q=(u-${V([M.sun.middle[0], M.sun.middle[2]])})/${f(2 * M.sun.wide)}+.5;float lit=q.x<0.||q.x>1.||q.y<0.||q.y>1.?1.:texture2D(litMap,q).r;c=up.y>.5?mix(c*${V(M.sun.shade)},c*${V(M.sun.colour)},lit):sunny(c,vP,up);gl_FragColor=vec4(mist(c,vP),1.);${END}}`
     : ` c=grade(c,1.)*mix(.80,1.,on);c=lamps(c,vP,vec3(0.,1.,0.));
 float n=vn(u*.42+4.)*.6+vn(u*1.3)*.28+vn(u*4.5)*.12,pud=smoothstep(.56,.60,n)*soak,edge=smoothstep(.535,.56,n)*(1.-pud)*soak;
 vec4 m=mv*vec4(vP,1.);vec2 s=m.xy/m.w;s+=(vec2(vn(u*7.),vn(u*7.+31.))-.5)*mix(.020,.003,pud);vec3 r=vec3(0.);for(int k=0;k<5;k++)r+=texture2D(mir,s+vec2(0.,(float(k)-2.)*mix(.020,.0015,pud))).rgb;r/=5.;
 float f=pow(1.-max(0.,normalize(cameraPosition-vP).y),2.2);c*=1.-.40*pud-.16*edge;c=mix(c,r*vec3(.92,.94,1.05),clamp((.10+.62*f)*mix(.46,1.,pud)*soak+.16*pud,0.,.88)*(1.-.45*on))+beam;gl_FragColor=vec4(mist(c,vP),1.);}`
 }`,
    }),
  );
  // water that moves: the pool and the canal lie still and ripple, and the curtain falls from the ring
  const wet = [];
  if (list.water) {
    const {
        pool,
        fall,
        slices = [],
        jets = [],
        canals = [list.water.canal],
        falls = fall ? [[...fall, pool[1]]] : [],
      } = list.water,
      flat = [
        ...(pool
          ? [new T.CircleGeometry(pool[3], 64).rotateX(-Math.PI / 2).translate(pool[0], pool[1], pool[2])]
          : []),
        ...slices.map(([x, y, z, r, from, much]) =>
          new T.CircleGeometry(r, Math.round(much * 12), from, much).rotateX(-Math.PI / 2).translate(x, y, z),
        ),
        ...canals.map((canal) =>
          new T.PlaneGeometry(canal[1] - canal[0], canal[3] - canal[2])
            .rotateX(-Math.PI / 2)
            .translate((canal[0] + canal[1]) / 2, canal[4], (canal[2] + canal[3]) / 2),
        ),
      ];
    const lie = new T.Mesh(
      mergeGeometries(flat),
      new T.ShaderMaterial({
        uniforms: { L, ...sky, low, time, map: { value: null }, mir: { value: mirror.texture }, mv },
        vertexShader: VERT.replace("attribute float shade;", "").replace("vS=shade", "vS=1."),
        fragmentShader: `${HEAD}uniform sampler2D mir;uniform mat4 mv;uniform float time;
 void main(){if(vP.y<low)discard;vec2 u=vP.xz;float t=time,a=vn(u*(vP.y>0.?vec2(1.1):vec2(1.9,.8))+vec2(t*.22,t*.13)),b=vn(u*(vP.y>0.?vec2(2.3):vec2(4.4,1.7))-vec2(t*.31,-t*.17)),w=a*.62+b*.38;bool up=vP.y>0.;
 vec3 c=mix(vec3(.07,.24,.31),vec3(.09,.33,.39),smoothstep(.35,.75,w));if(up)c=mix(vec3(.08,.34,.39),vec3(.20,.58,.60),smoothstep(.35,.7,w));
 vec4 m=mv*vec4(vP.x,0.,vP.z,1.);vec2 s=m.xy/m.w+(vec2(a,b)-.5)*(up?.05:${f(F.still ? 0.009 : F.dry ? 0.012 : 0.022)});vec3 r=texture2D(mir,s).rgb;float f=pow(1.-max(0.,normalize(cameraPosition-vP).y),2.);c=mix(c,r,clamp(.16+.60*f,0.,.74));
 float line=smoothstep(.030,.0,abs(w-.56))+smoothstep(.02,.0,abs(w-.70));c+=vec3(.26,.32,.36)*line*(up?.75:${F.still ? ".12" : ".26"});
 ${!fall ? "" : `if(up){vec2 e=vec2(max(0.,abs(vP.x-${f(fall[0])})-${f(fall[3])}),vP.z-(${f(fall[2] - 0.05)}));float d=length(e),k=vn(u*6.+vec2(0.,t*2.2))*.5+vn(u*13.-t*1.6)*.5;c=mix(c,vec3(.90,.95,1.),smoothstep(1.05,.05,d-k*.55)*step(.36,k+.32-d*.4));float q=length(u-${V([pool[0], pool[2]])});c=mix(c,vec3(.80,.88,.94),smoothstep(.10,.0,abs(q-${f(pool[3] - 0.12)}-(k-.5)*.10))*.5);}`}
 ${fall ? "" : falls.map(([x, , z, half, y]) => `if(vP.y<${f(y + 0.2)}){vec2 e=vec2(max(0.,abs(vP.x-(${f(x)}))-${f(half)}),max(0.,vP.z-(${f(z)})));float d=length(e*vec2(1.,.5)),k=vn(u*3.+vec2(0.,-t*2.4))*.5+vn(u*8.-t*1.8)*.5;c=mix(c,vec3(.92,.97,1.),smoothstep(1.7,.1,d-k*.9)*step(.30,k+.42-d*.24));}`).join("")}
 gl_FragColor=vec4(mist(lamps(c,vP,vec3(0.,1.,0.)),vP),1.);}`,
      }),
    );
    // the curtain, and a ring of small jets. mode: 0 curtain, 1 jet
    const at = [],
      uv = [],
      mode = [],
      idx = [];
    const strip = (nx, ny, P, md) => {
      const o = at.length / 3;
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          at.push(...P(i / nx, j / ny));
          uv.push(i / nx, j / ny);
          mode.push(md);
        }
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const q = o + j * (nx + 1) + i;
          idx.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1);
        }
    };
    for (const [i, fall] of falls.entries())
      strip(
        24,
        6,
        (u, v) => [
          fall[0] + (2 * u - 1) * fall[3] * (1 + 0.05 * v),
          pool
            ? fall[1] - 0.32 * (2 * u - 1) ** 2 - v * (fall[1] - pool[1] - 0.32 * (1 - (2 * u - 1) ** 2))
            : fall[1] - v ** 1.15 * (fall[1] - fall[4]),
          fall[2] + 0.1 * v + (pool ? 0 : 0.55 * Math.sqrt(v)) + 0.05 * Math.sin(u * 40),
        ],
        pool ? 0 : 0.1 + 0.1 * i,
      );
    const spouts = pool
      ? Array.from({ length: 18 }, (_, i) => [(i / 18) * Math.PI * 2 + 0.1]).map(([a]) => [
          pool[0] + Math.cos(a) * 4,
          pool[1],
          pool[2] + Math.sin(a) * 4,
          0.62,
          a,
        ])
      : jets;
    for (const [i, [x, y, z, h, a]] of spouts.entries()) {
      for (const k of [0, Math.PI / 2])
        strip(
          1,
          1,
          (u, v) => [
            x + (u - 0.5) * 0.62 * Math.cos(a + k),
            y + (1 - v) * h,
            z + (u - 0.5) * 0.62 * Math.sin(a + k),
          ],
          1 + i,
        );
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("shade", new T.Float32BufferAttribute(mode, 1));
    g.setIndex(idx);
    const pour = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { L, ...sky, low, time, map: { value: null } },
        vertexShader: VERT,
        fragmentShader: `${HEAD}uniform float time;
 void main(){if(vP.y<low)discard;vec2 u=vU;float t=time+vS*37.;if(vS<.5){float s=pow(u.y,.72);float a=vn(vec2(u.x*26.,s*3.2-t*1.9)),b=vn(vec2(u.x*70.+7.,s*7.-t*3.1)),e=min(u.x,1.-u.x);
 float thread=smoothstep(.42,.80,a*.58+b*.42),k=.74+.26*thread+.30*smoothstep(.06,.0,u.y)+.40*smoothstep(.80,1.,u.y+a*.14);k*=smoothstep(.0,.035+.05*b,e-.012+.03*a);
 vec3 c=mix(vec3(.50,.70,.80),vec3(.94,.98,1.),clamp(thread*.95+.12+smoothstep(.05,.0,u.y)+smoothstep(.84,1.,u.y),0.,1.));c=mix(c,vec3(1.,.80,.72),.10*a);float ink=smoothstep(.030,.012,e)*.55;c=mix(c,vec3(.16,.26,.40),ink);gl_FragColor=vec4(mist(c,vP),clamp(k,0.,.94));}
 else{float h=1.-u.y,p=.62+.22*sin(t*2.6+vS*1.7),x=abs(u.x-.5)*2.,w=.10+.42*smoothstep(.45,1.,h/p)*(1.-smoothstep(.95,1.02,h/p)),n=vn(vec2(u.x*14.,h*9.-t*4.+vS*5.));float a=step(h,p)*smoothstep(w+.10,w-.04,x+n*.22);if(a<.05)discard;gl_FragColor=vec4(mist(mix(vec3(.62,.80,.90),vec3(.97,.99,1.),n),vP),a*.92);}}`,
      }),
    );
    pour.renderOrder = 3;
    wet.push(lie, pour);
    scene.add(lie, pour);
  }
  scene.add(ground);
  const mc = new T.PerspectiveCamera(),
    B = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  // the shadows of a day, once
  const shadows = (gl, hidden) => {
    const { dir, middle, wide } = M.sun,
      o = new T.OrthographicCamera(-wide, wide, wide, -wide, 1, 400),
      D = new T.Vector3(...unit(dir));
    o.position.set(...middle).addScaledVector(D, 180);
    o.lookAt(...middle);
    o.updateMatrixWorld(true);
    o.updateProjectionMatrix();
    const t = new T.WebGLRenderTarget(M.cast, M.cast, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    const off = [...hidden, dome, ...light].filter((q) => q.visible);
    for (const q of off) q.visible = false;
    asDepth.value = 1;
    gl.setClearColor(0xffffff, 1);
    gl.setRenderTarget(t);
    gl.clear();
    gl.render(scene, o);
    gl.setRenderTarget(null);
    gl.setClearColor(0, 1);
    asDepth.value = 0;
    for (const q of off) q.visible = true;
    castM.value.copy(B).multiply(o.projectionMatrix).multiply(o.matrixWorldInverse);
    cast.value = t.texture;
    // the ground fills most of the screen, so its light is a picture of its own, made here with soft edges: one look at it is enough later
    const g = new T.WebGLRenderTarget(2048, 2048, {
        minFilter: T.LinearMipmapLinearFilter,
        magFilter: T.LinearFilter,
        generateMipmaps: true,
      }),
      quad = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: { shadeMap: cast, castM },
          depthTest: false,
          vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: `precision highp float;varying vec2 q;${day(M.sun, M.cast).replace("uniform float asDepth;", "")}
 void main(){vec2 u=(q-.5)*${f(2 * wide)}+${V([middle[0], middle[2]])};vec4 w=castM*vec4(u.x,(u.y<${f(F.edge)}?${f(F.rise)}:0.)+.03,u.y,1.);float s=0.;for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++)s+=seen(w.xy+vec2(i,j)*${f(1.1 / M.cast)},w.z-.0009);gl_FragColor=vec4(vec3(smoothstep(.12,.88,s/49.)),1.);}`,
        }),
      ),
      room = new T.Scene().add(quad);
    quad.frustumCulled = false;
    gl.setRenderTarget(g);
    gl.render(room, o);
    gl.setRenderTarget(null);
    litMap.value = g.texture;
  };
  /** one picture: the mirror first, then the street */
  const draw = (gl, cam, w, h, hidden = []) => {
    for (const f of still) f(h);
    if (M.sun?.cast && !cast.value) shadows(gl, hidden);
    if (F.dry && !list.water) {
      cam.updateMatrixWorld(true);
      gl.render(scene, cam);
      return { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
    }
    const k = phone ? 0.5 : 0.75;
    mirror.setSize(Math.round(w * k), Math.round(h * k));
    cam.updateMatrixWorld(true);
    mc.projectionMatrix.copy(cam.projectionMatrix);
    mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const S = new T.Matrix4().makeScale(1, -1, 1),
      Y = new T.Matrix4().makeScale(1, -1, 1);
    mc.matrixAutoUpdate = false;
    mc.matrix.multiplyMatrices(S, cam.matrixWorld).multiply(Y);
    mc.matrixWorld.copy(mc.matrix);
    mc.matrixWorldInverse.copy(mc.matrixWorld).invert();
    mc.matrixWorldAutoUpdate = false;
    // the second turn upside down keeps the triangles facing the right way; the picture is turned back below
    mv.value.copy(B).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    ground.visible = false;
    hidden = hidden.filter((o) => o.visible);
    hidden.forEach((o) => {
      o.visible = false;
    });
    // under the ground there is a canal, but a puddle does not show it
    low.value = 0;
    if (wet[0]) wet[0].visible = false;
    gl.setRenderTarget(mirror);
    gl.clear();
    gl.render(scene, mc);
    low.value = -1e3;
    if (wet[0]) wet[0].visible = true;
    gl.setRenderTarget(null);
    ground.visible = true;
    hidden.forEach((o) => {
      o.visible = true;
    });
    const info = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
    gl.render(scene, cam);
    return { calls: info.calls + gl.info.render.calls, triangles: info.triangles + gl.info.render.triangles };
  };
  return { scene, draw, time };
}
