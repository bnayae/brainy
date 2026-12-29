// Draws one 3D scene in one of two themes. The same shapes serve both: "island" in colour, "sketch" as ink on paper.
import { createCanvas } from "@napi-rs/canvas";
import createGL from "gl";
import * as THREE from "three";

export { THREE };

const MAX_W = 3840;
const MAX_H = 3120;
const gl = createGL(MAX_W, MAX_H, { preserveDrawingBuffer: true, antialias: false });
const fakeCanvas = {
  width: MAX_W,
  height: MAX_H,
  style: {},
  addEventListener() {},
  removeEventListener() {},
  getContext: () => gl,
};
const renderer = new THREE.WebGLRenderer({ canvas: fakeCanvas, context: gl });
renderer.setSize(MAX_W, MAX_H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/** A material with a colour for the island and a tone for the sketch: 0 is bare paper, 1 is solid ink. */
const cache = new Map();
export function mat(color, tone = 0.1, extra = {}) {
  const key = `${color}|${tone}|${JSON.stringify(extra)}`;
  if (!cache.has(key)) {
    const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
    m.userData.tone = tone;
    cache.set(key, m);
  }
  return cache.get(key);
}

/** A sign: `draw(ctx, w, h, sketch)` paints it, once for each theme. */
export function signMaterial(w, h, draw, extra = {}) {
  const paint = (sketch) => {
    const c = createCanvas(w, h);
    const x = c.getContext("2d");
    draw(x, w, h, sketch);
    const px = x.getImageData(0, 0, w, h).data;
    const data = new Uint8Array(px.length);
    for (let y = 0; y < h; y++) data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    t.colorSpace = sketch ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const m = new THREE.MeshLambertMaterial({ map: paint(false), flatShading: true, ...extra });
  m.userData.tone = 0;
  m.userData.sketchMap = paint(true);
  return m;
}

const target = (type = THREE.UnsignedByteType) =>
  new THREE.WebGLRenderTarget(16, 16, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type,
    colorSpace: THREE.NoColorSpace,
  });
const shadeRT = target();
const normalRT = target();
const idRT = target(THREE.FloatType);

const depthMaterial = new THREE.ShaderMaterial({
  vertexShader: `varying float vZ; varying vec3 vId; attribute vec3 color; uniform vec3 id;
    void main(){ vec4 p = modelViewMatrix*vec4(position,1.); vZ=-p.z; vId=id; gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying float vZ; varying vec3 vId; void main(){ gl_FragColor=vec4(vId, clamp(vZ/400.,0.,1.)); }`,
  uniforms: { id: { value: new THREE.Vector3() } },
  side: THREE.DoubleSide,
});

const ink = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    shade: { value: shadeRT.texture },
    norm: { value: normalRT.texture },
    ids: { value: idRT.texture },
    size: { value: new THREE.Vector2() },
    k: { value: 1 },
    thin: { value: 1 },
    fade: { value: new THREE.Vector2(24, 105) },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D shade, norm, ids; uniform vec2 size; uniform float k, thin; uniform vec2 fade;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
    vec2 wob(vec2 p,float s){ return vec2(n(p/38./k+s),n(p/38./k+s+31.))*2.-1.; }
    // How strongly there is an outline between this pixel and its neighbours.
    float edge(vec2 p,float r){
      vec2 e=r/size; vec4 a=texture2D(ids,p/size); vec3 na=texture2D(norm,p/size).xyz; float s=0.;
      for(int i=0;i<4;i++){ vec2 d= i==0?vec2(1.,0.): i==1?vec2(0.,1.): i==2?vec2(.7,.7):vec2(.7,-.7);
        vec4 b=texture2D(ids,p/size+d*e), c=texture2D(ids,p/size-d*e);
        vec3 nb=texture2D(norm,p/size+d*e).xyz, nc=texture2D(norm,p/size-d*e).xyz;
        float idd=step(.004,distance(b.rgb,c.rgb));
        float dd=step(.04,abs(b.a-c.a)/max(.008,min(b.a,c.a)))*step(.25,distance(nb,nc)+abs(b.a+c.a-2.*a.a)*150.)*step(a.a,.3);
        float nd=smoothstep(.22,.4,distance(nb,nc))*.8;
        s=max(s,max(max(idd,dd),nd)); }
      return s; }
    float hatch(vec2 p,vec2 d,float gap,float w,float s){
      float v=dot(p,d)/k+(n(p/60./k+s)-.5)*5.; float t=abs(fract(v/gap)-.5)*gap;
      float broken=smoothstep(.16,.3,n(vec2(dot(p,vec2(-d.y,d.x))/46./k,floor(v/gap)*3.7+s)));
      return (1.-smoothstep(w*.5,w*.5+.75,t))*broken; }
    void main(){
      vec2 p=vUv*size; float z=texture2D(ids,vUv).a*400.;
      float far=smoothstep(fade.x,fade.y,z);
      float l1=edge(p+wob(p,0.)*1.5*k,mix(1.05,.6,far)*k*thin);
      float l2=edge(p+wob(p,9.)*2.6*k+vec2(1.1,-.9)*k,.6*k*thin)*.5;
      float line=max(l1,l2)*mix(1.,.34,far);
      float L=texture2D(shade,vUv).r;
      float hs=0.;
      if(L>.1){
        hs=max(hs,hatch(p,vec2(.707,.707),6.5,1.0,1.)*(1.-smoothstep(.56,.7,L))*.62);
        hs=max(hs,hatch(p,vec2(.64,.768),4.2,1.1,5.)*(1.-smoothstep(.38,.48,L))*.8);
        hs=max(hs,hatch(p,vec2(-.707,.707),4.6,1.2,7.)*(1.-smoothstep(.24,.33,L))*.9);
      } else hs=.93;
      hs*=mix(1.,.3,far);
      float g=max(line,hs);
      float grain=(n(p/1.7/k)-.5)*.16;
      g=clamp(g*(1.+grain*1.6),0.,1.);
      gl_FragColor=vec4(vec3(mix(.995,.075,g)),1.);
    }`,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink);
quad.frustumCulled = false;
const quadScene = new THREE.Scene();
quadScene.add(quad);
const quadCamera = new THREE.Camera();

function read(w, h) {
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const c = createCanvas(w, h);
  const x = c.getContext("2d");
  const im = x.createImageData(w, h);
  const row = w * 4;
  for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
  x.putImageData(im, 0, 0);
  return c;
}

/**
 * Renders `scene` for a screen of w x h CSS pixels at `dpr`, drawn twice as large and scaled down for smooth edges.
 * `shift` moves the picture sideways and up or down, in parts of the screen, to leave room for the controls.
 */
export function shoot(scene, view, { w, h, dpr, sketch, transparent = false }) {
  const ss = 2;
  const W = Math.round(w * dpr * ss);
  const H = Math.round(h * dpr * ss);
  if (W > MAX_W || H > MAX_H) throw new Error(`Too large: ${W}x${H}`);
  const camera = new THREE.PerspectiveCamera(view.fov ?? 45, w / h, 0.3, 600);
  camera.position.set(...view.from);
  camera.lookAt(...view.to);
  const [sx, sy] = view.shift ?? [0, 0];
  if (sx || sy) camera.setViewOffset(w, h, -sx * w, sy * h, w, h);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
  renderer.setPixelRatio(1);
  renderer.setViewport(0, 0, W, H);
  renderer.setScissor(0, 0, W, H);
  renderer.setScissorTest(true);
  const meshes = [];
  scene.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  if (!sketch) {
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, transparent ? 0 : 1);
    renderer.clear();
    renderer.render(scene, camera);
  } else {
    const kept = meshes.map((m) => [m, m.material, m.visible]);
    const { background, fog } = scene;
    scene.background = null;
    scene.fog = null;
    for (const rt of [shadeRT, normalRT, idRT]) rt.setSize(W, H);
    for (const m of meshes) {
      if (m.userData.islandOnly) m.visible = false;
      const src = m.material;
      let s = src.userData.sketch;
      if (!s) {
        const v = 1 - src.userData.tone;
        s = new THREE.MeshLambertMaterial({ flatShading: true, side: src.side });
        s.color.setRGB(v, v, v, THREE.LinearSRGBColorSpace);
        if (src.userData.sketchMap) s.map = src.userData.sketchMap;
        src.userData.sketch = s;
      }
      m.material = s;
    }
    renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(shadeRT);
    renderer.clear();
    renderer.render(scene, camera);
    for (const m of meshes) m.material = m.userData.smooth ? smoothNormals : flatNormals;
    renderer.setClearColor(0x8080ff, 1);
    renderer.setRenderTarget(normalRT);
    renderer.clear();
    renderer.render(scene, camera);
    let i = 1;
    const groups = new Map();
    for (const m of meshes) {
      let id = m.userData.id;
      if (id === undefined) id = i++;
      else {
        if (!groups.has(id)) groups.set(id, i++);
        id = groups.get(id);
      }
      const d = m.userData.idMat ?? depthMaterial.clone();
      m.userData.idMat = d;
      d.uniforms.id.value.set(((id * 37) % 251) / 255, ((id * 101) % 241) / 255, ((id * 17) % 239) / 255);
      m.material = d;
    }
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(idRT);
    renderer.clear();
    renderer.render(scene, camera);
    for (const [m, material, visible] of kept) {
      m.material = material;
      m.visible = visible;
    }
    scene.background = background;
    scene.fog = fog;
    renderer.setRenderTarget(null);
    ink.uniforms.size.value.set(W, H);
    ink.uniforms.k.value = dpr * ss;
    ink.uniforms.thin.value = view.thin ?? 1;
    ink.uniforms.fade.value.set(...(view.fade ?? [24, 105]));
    renderer.render(quadScene, quadCamera);
  }
  const big = read(W, H);
  const out = createCanvas(Math.round(w * dpr), Math.round(h * dpr));
  const x = out.getContext("2d");
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  x.drawImage(big, 0, 0, out.width, out.height);
  /** Where a point of the world lands on the screen, in CSS pixels. */
  const at = (p) => {
    const v = new THREE.Vector3(...p).project(camera);
    return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  };
  return { image: out, at };
}
const flatNormals = new THREE.MeshNormalMaterial({ flatShading: true });
const smoothNormals = new THREE.MeshNormalMaterial();
