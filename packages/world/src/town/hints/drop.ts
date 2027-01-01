import * as T from "three";
import { chance, soft } from "../../ways/kit";
import { views } from "../places";
import type { MakeHint } from "./hint";

/** The tip of the leaf that is a roof over a bench, and which of those leaves it is. */
const LEAF = [17.6, 17, -0.7] as const;
const TIP = [0, 4.06, -5.77] as const;
const ROUND = 0.54;
const SPRAY = 60;

/** To the rain: at night a leaf lets go of water at its tip, and in the drop one sees where that goes. Upside down, as in every drop. */
export const make: MakeHint = async ({ kit, picture }) => {
  const map = await picture(views.rain as string);
  const [lx, lz, turn] = LEAF;
  const x = lx + TIP[0] * Math.cos(turn) + TIP[2] * Math.sin(turn);
  const z = lz - TIP[0] * Math.sin(turn) + TIP[2] * Math.cos(turn);
  const y = TIP[1];
  const outline = Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI;
    const h = -Math.cos(a);
    const top = Math.max(0, h);
    const thin = (1 - 0.42 * top * top) * (1 - 0.3 * soft(0.5, 1, h));
    return new T.Vector2(Math.sin(a) * thin, h + 0.75 * top ** 3);
  });
  const shape = new T.LatheGeometry(outline, 40);
  const near = { value: 0 };
  const water = kit.pane(
    shape,
    `void main(){vec3 N=normalize(vN);float f=1.-max(0.,dot(N,normalize(vP)));vec2 b=N.xy*(.62+.5*f*f);vec3 c=texture2D(map,clamp(vec2(.5-b.x*.28125,.52-b.y*.46),.01,.99)).rgb*1.12;c=mix(vec3(.16,.42,.44),c,.35+.65*near);c=mix(c,vec3(.03,.10,.20),smoothstep(.60,.93,f)*.85);c+=vec3(.55,1.,.85)*smoothstep(.72,1.,f)*smoothstep(.1,-.9,N.y)*.9;c+=smoothstep(.968,.985,max(0.,dot(N,normalize(vec3(-.45,.62,.65)))))*.95;c+=vec3(.7,.95,1.)*smoothstep(.985,.995,max(0.,dot(N,normalize(vec3(.5,-.5,.7)))))*.7;gl_FragColor=vec4(c,1.);}`,
    { map: { value: map }, near },
    {
      side: T.FrontSide,
      // Seen from the eye, so the picture in it goes along with whoever walks around it.
      vertexShader:
        "varying vec3 vP,vO,vN;varying vec2 vU;void main(){vO=position;vU=uv;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=-p.xyz;gl_Position=projectionMatrix*p;}",
    },
  );
  const ink = kit.pane(
    shape,
    "void main(){gl_FragColor=vec4(.02,.06,.12,1.);}",
    {},
    {
      side: T.BackSide,
      vertexShader:
        "varying vec3 vP,vO,vN;varying vec2 vU;void main(){vP=vO=vN=position;vU=uv;vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*.018;gl_Position=projectionMatrix*p;}",
    },
  );
  const light = {
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
  } as const;
  const halo = kit.pane(
    new T.PlaneGeometry(3, 3),
    "void main(){float d=length(vU-.5)*2.;gl_FragColor=vec4(vec3(.25,.75,.8)*pow(max(0.,1.-d),2.2)*.55*near,1.);}",
    { near },
    {
      ...light,
      vertexShader:
        "varying vec3 vP,vO,vN;varying vec2 vU;void main(){vP=vO=vN=position;vU=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}",
    },
  );
  halo.renderOrder = 1;
  // Three rings that go out from where the drops fall.
  const rings = kit.pane(
    new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2),
    "void main(){float d=length(vO.xz)/1.5,s=0.;for(int i=0;i<3;i++){float k=fract(time*.55+float(i)*.28);s+=smoothstep(.05,0.,abs(d-k*.94))*(1.-k);}gl_FragColor=vec4(vec3(.5,.95,1.)*s*.9*near,1.);}",
    { near },
    light,
  );
  rings.position.set(x, 0.04, z);
  rings.renderOrder = 3;
  let low = y;
  const sparks = kit.sparks(
    SPRAY,
    (i, t) => {
      const life = (chance(i) + t * 0.35) % 1;
      if (i < 7) {
        const at = low - life * life * 3.2;
        return [x, Math.max(0.05, at), z, at < 0.05 ? 0 : near.value];
      }
      const a = chance(i, 2) * Math.PI * 2;
      const r = 0.6 + 2.2 * chance(i, 3);
      return [
        x + Math.sin(a) * r,
        0.15 + life * 2.6,
        z + Math.cos(a) * r,
        Math.sin(life * Math.PI) * 0.45 * near.value,
      ];
    },
    "#8fe9ff",
    0.06,
  );
  const group = new T.Group();
  group.add(water, ink, halo, rings, sparks.mesh);
  const at = new T.Vector3(x, y - ROUND * 1.68, z);
  return {
    group,
    at,
    low: 0.68,
    wide: 0.75,
    wakes: [9.5, 7.5],
    step({ t, near: much, pixels }) {
      near.value = much;
      kit.time.value = t;
      // Asleep it is a small one. It fills as somebody comes.
      const r = ROUND * (0.34 + 0.66 * much);
      const b = 1 + 0.03 * Math.sin(t * 2.1);
      for (const o of [water, ink]) {
        o.scale.set(r / Math.sqrt(b), r * b, r / Math.sqrt(b));
        o.position.set(x, y - r * 1.68, z);
      }
      halo.position.copy(water.position);
      low = y - r * 2.7;
      halo.visible = rings.visible = much > 0;
      sparks.step(t, pixels, much > 0.02);
    },
    dispose: () => map.dispose(),
  };
};
