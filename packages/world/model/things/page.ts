// @ts-nocheck: what a file holds is known only once it is read
// biome-ignore-all lint: a tool that reads files of any kind, and stays out of the app
import * as T from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Solid } from "../../src/town/words/goods";
import { shapesOf } from "../../src/town/words/models";

const load = new GLTFLoader();
load.setMeshoptDecoder(MeshoptDecoder);
/** The triangles of a file, and its colour at many points of them. */
(window as any).extract = async (url: string, N = 260000, clip = -1) => {
  const g = await load.loadAsync(url);
  const o = g.scene;
  if (clip >= 0 && g.animations[clip]) {
    const m = new T.AnimationMixer(o);
    m.clipAction(g.animations[clip]).play();
    m.setTime(0.01);
  }
  o.updateWorldMatrix(true, true);
  const tris: number[] = [],
    parts: any[] = [];
  let area = 0;
  const v = [0, 1, 2].map(() => new T.Vector3());
  const px = new Map<any, any>();
  const data = (t: any) => {
    if (!t?.image) return null;
    if (!px.has(t.source)) {
      const c = document.createElement("canvas");
      const k = Math.min(1, 1024 / Math.max(t.image.width, t.image.height));
      c.width = Math.max(1, t.image.width * k);
      c.height = Math.max(1, t.image.height * k);
      const x = c.getContext("2d", { willReadFrequently: true })!;
      x.drawImage(t.image, 0, 0, c.width, c.height);
      px.set(t.source, x.getImageData(0, 0, c.width, c.height));
    }
    return px.get(t.source);
  };
  o.traverse((m: any) => {
    if (!m.isMesh || !m.visible) return;
    const G = m.geometry,
      P = G.attributes.position,
      I = G.index,
      n = I?.count ?? P.count;
    const groups = Array.isArray(m.material) ? G.groups : [{ start: 0, count: n, materialIndex: 0 }];
    const ms = [].concat(m.material) as any[];
    for (const gr of groups) {
      const mat = ms[gr.materialIndex] ?? ms[0];
      for (let i = gr.start; i + 2 < Math.min(n, gr.start + gr.count); i += 3) {
        const id = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k));
        id.forEach((j, k) => {
          m.getVertexPosition(j, v[k]);
          v[k].applyMatrix4(m.matrixWorld);
        });
        const a = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length() / 2;
        if (!(a > 0)) continue;
        area += a;
        parts.push({ a, id, G, mat, t: tris.length });
        tris.push(...v[0].toArray(), ...v[1].toArray(), ...v[2].toArray());
      }
    }
  });
  const S: number[] = [];
  let acc = 0;
  const lin = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  const uv = new T.Vector2(),
    q = new T.Vector2();
  for (const p of parts) {
    acc += (p.a / area) * N;
    const col = p.mat.color ?? new T.Color(1, 1, 1),
      img = data(p.mat.map),
      A = p.G.attributes[p.mat.map?.channel ? `uv${p.mat.map.channel}` : "uv"],
      C = p.mat.vertexColors ? p.G.attributes.color : null;
    const em = p.mat.emissive && !p.mat.map ? p.mat.emissive : null;
    while (acc >= 1 || p.first === undefined) {
      if (acc >= 1) acc--;
      p.first = 1;
      let r = Math.random(),
        s = Math.random();
      if (r + s > 1) {
        r = 1 - r;
        s = 1 - s;
      }
      const w = [1 - r - s, r, s];
      const pos = [0, 0, 0];
      for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) pos[c] += tris[p.t + k * 3 + c] * w[k];
      let R = col.r,
        Gg = col.g,
        B = col.b,
        al = 1;
      if (em) {
        R = Math.min(1, R + em.r);
        Gg = Math.min(1, Gg + em.g);
        B = Math.min(1, B + em.b);
      }
      if (C) {
        let a = 0,
          b = 0,
          d = 0;
        for (let k = 0; k < 3; k++) {
          a += C.getX(p.id[k]) * w[k];
          b += C.getY(p.id[k]) * w[k];
          d += C.getZ(p.id[k]) * w[k];
        }
        R *= a;
        Gg *= b;
        B *= d;
      }
      R = lin(R);
      Gg = lin(Gg);
      B = lin(B);
      if (img && A) {
        q.set(0, 0);
        for (let k = 0; k < 3; k++) {
          uv.fromBufferAttribute(A, p.id[k]);
          q.addScaledVector(uv, w[k]);
        }
        p.mat.map.transformUv(q);
        const x = Math.min(img.width - 1, Math.floor((q.x - Math.floor(q.x)) * img.width)),
          y = Math.min(img.height - 1, Math.floor((q.y - Math.floor(q.y)) * img.height)),
          i = (y * img.width + x) * 4;
        R *= img.data[i] / 255;
        Gg *= img.data[i + 1] / 255;
        B *= img.data[i + 2] / 255;
        al = img.data[i + 3] / 255;
      }
      if (p.mat.alphaTest || p.mat.transparent) {
        if (al < 0.4) continue;
      }
      S.push(...pos, R, Gg, B);
    }
  }
  const out = new Float32Array(2 + tris.length + S.length);
  out[0] = tris.length;
  out[1] = S.length;
  out.set(tris, 2);
  out.set(S, 2 + tris.length);
  const u = new Uint8Array(out.buffer);
  let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
};

/** The things of a shelf as the street shows them, each in a square of its own. */
(window as any).sheet = async (shapes: string, painting: string, ids: string[], cols: number, S: number) => {
  const all = shapesOf(
    await new Response(
      (await fetch(shapes)).body!.pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer(),
  );
  const map = await new T.TextureLoader().loadAsync(painting);
  map.flipY = false;
  map.colorSpace = T.NoColorSpace;
  const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  const rows = Math.ceil(ids.length / cols);
  gl.setSize(cols * S, rows * S);
  gl.setClearColor("#000", 0);
  gl.clear();
  gl.autoClear = false;
  gl.setScissorTest(true);
  const eye = new T.PerspectiveCamera(22, 1, 0.1, 20);
  eye.position.set(0, 0.72 + 0.55, 2.9);
  eye.lookAt(0, 0.72, 0);
  ids.forEach((id, i) => {
    const scene = new T.Scene();
    const it = new Solid([0, 0]);
    it.lay(all.get(id)!, map);
    for (let n = 0; n < 2; n++) it.step(0, { shown: true, off: false, inside: false }, true);
    scene.add(it.mesh);
    const [x, y] = [(i % cols) * S, (rows - 1 - Math.floor(i / cols)) * S];
    gl.setViewport(x, y, S, S);
    gl.setScissor(x, y, S, S);
    gl.render(scene, eye);
  });
  return gl.domElement.toDataURL("image/png");
};
