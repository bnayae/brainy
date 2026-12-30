import { unzlibSync } from "fflate";
import * as T from "three";
import { FS as HS, N } from "./shaders.js";
export const bytes = async (u) => {
  const n = u.split("/").pop(),
    D = globalThis.DATA?.[n];
  if (!D) return new Uint8Array(await (await fetch(u)).arrayBuffer());
  if (D instanceof Uint8Array) {
    delete globalThis.DATA[n];
    return D;
  }
  const s = atob(D),
    b = new Uint8Array(s.length);
  for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
  delete globalThis.DATA[n];
  return b;
};
export const open_ = async (u) => {
  const b = await bytes(u);
  const r = b[0] === 0x78 ? unzlibSync(b) : b;
  return r.buffer.byteLength === r.length ? r.buffer : r.slice().buffer;
};
const SK = `#include <common>\n#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>\n`;
export const UN = {
  sun: { value: new T.Vector3(0.35, 0.55, 0.75).normalize() },
  line: { value: 1 },
  tint: { value: new T.Color(1, 1, 1) },
  time: { value: 0 },
  game: { value: 0 },
  ns: { value: 0 },
  key: { value: new T.Color(1, 1, 1) },
  shade: { value: new T.Color(1, 1, 1) },
  E: { value: new T.Vector3(0, -9, 0) },
  EC: { value: new T.Color(0, 0, 0) },
  rim: { value: new T.Color(0, 0, 0) },
  rimDir: { value: new T.Vector3(-0.6, 0.3, -0.7).normalize() },
  look: { value: new T.Vector2() },
};
const V = (
  out,
) => `${SK}attribute vec4 col,a,t4;attribute float t5;${out > 1 ? "attribute float nz;uniform float nf;" : ""}varying vec4 vC,vA,vT;varying float vK;varying vec3 vO,vN,vW;uniform float ow,line;uniform vec4 pu;
void main(){vC=col;vA=a;vT=t4;vK=t5;vO=position;vec3 objectNormal=normal;vec3 transformed=position;
#include <morphtarget_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*objectNormal);vec4 p=projectionMatrix*viewMatrix*w;
${out ? `vec3 n=normalize(mat3(viewMatrix)*vN);p.xy+=normalize(n.xy+1e-6)*ow*line*${out > 1 ? "(1.-nz*nf)" : "1."}*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);p.z+=${out > 1 ? "(.0007+.004*nz*nf)" : ".0007"}/p.w;` : ""}gl_Position=p;}`;
const _H = HS.head,
  pic = `uniform sampler2D tx;varying vec4 vT;varying float vK;`;
