// The painted street of the times tables. The paintings already hold the light, so nothing here is lit again: only graded, wet ground, glow and mist.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export const LAMPS = [
    [-9.2, 5.45, 4.6],
    [9, 5.45, -7.2],
    [-9, 5.45, -17.2],
    [9, 5.45, -19.2],
  ],
  STALLS = [
    [9.4, 2.4, 1.0],
    [10.6, 2.4, -6.2],
  ];
const MIST = "vec3(.30,.31,.52)";
const GRADE = `
vec3 grade(vec3 c,float s){float l=dot(c,vec3(.3,.59,.11)),w=smoothstep(.10,.34,c.r-c.b)*smoothstep(.42,.72,l);
 vec3 cool=pow(c,vec3(1.16))*vec3(.86,.87,1.05)*mix(vec3(.50,.48,.68),vec3(1.),s);return mix(cool,c*vec3(1.16,1.0,.80),w);}
vec3 lamps(vec3 c,vec3 p,vec3 n){vec3 g=vec3(0.);for(int i=0;i<NL;i++){vec3 d=L[i]-p;float r=dot(d,d);g+=vec3(1.,.58,.24)*(.4+.6*max(0.,dot(n,d*inversesqrt(r))))/(1.+r*.20);}return c+(c*.9+.03)*g*1.5;}
vec3 mist(vec3 c,vec3 p){float d=distance(p,cameraPosition);return mix(c,${MIST},(1.-exp(-max(0.,d-16.)*.0075))*.8);}`;
const HEAD = (n) =>
  `precision highp float;\n#define NL ${n}\nuniform vec3 L[NL];varying vec3 vP;varying vec2 vU;varying float vS;uniform sampler2D map;\n${GRADE}`;
