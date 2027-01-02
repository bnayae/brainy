import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Floor, Water } from "./data";
import { f, V } from "./light";

/** What every painter of a place shares: the start of a shader, and the numbers that change while one plays. */
export interface Shared {
  /** The start of every fragment shader. */
  HEAD: string;
  /** The vertex shader of what stands still. */
  VERT: string;
  /** The lamps, and the shadows of the day if there are any. */
  light: Record<string, T.IUniform>;
  low: T.IUniform<number>;
  time: T.IUniform<number>;
  mirror: T.IUniform<T.Texture>;
  mirrored: T.IUniform<T.Matrix4>;
}

/** How far the waves move what one sees in the water, as a part of the picture: in a pool above the ground, and in a canal. */
export const WAVES = { pool: 0.05, canal: 0.022, dry: 0.012, still: 0.009 } as const;
/** Water that moves: a pool and a canal lie still and ripple, and a curtain falls. Gives what lies and what falls. */
export function water(place: Water, F: Floor, { HEAD, VERT, light, low, time, mirror, mirrored }: Shared) {
  const { pool, fall, slices = [], jets = [], canal } = place;
  const canals = place.canals ?? (canal ? [canal] : []);
  // x, top, z, half width, foot.
  const falls = place.falls ?? (pool && fall ? [[...fall, pool[1]] as const] : []);
  const flat = [
    ...(pool
      ? [new T.CircleGeometry(pool[3], 64).rotateX(-Math.PI / 2).translate(pool[0], pool[1], pool[2])]
      : []),
    ...slices.map(([x, y, z, r, from, much]) =>
      new T.CircleGeometry(r, Math.round(much * 12), from, much).rotateX(-Math.PI / 2).translate(x, y, z),
    ),
    ...canals.map(([x0, x1, z0, z1, y]) =>
      new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2),
    ),
  ];
  const lies = new T.Mesh(
    mergeGeometries(flat),
    new T.ShaderMaterial({
      uniforms: { ...light, low, time, map: { value: null }, mir: mirror, mv: mirrored },
      vertexShader: VERT.replace("attribute float shade;", "").replace("vS=shade", "vS=1."),
      fragmentShader: `${HEAD}uniform sampler2D mir;uniform mat4 mv;uniform float time;
 void main(){if(vP.y<low)discard;vec2 u=vP.xz;float t=time,a=vn(u*(vP.y>0.?vec2(1.1):vec2(1.9,.8))+vec2(t*.22,t*.13)),b=vn(u*(vP.y>0.?vec2(2.3):vec2(4.4,1.7))-vec2(t*.31,-t*.17)),w=a*.62+b*.38;bool up=vP.y>0.;
 vec3 c=mix(vec3(.07,.24,.31),vec3(.09,.33,.39),smoothstep(.35,.75,w));if(up)c=mix(vec3(.08,.34,.39),vec3(.20,.58,.60),smoothstep(.35,.7,w));
 vec4 m=mv*vec4(vP.x,0.,vP.z,1.);vec2 s=m.xy/m.w+(vec2(a,b)-.5)*(up?${f(WAVES.pool)}:${f(F.still ? WAVES.still : F.dry ? WAVES.dry : WAVES.canal)});vec3 r=texture2D(mir,s).rgb;float f=pow(1.-max(0.,normalize(cameraPosition-vP).y),2.);c=mix(c,r,clamp(.16+.60*f,0.,.74));
 float line=smoothstep(.030,.0,abs(w-.56))+smoothstep(.02,.0,abs(w-.70));c+=vec3(.26,.32,.36)*line*(up?.75:${F.still ? ".12" : ".26"});
 ${!(pool && fall) ? "" : `if(up){vec2 e=vec2(max(0.,abs(vP.x-${f(fall[0])})-${f(fall[3])}),vP.z-(${f(fall[2] - 0.05)}));float d=length(e),k=vn(u*6.+vec2(0.,t*2.2))*.5+vn(u*13.-t*1.6)*.5;c=mix(c,vec3(.90,.95,1.),smoothstep(1.05,.05,d-k*.55)*step(.36,k+.32-d*.4));float q=length(u-${V([pool[0], pool[2]])});c=mix(c,vec3(.80,.88,.94),smoothstep(.10,.0,abs(q-${f(pool[3] - 0.12)}-(k-.5)*.10))*.5);}`}
 ${pool ? "" : falls.map(([x, , z, half, y]) => `if(vP.y<${f(y + 0.2)}){vec2 e=vec2(max(0.,abs(vP.x-(${f(x)}))-${f(half)}),max(0.,vP.z-(${f(z)})));float d=length(e*vec2(1.,.5)),k=vn(u*3.+vec2(0.,-t*2.4))*.5+vn(u*8.-t*1.8)*.5;c=mix(c,vec3(.92,.97,1.),smoothstep(1.7,.1,d-k*.9)*step(.30,k+.42-d*.24));}`).join("")}
 gl_FragColor=vec4(mist(lamps(c,vP,vec3(0.,1.,0.)),vP),1.);}`,
    }),
  );
  // The curtain, and a ring of small jets. mode: 0 curtain, 1 and more a jet.
  const at: number[] = [];
  const uv: number[] = [];
  const mode: number[] = [];
  const idx: number[] = [];
  const strip = (nx: number, ny: number, P: (u: number, v: number) => number[], md: number) => {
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
  falls.forEach(([x, top, z, half, foot], i) => {
    // Out of the ring of a fountain the curtain bends down at its sides. From a wall it leaps a little forward.
    const drop = (u: number, v: number) => {
      const bend = (2 * u - 1) ** 2;
      return pool ? top - 0.32 * bend - v * (top - foot - 0.32 * (1 - bend)) : top - v ** 1.15 * (top - foot);
    };
    strip(
      24,
      6,
      (u, v) => [
        x + (2 * u - 1) * half * (1 + 0.05 * v),
        drop(u, v),
        z + 0.1 * v + (pool ? 0 : 0.55 * Math.sqrt(v)) + 0.05 * Math.sin(u * 40),
      ],
      pool ? 0 : 0.1 + 0.1 * i,
    );
  });
  const spouts = pool
    ? Array.from({ length: 18 }, (_, i) => (i / 18) * Math.PI * 2 + 0.1).map((a) => [
        pool[0] + Math.cos(a) * 4,
        pool[1],
        pool[2] + Math.sin(a) * 4,
        0.62,
        a,
      ])
    : jets;
  spouts.forEach(([x = 0, y = 0, z = 0, h = 0, a = 0], i) => {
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
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("shade", new T.Float32BufferAttribute(mode, 1));
  g.setIndex(idx);
  const pours = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { ...light, low, time, map: { value: null } },
      vertexShader: VERT,
      fragmentShader: `${HEAD}uniform float time;
 void main(){if(vP.y<low)discard;vec2 u=vU;float t=time+vS*37.;if(vS<.5){float s=pow(u.y,.72);float a=vn(vec2(u.x*26.,s*3.2-t*1.9)),b=vn(vec2(u.x*70.+7.,s*7.-t*3.1)),e=min(u.x,1.-u.x);
 float thread=smoothstep(.42,.80,a*.58+b*.42),k=.74+.26*thread+.30*smoothstep(.06,.0,u.y)+.40*smoothstep(.80,1.,u.y+a*.14);k*=smoothstep(.0,.035+.05*b,e-.012+.03*a);
 vec3 c=mix(vec3(.50,.70,.80),vec3(.94,.98,1.),clamp(thread*.95+.12+smoothstep(.05,.0,u.y)+smoothstep(.84,1.,u.y),0.,1.));c=mix(c,vec3(1.,.80,.72),.10*a);float ink=smoothstep(.030,.012,e)*.55;c=mix(c,vec3(.16,.26,.40),ink);gl_FragColor=vec4(mist(c,vP),clamp(k,0.,.94));}
 else{float h=1.-u.y,p=.62+.22*sin(t*2.6+vS*1.7),x=abs(u.x-.5)*2.,w=.10+.42*smoothstep(.45,1.,h/p)*(1.-smoothstep(.95,1.02,h/p)),n=vn(vec2(u.x*14.,h*9.-t*4.+vS*5.));float a=step(h,p)*smoothstep(w+.10,w-.04,x+n*.22);if(a<.05)discard;gl_FragColor=vec4(mist(mix(vec3(.62,.80,.90),vec3(.97,.99,1.),n),vP),a*.92);}}`,
    }),
  );
  pours.renderOrder = 3;
  return { lies, pours };
}