const LIT = `uniform vec3 sun,key,shade,E,EC,rim,rimDir;uniform float game;vec3 lit(vec3 c,vec3 n,vec3 p){float d=dot(n,sun),w=fwidth(d)+.02;c*=mix(shade,key,smoothstep(-.12-w,-.12+w,d));vec3 e=E-p;float r=dot(e,e);c+=c*EC*.5*(.35+.65*max(0.,dot(n,e*inversesqrt(r))))/(.06+r*2.4);vec3 v=normalize(cameraPosition-p);float f=1.-max(0.,dot(n,v));if(gl_FrontFacing)c+=rim*smoothstep(.62,.70,f)*smoothstep(.0,.35,dot(n,rimDir))*(c+.05);return c;}
`;
const wrap = (src, flat) => {
  const i = src.lastIndexOf("gl_FragColor=");
  const a = src.slice(0, i),
    b = src.slice(i);
  const m = a.lastIndexOf("void main()");
  return (
    a.slice(0, m).replace(/uniform vec3 sun;/, "") +
    LIT +
    a.slice(m) +
    b.replace(
      /}\s*$/,
      `if(game>0.){gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));gl_FragColor.rgb=${flat === 2 ? "gl_FragColor.rgb*1.25" : flat ? "gl_FragColor.rgb*mix(shade,key,.7)" : "lit(gl_FragColor.rgb,normalize(vN)*(gl_FrontFacing?1.:-1.),vW)"};if(game<1.5)gl_FragColor.rgb=pow(gl_FragColor.rgb,vec3(1./2.2));}}`,
    )
  );
};
const body = {
  cloth:
    N +
    pic +
    `varying vec4 vC,vA;uniform float ns;varying vec3 vN,vW;uniform vec3 sun;void main(){vec3 c=mix(texture2D(tx,vT.zw).rgb,texture2D(tx,vT.xy).rgb,vK)*vC.rgb*mix(vec3(1.),vA.rgb,min(ns,1.));if(!gl_FrontFacing)c*=.42;gl_FragColor=vec4(c,1.);}`,
  plain: `varying vec4 vC;varying vec3 vN,vW;void main(){gl_FragColor=vec4(vC.rgb,1.);}`,
  toon: `varying vec4 vC;varying vec3 vN,vW;uniform vec3 sun;void main(){vec3 n=normalize(vN);float d=dot(n,sun),w=fwidth(d);float l=smoothstep(.12-w,.18+w,d);vec3 c=mix(vC.rgb*vec3(.68,.58,.60),vC.rgb,l);gl_FragColor=vec4(c,1.);}`,
  glow:
    N +
    `uniform float time;varying vec4 vC,vA;varying vec3 vN,vW;void main(){float x=abs(vA.x*2.-1.);float p=.72+.28*sin(time*2.4-vW.y*9.);float k=smoothstep(1.,.25,x),q=smoothstep(.62,.12,x);gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.97,.84),q*p),vC.a*k*(.55+.45*p));}`,
  metal: `varying vec4 vC,vA;varying vec3 vN,vW;uniform vec3 sun;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),v=normalize(cameraPosition-vW),r=reflect(-v,n);float d=dot(n,sun),w=fwidth(d)+.01;vec3 c=vC.rgb*mix(.50,1.,smoothstep(.05-w,.12+w,d));float b=r.y*.9+r.x*.35,z=fwidth(b)+.01;c=mix(c,vC.rgb*.42,smoothstep(-.12-z,-.12+z,b)*(1.-smoothstep(.02-z,.02+z,b))*.8);c=mix(c,vec3(.93,.95,1.),smoothstep(.62-z,.66+z,b)*(1.-smoothstep(.80-z,.84+z,b))*.75);gl_FragColor=vec4(c,1.);}`,
  glass: `varying vec4 vC,vA;varying vec3 vN,vW;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float f=1.-abs(dot(n,v));vec3 r=reflect(-v,n);float b=r.y*.8+r.x*.5,z=fwidth(b)+.01,s=smoothstep(.55-z,.6+z,b)*(1.-smoothstep(.72-z,.78+z,b));gl_FragColor=vec4(mix(vC.rgb,vec3(1.),s*.8+smoothstep(.6,1.,f)*.5),min(1.,vC.a*(.6+.9*smoothstep(.35,1.,f))+s*.38));}`,
  line: `uniform vec3 oc;void main(){gl_FragColor=vec4(oc,1.);}`,
};
const tex = async (u) => {
  const src = globalThis.DATA?.[u.split("/").pop()] ? URL.createObjectURL(new Blob([await bytes(u)])) : u;
  return new Promise((r) =>
    new T.TextureLoader().load(src, (t) => {
      t.flipY = false;
      t.anisotropy = 8;
      t.colorSpace = T.NoColorSpace;
      r(t);
    }),
  );
};
export async function loadFigure(base = "", ext = "png") {
  const [ab, th, ts, tb] = await Promise.all([
    open_(`${base}fig.bin`),
    tex(`${base}paint-hair.${ext}`),
    tex(`${base}paint-skin.${ext}`),
    tex(`${base}paint-body.${ext}`),
  ]);
  const n = new DataView(ab).getUint32(0, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))),
    o = 4 + n;
  const root = new T.Group(),
    bones = [],
    by = {};
  for (const b of h.bones) {
    const q = new T.Bone();
    q.name = b.n;
    const at = new T.Vector3(...b.at);
    q.userData.at = at;
    if (b.p >= 0) {
      q.position.copy(at).sub(bones[b.p].userData.at);
      bones[b.p].add(q);
    } else {
      q.position.copy(at);
      root.add(q);
    }
    bones.push(q);
    by[b.n] = q;
  }
  const lids = [{ value: 0 }, { value: 0 }],
    skel = new T.Skeleton(
      bones,
      bones.map((b) => new T.Matrix4().makeTranslation(b.userData.at).invert()),
    ),
    meshes = [];
  let tris = 0;
  const fig0 = {};
  const G = {};
  const hide = globalThis.HIDE && new RegExp(globalThis.HIDE);
  for (const p of h.parts) {
    if (hide?.test(p.name)) continue;
    const k = [
      p.m,
      p.o,
      p.m === "eye" ? p.name : "",
      ["face", "ear", "m_ear", "neck"].includes(p.name) || p.name.startsWith("hand") ? "s" : "",
      p.name.startsWith("sleeveM") ? "game" : p.only || (p.name.match(/^sleeve[LR]/) ? "drawn" : ""),
    ].join();
    G[k] ??= [];
    G[k].push(p);
  }
  const DT = {
      float32: Float32Array,
      int16: Int16Array,
      int8: Int8Array,
      uint8: Uint8Array,
      uint16: Uint16Array,
      uint32: Uint32Array,
    },
    ST = h.v === 2 ? { N: 3, T: 5 } : { N: 4, T: 6 },
    SC = { N: 1 / 127, C: 1 / 200, T: 1 / 65535, W: 1 / 255 };
  const A = (p, k) => {
    if (k === "A" && !p.A) {
      const n = p.P[1] / 3,
        a = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) a.set(p.Ac, i * 4);
      return a;
    }
    const e = p[k],
      r = new DT[e[2]](ab, o + e[0], e[1]);
    if (h.v === 2 && k === "P") {
      const a = new Float32Array(e[1]);
      for (let i = 0; i < a.length; i++) a[i] = p.q[i % 3] + r[i] * p.q[3];
      return a;
    }
    if (p.aq && k === "A") {
      const a = new Float32Array(e[1]);
      for (let i = 0; i < a.length; i++) a[i] = p.aq[0][i % 4] + r[i] * p.aq[1][i % 4];
      return a;
    }
    if (k === "P" || k === "A" || k === "I") return r;
    const st = ST[k] || 4,
      to = { N: 3, T: 5 }[k] || 4,
      s = SC[k] || 1,
      n = e[1] / st,
      a = new Float32Array(n * to);
    for (let i = 0; i < n; i++) for (let c = 0; c < to; c++) a[i * to + c] = r[i * st + c] * s;
    return a;
  };
  const MO = ["blinkL", "blinkR", "focus", "wide", "smile", "shut"];
  const sizes = { P: 3, N: 3, C: 4, A: 4, T: 5, J: 4, W: 4 };
  for (const ps of Object.values(G)) {
    const m = ps[0].m,
      nv = ps.reduce((s, p) => s + p.P[1] / 3, 0),
      ni = ps.reduce((s, p) => s + p.I[1], 0),
      D = {};
    for (const k in sizes) {
      const a = new Float32Array(nv * sizes[k]);
      D[k] = a;
      let i = 0;
      for (const p of ps) {
        const q = A(p, k);
        a.set(q, i);
        i += q.length;
      }
    }
    const I = new Uint32Array(ni);
    {
      let i = 0,
        b = 0;
      for (const p of ps) {
        const a = A(p, "I");
        for (let j = 0; j < a.length; j++) I[i++] = a[j] + b;
        b += p.P[1] / 3;
      }
    }
    const g = new T.BufferGeometry(),
      B = (k, a, s) => g.setAttribute(k, new T.BufferAttribute(a, s));
    B("position", D.P, 3);
    B("normal", D.N, 3);
    B("col", D.C, 4);
    B("a", D.A, 4);
    B("skinIndex", new Uint16Array(D.J), 4);
    B("skinWeight", D.W, 4);
    const t4 = new Float32Array(nv * 4),
      t5 = new Float32Array(nv);
    for (let i = 0; i < nv; i++) {
      t4.set(D.T.subarray(i * 5, i * 5 + 4), i * 4);
      t5[i] = D.T[i * 5 + 4];
    }
    B("t4d", t4, 4);
    const tg = t4.slice();
    {
      let i = 0;
      for (const p of ps) {
        if (p.G) {
          const r = new Uint16Array(ab, o + p.G[0], p.G[1]);
          for (let q = 0; q < r.length; q++) tg[i * 4 + q] = r[q] / 65535;
        }
        i += p.P[1] / 3;
      }
    }
    B("t4", tg, 4);
    B("t5", t5, 1);
    const names = MO.filter((k) => ps.some((p) => p.mo?.[k]));
    if (names.length) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = names.map((k) => {
        const a = new Float32Array(nv * 3);
        let i = 0;
        for (const p of ps) {
          const M = p.mo?.[k];
          if (M) {
            if (M[2] === "int16") {
              const q = new Int16Array(ab, o + M[0], M[1]);
              for (let j = 0; j < q.length; j++) a[i + j] = q[j] * M[3];
            } else a.set(new Float32Array(ab, o + M[0], M[1]), i);
          }
          i += p.P[1];
        }
        return new T.BufferAttribute(a, 3);
      });
    }
    g.setIndex(new T.BufferAttribute(I, 1));
    tris += ni / 3;
    const add = (mat, ord, line) => {
      const s = new T.SkinnedMesh(g, mat);
      s.bind(skel, new T.Matrix4());
      s.frustumCulled = false;
      s.renderOrder = ord;
      s.userData = {
        names,
        kind: m,
        line,
        only:
          ps[0].only ||
          (ps[0].name.startsWith("sleeveM") ? "game" : ps[0].name.match(/^sleeve[LR]/) ? "drawn" : ""),
      };
      s.visible = s.userData.only !== "drawn";
      if (names.length) s.morphTargetInfluences = names.map(() => 0);
      root.add(s);
      meshes.push(s);
      return s;
    };
    const lk = h.look || {},
      c3 = (k, d) => ({ value: new T.Color(...(lk[k] || d)) });
    const un = {
      ...UN,
      ei0: c3("ei0", [0.3, 0.2, 0.165]),
      ei1: c3("ei1", [0.6, 0.445, 0.375]),
      ei2: c3("ei2", [0.52, 0.385, 0.33]),
      ew: c3("lid", [0.6, 0.4, 0.305]),
      shine: { value: lk.shine ?? 1 },
      hi0: c3("hi0", [0.395, 0.365, 0.425]),
      hi1: c3("hi1", [0.545, 0.515, 0.565]),
      ow: { value: 0 },
      tx: { value: { hair: th, skin: ts, cloth: tb }[m] || null },
      useT: { value: 1 },
      oc: { value: new T.Color(0.1, 0.06, 0.075) },
    };
    if (m === "eye") {
      const e = h.eyes[ps[0].name.slice(3)];
      un.pu = { value: new T.Vector4(...e.pupil) };
      un.hi = { value: new T.Vector4(...e.hi.slice(0, 4)) };
      un.hr = { value: e.hi[4] };
      un.hs = { value: new T.Vector4(...e.hi2) };
      un.lid = lids[ps[0].name.slice(3)];
    }
    if (m !== "hull") {
      const tr = ["ink", "lens", "glow", "glass"].includes(m);
      const mt = new T.ShaderMaterial({
        uniforms: un,
        vertexShader: V(0),
        fragmentShader: wrap(body[m] || HS[m], m === "glow" ? 2 : m === "ink" || m === "lens"),
        side: T.DoubleSide,
        transparent: tr,
        depthWrite: !tr,
      });
      if (ps[0].o && m !== "lens") {
        mt.polygonOffset = true;
        mt.polygonOffsetFactor = -ps[0].o;
        mt.polygonOffsetUnits = -ps[0].o * 2;
      }
      add(mt, ps[0].o);
    }
    const fc = m === "skin" && ps[0].name === "face",
      cc = m === "cloth" && ps.some((p) => p.name === "hood");
    if (cc) {
      const q = g.getAttribute("position"),
        z = new Float32Array(q.count);
      let i = 0;
      const S = (a, b, x) => {
        x = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return x * x * (3 - 2 * x);
      };
      for (const p of ps) {
        const n = p.P[1] / 3;
        for (let j = 0; j < n; j++, i++) {
          const x = q.getX(i),
            y = q.getY(i),
            zz = q.getZ(i);
          if (p.name === "hood") z[i] = S(0.085, 0.1, zz) * S(1.262, 1.25, y) * S(0.055, 0.04, Math.abs(x));
          else if (p.name === "torso") z[i] = S(0.02, 0.04, zz) * S(1.245, 1.255, y);
          else if (p.name.startsWith("sleeve")) z[i] = S(0.16, 0.14, Math.abs(x)) * S(1.17, 1.19, y);
        }
      }
      g.setAttribute("nz", new T.BufferAttribute(z, 1));
    }
    if (fc) {
      const q = g.getAttribute("position"),
        _P0 = ps[0];
      let k = 0;
      for (let i = 0; i < q.count; i++) if (Math.abs(q.getX(i)) < 0.02 && q.getZ(i) > q.getZ(k)) k = i;
      const z = new Float32Array(q.count);
      for (let i = 0; i < q.count; i++) {
        const d = Math.hypot(q.getX(i) - q.getX(k), q.getY(i) - q.getY(k), q.getZ(i) - q.getZ(k));
        z[i] = Math.min(1, Math.max(0, (0.025 - d) / 0.007));
      }
      g.setAttribute("nz", new T.BufferAttribute(z, 1));
      fig0.tip = [q.getX(k), q.getY(k), q.getZ(k)];
    }
    if (["cloth", "toon", "hull", "metal"].includes(m) || (m === "skin" && ps.length)) {
      const lm = add(
        new T.ShaderMaterial({
          uniforms: {
            ...UN,
            nf: { value: 1 },
            ow: { value: m === "hull" ? lk.hullw || 0.0016 : m === "skin" ? 0.0012 : lk.linew || 0.0022 },
            oc: {
              value:
                m === "hull"
                  ? new T.Color(...(lk.hull || [0.15, 0.115, 0.12]))
                  : m === "cloth"
                    ? new T.Color(0.075, 0.05, 0.07)
                    : new T.Color(0.1, 0.045, 0.045),
            },
          },
          vertexShader: V(fc || cc ? 2 : 1),
          fragmentShader: wrap(`varying vec3 vN,vW;${body.line}`, 1),
          side: T.BackSide,
        }),
        0,
        true,
      );
      if (fc) {
        const hb = skel.bones.findIndex((b) => b.name === "Head"),
          m4 = new T.Matrix4(),
          f = new T.Vector3(),
          e = new T.Vector3();
        lm.onBeforeRender = (_r, _s, c) => {
          m4.multiplyMatrices(skel.bones[hb].matrixWorld, skel.boneInverses[hb]);
          f.set(0, 0, 1).transformDirection(m4);
          e.setFromMatrixPosition(c.matrixWorld)
            .sub(new T.Vector3(...fig0.tip).applyMatrix4(m4))
            .normalize();
          const d = f.dot(e);
          const x = Math.min(1, Math.max(0, (d - 0.55) / 0.2));
          lm.material.uniforms.nf.value = x * x * (3 - 2 * x);
          lm.material.uniformsNeedUpdate = true;
        };
      }
    }
  }
  const fig = {
    root,
    by,
    meshes,
    skeleton: skel,
    tris,
    h,
    morph(k, v) {
      for (const m of meshes) {
        const i = m.userData.names.indexOf(k);
        if (i >= 0) m.morphTargetInfluences[i] = v;
      }
      if (k === "blinkL") lids[0].value = v;
      if (k === "blinkR") lids[1].value = v;
    },
    drawn() {
      for (const m of meshes) m.geometry.setAttribute("t4", m.geometry.getAttribute("t4d"));
      for (const m of meshes) if (m.userData.only) m.visible = m.userData.only === "drawn";
      for (const b of h.bones) {
        const q = by[b.n],
          M = (r) =>
            new T.Matrix4().set(
              r[0][0],
              r[0][1],
              r[0][2],
              0,
              r[1][0],
              r[1][1],
              r[1][2],
              0,
              r[2][0],
              r[2][1],
              r[2][2],
              0,
              0,
              0,
              0,
              1,
            );
        const w = new T.Quaternion().setFromRotationMatrix(M(h.pose[b.n]));
        if (b.n === "Head" && h.neck && !q.userData.up) {
          q.userData.up = 1;
          q.position.add(new T.Vector3(...h.neck));
        }
        if (b.p >= 0) {
          const pw = new T.Quaternion().setFromRotationMatrix(M(h.pose[h.bones[b.p].n]));
          q.quaternion.copy(pw.invert().multiply(w));
        } else {
          q.quaternion.copy(w);
          q.position.set(...h.root);
        }
      }
      root.updateMatrixWorld(true);
    },
    helpers() {
      for (const s of ["Left", "Right"]) {
        const f = by[`${s}ForeArm`].quaternion,
          l = by[`${s}Leg`].quaternion,
          I = new T.Quaternion();
        by[`${s}Elbow1`].quaternion.slerpQuaternions(I, f, 1 / 3);
        by[`${s}Elbow2`].quaternion.slerpQuaternions(I, f, 2 / 3);
        by[`${s}Knee`].quaternion.slerpQuaternions(I, l, 0.5);
      }
    },
  };
  return fig;
}
/** the camera of the drawing: straight ahead, with the horizon high. shows x0..x1, y0..y1 of the drawing */
export function drawingCamera(h, x0, y0, x1, y1, far = 1) {
  const [cx, hz, D0] = h.cam,
    D = D0 * far,
    S = h.S,
    c = new T.PerspectiveCamera();
  c.position.set(0, 0, D * S);
  const n = 0.1,
    f = 50 * far,
    k = (n / (D * S)) * S;
  c.projectionMatrix.makePerspective((x0 - cx) * k, (x1 - cx) * k, (hz - y0) * k, (hz - y1) * k, n, f);
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  c.updateMatrixWorld(true);
  return c;
}