const VERT = `attribute float shade;varying vec3 vP;varying vec2 vU;varying float vS;void main(){vU=uv;vS=shade;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export function build({ list, bin, tex, phone = false }) {
  const scene = new T.Scene(),
    L = { value: [...LAMPS, ...STALLS].map((p) => new T.Vector3(...p)) },
    NL = L.value.length,
    still = [];
  // the house front between the camera and the player is left out, and so is whatever stands right in the line to her
  const cut = { value: new T.Vector4(-1e3, 1e3, -1e3, 1e3) },
    eye = { value: new T.Vector3() },
    she = { value: new T.Vector4(0, 0, 0, 0) };
  const painted = (map, holes) =>
    new T.ShaderMaterial({
      uniforms: { L, map: { value: map }, cut, eye, she, room: { value: new T.Vector4(...list.walk.room) } },
      vertexShader: VERT,
      side: T.DoubleSide,
      fragmentShader: `${HEAD(NL)}uniform vec4 cut,she,room;uniform vec3 eye;void main(){if(vP.x<cut.x||vP.x>cut.y||vP.z<cut.z||vP.z>cut.w)discard;if(she.w>0.&&vP.x>room.x+.3&&vP.x<room.y-.3&&vP.z>room.z+.3&&vP.z<room.w-.3){vec3 d=she.xyz-eye;float k=dot(vP-eye,d)/dot(d,d);if(k>-.2&&k<.90&&distance(vP,eye+d*k)<she.w)discard;}vec4 t=texture2D(map,vU);${holes ? "if(t.a<.5)discard;" : ""}vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));gl_FragColor=vec4(mist(lamps(grade(t.rgb,vS),vP,n),vP),1.);}`,
    });
  const mats = {};
  // everything that shares a painting becomes one mesh, so the phone draws it in one go
  const groups = {};
  for (const p of list.parts) {
    const D = { P: Float32Array, U: Float32Array, S: Uint8Array, I: p.wide ? Uint32Array : Uint16Array },
      a = (k) => new D[k](bin, p[k][0], p[k][1]);
    groups[p.sheet] ??= [];
    groups[p.sheet].push({ P: a("P"), U: a("U"), S: a("S"), I: a("I"), spots: p.spots });
  }
  for (const [sheet, G] of Object.entries(groups)) {
    const n = G.reduce((s, p) => s + p.S.length * p.spots.length, 0),
      P = new Float32Array(n * 3),
      U = new Float32Array(n * 2),
      S = new Uint8Array(n),
      I = new Uint32Array(G.reduce((s, p) => s + p.I.length * p.spots.length, 0));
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
    mats[sheet] = painted(tex[sheet]);
    scene.add(new T.Mesh(g, mats[sheet]));
  }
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
      "attribute float shade;attribute vec2 corner;varying vec3 vP;varying vec2 vU;varying float vS;void main(){vU=uv;vS=shade;vec2 d=normalize(cameraPosition.xz-position.xz+vec2(1e-4));vP=position+vec3(d.y*corner.x,corner.y,-d.x*corner.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}";
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    scene.add(o);
  }
  // round house numbers
  {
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
  // the sky and the far city, twice around
  const dome = new T.Mesh(
    new T.SphereGeometry(400, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { map: { value: tex.sky } },
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 d;uniform sampler2D map;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)/3.14159*1.15+.5,m=abs(mod(a+1.,2.)-1.);float e=asin(n.y)/3.14159*180.;float v=(e+5.)/62.;vec3 c=texture2D(map,vec2(m,clamp(v,.004,.996))).rgb;c=mix(c,vec3(.10,.15,.36),smoothstep(.86,1.05,v));gl_FragColor=vec4(pow(c,vec3(1.12))*vec3(.96,.96,1.05),1.);}",
    }),
  );
  dome.renderOrder = -1;
  scene.add(dome);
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
  scene.add(new T.Mesh(mergeGeometries(rope), new T.MeshBasicMaterial({ color: 0x15151f })));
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
  {
    const at = [...LAMPS, ...STALLS, ...bulbs.map((p) => p.toArray())].flat(),
      col = [
        ...LAMPS.map(() => [0.62, 0.38, 0.16, 2.3]),
        ...STALLS.map(() => [0.34, 0.19, 0.07, 2.6]),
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
    m.renderOrder = 5;
    scene.add(m);
    still.push((h) => {
      m.material.uniforms.h.value = h;
    });
  }
  // the wet ground: paving, the table in it, puddles, and the street upside down in them
  const mirror = new T.WebGLRenderTarget(8, 8, { minFilter: T.LinearFilter, magFilter: T.LinearFilter }),
    mv = { value: new T.Matrix4() },
    F = list.floor;
  const ground = new T.Mesh(
    new T.PlaneGeometry(160, 160).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        L,
        map: { value: tex.paving },
        table: { value: tex.floor },
        mir: { value: mirror.texture },
        mv,
        wet: { value: phone ? 0.85 : 1 },
      },
      vertexShader:
        "varying vec3 vP;varying vec2 vU;varying float vS;void main(){vS=1.;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vU=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: `${HEAD(NL)}uniform sampler2D table,mir;uniform mat4 mv;uniform float wet;
 float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){float on=0.;vec2 u=vP.xz;vec3 c=texture2D(map,u/${F.tile.toFixed(2)}).rgb;vec2 q=(u-vec2(${F.x.toFixed(2)},${F.z.toFixed(2)}))/${F.w.toFixed(3)};if(abs(q.x)<.5&&abs(q.y)<.5){c=texture2D(table,vec2(q.x+.5,.5-q.y)).rgb;c=pow(c,vec3(.80))*vec3(1.22,1.16,1.06);on=1.;}
 c=grade(c,1.)*mix(.80,1.,on);c=lamps(c,vP,vec3(0.,1.,0.));
 float n=vn(u*.42+4.)*.6+vn(u*1.3)*.28+vn(u*4.5)*.12,pud=smoothstep(.56,.60,n)*wet,edge=smoothstep(.535,.56,n)*(1.-pud)*wet;
 vec4 m=mv*vec4(vP,1.);vec2 s=m.xy/m.w;s+=(vec2(vn(u*7.),vn(u*7.+31.))-.5)*mix(.020,.003,pud);vec3 r=vec3(0.);for(int k=0;k<5;k++)r+=texture2D(mir,s+vec2(0.,(float(k)-2.)*mix(.020,.0015,pud))).rgb;r/=5.;
 float f=pow(1.-max(0.,normalize(cameraPosition-vP).y),2.2);c*=1.-.40*pud-.16*edge;c=mix(c,r*vec3(.92,.94,1.05),clamp((.10+.62*f)*mix(.46,1.,pud)*wet+.16*pud,0.,.88)*(1.-.45*on));gl_FragColor=vec4(mist(c,vP),1.);}`,
    }),
  );
  scene.add(ground);
  const mc = new T.PerspectiveCamera(),
    B = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  /** one picture: the mirror first, then the street */
  const draw = (gl, cam, w, h, hidden = []) => {
    for (const f of still) f(h);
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
    gl.setRenderTarget(mirror);
    gl.clear();
    gl.render(scene, mc);
    gl.setRenderTarget(null);
    ground.visible = true;
    hidden.forEach((o) => {
      o.visible = true;
    });
    const info = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
    gl.render(scene, cam);
    return { calls: info.calls + gl.info.render.calls, triangles: info.triangles + gl.info.render.triangles };
  };
  const [x0, x1, z0, z1] = list.walk.room;
  /** clears the view from the camera to the player */
  const open = (from, to, off = false) => {
    eye.value.copy(from);
    she.value.set(to.x, 1.15, to.z, off ? 0 : 0.95);
    cut.value.set(
      from.x < x0 ? x0 + 1.75 : -1e3,
      from.x > x1 ? x1 - 1.75 : 1e3,
      from.z < z0 ? z0 + 1.75 : -1e3,
      from.z > z1 ? z1 - 1.75 : 1e3,
    );
  };
  return { scene, draw, open };
}
