import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Part } from "../town/data";
import { shaded, shades } from "./ground";
import { type Hour, type Orchard, paint } from "./light";

type Kind = "hero" | "tree";
const up = new T.Vector3(0, 1, 0);

/** The branches. Their bark is drawn by the chip, along each of them. */
function wood(part: Part) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(part.xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(part.uv, 2));
  g.setIndex(new T.BufferAttribute(part.index, 1));
  g.computeVertexNormals();
  return g;
}
/** Where each tree stands: the one of the story, and all the others. */
const stands = ({ hero, trees }: Orchard, kind: Kind) =>
  (kind === "hero" ? [[...hero, 1, 0]] : trees).map(([x = 0, y = 0, z = 0, size = 1, turn = 0]) =>
    new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromAxisAngle(up, turn),
      new T.Vector3().setScalar(size),
    ),
  );

/** Every bundle of leaves of every tree, drawn in one go. Each faces whoever looks, and is lit as a part of its crown. */
function leaves(orchard: Orchard, tex: Record<string, T.Texture>, now: Hour) {
  const at: number[] = [];
  const more: number[] = [];
  const way: number[] = [];
  const p = new T.Vector3();
  const n = new T.Vector3();
  for (const kind of ["hero", "tree"] as const) {
    const middle = new T.Vector3(...orchard.crown[kind]);
    for (const m of stands(orchard, kind)) {
      const size = new T.Vector3().setFromMatrixScale(m).x;
      for (const [x = 0, y = 0, z = 0, wide = 1, turn = 0, which = 0] of orchard.bundles[kind]) {
        p.set(x, y, z);
        n.copy(p)
          .sub(middle)
          .divide(v.set(2.6, 1.7, 2.6));
        // Deep in the crown less light comes in.
        const deep = Math.min(1, n.length());
        n.normalize().transformDirection(m);
        p.applyMatrix4(m);
        at.push(p.x, p.y, p.z);
        more.push(wide * size * (kind === "hero" ? 1.16 : 1.5), turn, which, deep);
        way.push(n.x, n.y, n.z);
      }
    }
  }
  const g = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute("position", quad.getAttribute("position"));
  g.setAttribute("uv", quad.getAttribute("uv"));
  g.setAttribute("at", new T.InstancedBufferAttribute(new Float32Array(at), 3));
  g.setAttribute("more", new T.InstancedBufferAttribute(new Float32Array(more), 4));
  g.setAttribute("way", new T.InstancedBufferAttribute(new Float32Array(way), 3));
  const m = paint(
    now,
    `vec4 t=texture2D(leaves,vU);if(t.a<.45)discard;c=t.rgb*1.5;
 // a leaf is lit as its crown is, and a little by how it lies itself
 open=vec2(mix(.25,1.,deep_),mix(.45,1.,deep_));
 c=mix(c,c*vec3(1.22,1.16,.62),.35*max(0.,dot(n,sun))*(1.-night));
 // The lines are in the painting of the leaves. Two tones, and darker the lower it hangs.
 float l0=dot(t.rgb,vec3(.3,.6,.1)),ink=smoothstep(.105,.06,l0),s=smoothstep(.0,.08,dot(n,normalize(vec3(.35,.80,.40)))-.34+(l0-.25)*.5);
 c*=mix(vec3(.50,.60,.74),vec3(1.10,1.06,.92),s);
 // behind the cart it is quiet, and its lines are as thick as the cart's
 if(behind>.01){float e=0.;for(int i=0;i<4;i++){vec4 m=texture2D(leaves,vU+(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*4.-10.))*vec2(.0016,.0032));e=max(e,max(step(m.a,.45),smoothstep(.08,.15,abs(dot(m.rgb,vec3(.3,.6,.1))-l0))*.8));}ink=mix(ink,max(ink,e),behind);
  vec3 q=mix(vec3(.10,.19,.20),vec3(.27,.40,.20),s)*(.75+.9*l0);q*=mix(.72,1.05,smoothstep(1.4,4.2,vP.y));c=mix(c,q*1.35,behind);open=mix(open,vec2(.55,.8),behind);n=normalize(mix(n,sun,behind));}`,
    {
      uniforms: { leaves: { value: tex.leaves } },
      head: "uniform sampler2D leaves;varying float deep_,behind;",
      after: "c=mix(c,vec3(.045,.045,.085),ink*.85);",
      vertex: `attribute vec3 at,way;attribute vec4 more;uniform float time;varying vec2 vU;varying vec3 vP,vN;varying float deep_,behind;
void main(){behind=smoothstep(6.4,5.0,abs(at.z+10.2))*smoothstep(-3.2,-3.9,at.x)*smoothstep(-15.,-12.,at.x);vec2 q=uv*.985+.0075;vU=vec2((q.x+mod(more.z,2.))*.25,1.-(1.-q.y+floor(more.z*.5))*.5);deep_=more.w;vN=way;
 float t=more.y+.07*sin(time*1.1+at.x*1.7+at.z)+.03*sin(time*2.7+at.y*3.);vec2 o=mat2(cos(t),sin(t),-sin(t),cos(t))*position.xy*more.x;
 vec4 w=viewMatrix*vec4(at+vec3(.03*sin(time*.9+at.z),.0,0.),1.);
 // what hangs right before the eye makes way
 o*=smoothstep(1.9,3.3,-w.z);w.xy+=o;
 // forward by how round it is, so that two of them pass through one another as bushes do and not as cards
 w.z+=more.x*.25*(1.-2.*length(position.xy));
 vP=at;gl_Position=projectionMatrix*w;}`,
    },
  );
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
const v = new T.Vector3();

/** The firs that stand further up: drawings that face whoever looks, standing upright. */
function firs({ firs: all }: Orchard, tex: Record<string, T.Texture>, now: Hour) {
  const g = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(0.5, 1).translate(0, 0.5, 0);
  g.index = quad.index;
  g.setAttribute("position", quad.getAttribute("position"));
  g.setAttribute("uv", quad.getAttribute("uv"));
  g.setAttribute(
    "at",
    new T.InstancedBufferAttribute(new Float32Array(all.flatMap((a) => a.slice(0, 3))), 3),
  );
  g.setAttribute(
    "more",
    new T.InstancedBufferAttribute(new Float32Array(all.flatMap((a) => a.slice(3, 5))), 2),
  );
  const m = paint(
    now,
    "vec4 t=texture2D(leaves,vU);if(t.a<.5)discard;c=t.rgb*vec3(1.6,1.5,1.36);n=sun;open=vec2(.55,.9);",
    {
      uniforms: { leaves: { value: tex.leaves } },
      head: "uniform sampler2D leaves;",
      vertex: `attribute vec3 at;attribute vec2 more;uniform float time;varying vec2 vU;varying vec3 vP,vN;
void main(){vU=vec2(.5+(uv.x*.98+.01+more.y)*.25,uv.y);vec2 d=normalize(cameraPosition.xz-at.xz);float x=position.x*more.x*1.02+uv.y*uv.y*.05*sin(time*.8+at.x);
 vP=at+vec3(d.y*x,position.y*more.x*1.02,-d.x*x);vN=vec3(0.,1.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    },
  );
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

/** Tufts of grass beside the path, close to where one walks. */
function grass(orchard: Orchard, tex: Record<string, T.Texture>, now: Hour) {
  const blade = (turn: number, lean: number, high: number) => {
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute([-0.016, 0, 0, 0.016, 0, 0, lean * 0.35 - 0.011, high * 0.6, 0, lean * 0.35 + 0.011, high * 0.6, 0, lean, high, 0], 3), // biome-ignore format: five points of a blade
    );
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    return g.rotateY(turn).translate(Math.sin(turn * 2.3) * 0.045, 0, Math.cos(turn * 1.7) * 0.045);
  };
  const tuft = mergeGeometries([blade(0.3, 0.1, 0.27), blade(2.3, 0.13, 0.21), blade(4.2, 0.08, 0.24)]);
  const m = paint(
    now,
    `vec3 s=shades(vP.xz);open=s.rg;c=mix(vec3(.20,.34,.12),mix(vec3(.50,.66,.22),vec3(.70,.74,.30),h_.y),h_.x);n=vec3(0.,1.,0.);`,
    {
      side: T.DoubleSide,
      uniforms: shaded(tex),
      head: `varying vec2 h_;${shades(orchard)}`,
      vertex: `attribute vec3 at;uniform float time;varying vec2 vU,h_;varying vec3 vP,vN;
void main(){float k=fract(sin(dot(at.xz,vec2(12.9,78.2)))*43758.5),t=k*6.28,s=.62+.62*fract(k*7.3);vec3 p=position*vec3(1.,s,1.);p.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*p.xz;
 h_=vec2(position.y/.27,fract(k*3.1));p.xz+=h_.x*h_.x*.035*vec2(sin(time*1.6+at.x*.9+at.z*.4),cos(time*1.1+at.z));vP=at+p;vU=vec2(0.);vN=vec3(0.,1.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    },
  );
  // In pieces along the way. What is behind isn't drawn, and from afar a tuft has one blade less.
  const pieces = [0, -9, -99].map((to, i, all) => {
    const from = all[i - 1] ?? 99;
    const mine = orchard.grass.filter(([, , z = 0]) => z <= from && z > to);
    const g = new T.InstancedBufferGeometry();
    g.index = tuft.index;
    g.setAttribute("position", tuft.getAttribute("position"));
    g.setAttribute("at", new T.InstancedBufferAttribute(new Float32Array(mine.flat()), 3));
    const box = new T.Box3().setFromPoints(mine.map(([x = 0, y = 0, z = 0]) => new T.Vector3(x, y, z)));
    g.boundingSphere = box.expandByScalar(0.5).getBoundingSphere(new T.Sphere());
    return { from, mesh: new T.Mesh(g, m) };
  });
  return {
    meshes: pieces.map(({ mesh }) => mesh),
    seen: (z: number) => {
      for (const { from, mesh } of pieces)
        mesh.geometry.setDrawRange(0, z - from > 9 ? 18 : Number.POSITIVE_INFINITY);
    },
  };
}

/** All that grows in the orchard. */
export function trees(parts: readonly Part[], orchard: Orchard, tex: Record<string, T.Texture>, now: Hour) {
  const bark = paint(
    now,
    `float b=vn(vec2(vU.x*1.7+vn(vU*vec2(.7,3.))*1.1,vU.y*4.2)),d=vn(vec2(vU.x*5.,vU.y*13.));
 c=mix(vec3(.30,.215,.165),vec3(.66,.52,.40),smoothstep(.22,.78,b*.72+d*.28));
 c=mix(c,vec3(.42,.47,.24),.45*smoothstep(.55,.8,vn(vP.xz*2.+vP.y))*max(0.,n.y*.5+.4));
 // the crown throws its shade down on the trunk
 open=vec2(.60+.40*vn(vP.xy*2.3+4.),.72);
 // two tones, the lines of the bark, and one around it. Behind the cart it is darker.
 float behind=smoothstep(6.4,5.0,abs(vP.z+10.2))*smoothstep(-3.2,-3.9,vP.x)*smoothstep(-15.,-12.,vP.x);
 vec3 e=normalize(cameraPosition-vP);float s=smoothstep(.0,.07,dot(n,normalize(vec3(.35,.5,.55)))-.25+(b-.5)*.5);
 c=mix(c*mix(vec3(.58,.54,.66),vec3(1.14,1.08,1.),s),mix(vec3(.17,.11,.13),vec3(.47,.34,.26),s)*(.8+.4*d),behind);
 float ink=max(smoothstep(.36,.26,abs(dot(n,e))),.8*smoothstep(.035,.015,abs(vn(vec2(vU.x*9.,vU.y*2.2)+vn(vU*vec2(3.,7.)))-.5))*smoothstep(.4,.6,vn(vU*vec2(4.,3.)+7.)));`,
    { after: "c=mix(c,vec3(.045,.045,.085),ink*.85);" },
  );
  const all = (["hero", "tree"] as const).map((kind) => {
    const part = parts.find((p) => p.name === kind) as Part;
    const at = stands(orchard, kind);
    const m = new T.InstancedMesh(wood(part), bark, at.length);
    // The same paint, but each stands elsewhere.
    at.forEach((a, i) => {
      m.setMatrixAt(i, a);
    });
    m.frustumCulled = false;
    return m;
  });
  bark.vertexShader =
    "varying vec2 vU;varying vec3 vP,vN;void main(){vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}";
  const lawn = grass(orchard, tex, now);
  return {
    meshes: [...all, leaves(orchard, tex, now), firs(orchard, tex, now), ...lawn.meshes],
    /** From where along the way one looks. */
    seen: lawn.seen,
  };
}
/** The places of all the apples that hang in the trees. */
export const hanging = (orchard: Orchard) =>
  (["hero", "tree"] as const)
    .flatMap((kind) =>
      stands(orchard, kind).flatMap((m) =>
        orchard.apples[kind]
          .slice(0, kind === "hero" ? 24 : 5)
          .map((a) => new T.Vector3(...a).applyMatrix4(m)),
      ),
    )
    // None is seen over the water, where others hang that one plays with.
    .filter(({ x, z }) => x > -3 || x < -11 || Math.abs(z + 2.5) > 3.5);
