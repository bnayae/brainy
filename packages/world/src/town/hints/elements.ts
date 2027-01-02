import * as T from "three";
import { ahead, BENCH } from "../../forge/site";
import { chance } from "../../ways/kit";
import { placeOf } from "../lab/table";
import type { MakeHint } from "./hint";

/** How far two elements are from each other, from side to side and down, in metres. */
const WIDE = 0.29;
const DOWN = WIDE * 1.12;
/** The middle of the table, in columns and rows, and how high that hangs over the fire. */
const MIDDLE = [9.5, 4.2] as const;
const HIGH = 5.3;
/** What bronze is made of. Each stands in its own place of the table, and they aren't neighbours there. */
const MADE = [
  { number: 29, symbol: "Cu", colour: "#ffb07c" },
  { number: 50, symbol: "Sn", colour: "#dbe8fa" },
] as const;
const ALL = 118;
const RISING = 46;

/** Where an element stands, in metres from the middle: to the right, and up. */
export const spotOf = (number: number): [x: number, y: number] => {
  const [column, row] = placeOf(number);
  // The two rows that are written under the table stand a little apart from it.
  return [(column - MIDDLE[0]) * WIDE, (MIDDLE[1] - row - (row > 7 ? 0.5 : 0)) * DOWN];
};

/** One tile as it is in the table of the elements: a thin line of light, and its letters. */
function tile(symbol: string, colour: string): T.Texture {
  const side = 128;
  const c = Object.assign(document.createElement("canvas"), { width: side, height: side });
  const pen = c.getContext("2d");
  if (pen) {
    const glow = pen.createRadialGradient(side / 2, side / 2, 8, side / 2, side / 2, side / 2);
    glow.addColorStop(0, colour);
    glow.addColorStop(1, "transparent");
    pen.globalAlpha = 0.5;
    pen.fillStyle = glow;
    pen.fillRect(0, 0, side, side);
    pen.globalAlpha = 0.72;
    pen.fillStyle = "#1e1014";
    pen.fillRect(24, 24, 80, 80);
    pen.globalAlpha = 1;
    pen.strokeStyle = pen.fillStyle = pen.shadowColor = colour;
    pen.shadowBlur = 10;
    pen.lineWidth = 4;
    pen.strokeRect(24, 24, 80, 80);
    pen.font = '700 48px "Rubik Variable", sans-serif';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(symbol, side / 2, side / 2 + 3);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.NoColorSpace;
  return t;
}

/** To the right of whoever looks, along the ground. */
const RIGHT = "vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));";
const LIGHT = { transparent: true, depthWrite: false } as const;

/**
 * To the table of the elements: sparks rise from the furnace and become that table, a spark for each element. Only the
 * two that bronze is made of have their letters.
 */
export const make: MakeHint = () => {
  const [x, , z] = ahead(1.1);
  const near = { value: 0 };
  const time = { value: 0 };
  const high = { value: 1000 };
  const group = new T.Group();

  const named = new Set<number>(MADE.map((m) => m.number));
  const dots = Array.from({ length: ALL }, (_, i) => i + 1).filter((n) => !named.has(n));
  const many = dots.length + RISING;
  const goal = new Float32Array(many * 3);
  const own = new Float32Array(many * 3);
  for (let i = 0; i < many; i++) {
    const rises = i >= dots.length;
    const [gx, gy] = spotOf(dots[rises ? (i * 37) % dots.length : i] as number);
    goal.set([gx, gy, Number(rises)], i * 3);
    own.set([chance(i, 2), chance(i, 3), chance(i, 5)], i * 3);
  }
  const all = new T.BufferGeometry();
  all.setAttribute("position", new T.BufferAttribute(goal, 3));
  all.setAttribute("own", new T.BufferAttribute(own, 3));
  const sparks = new T.Points(
    all,
    new T.ShaderMaterial({
      ...LIGHT,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      uniforms: { near, time, high },
      // Each goes up from the fire to its own place, and some go on rising there.
      vertexShader: `attribute vec3 own;uniform float near,time,high;varying vec2 k;
void main(){${RIGHT}vec3 a=vec3(0.,${HIGH.toFixed(2)},0.)+right*(position.x+.01*sin(time*2.6+own.x*9.));a.y+=position.y+.01*sin(time*2.1+own.y*9.);
float turn=own.z*6.2831853+own.x*3.;vec3 fire=vec3(sin(turn)*.5,1.1+own.y*.5,cos(turn)*.5);float go=smoothstep(own.x*.35,.5+own.x*.5,near),size=.105+.025*own.y,much=smoothstep(.05,.4,near)*(.75+.25*sin(time*2.+own.z*20.));
if(position.z>.5){float life=fract(own.x+time*(.12+.08*own.y));go=smoothstep(0.,1.,life);much=sin(life*3.1416)*.6*smoothstep(.2,.8,near);size=.045;}
a=mix(fire+vec3(0.,go*1.5,0.),a,go*go*(3.-2.*go));k=vec2(much,own.y);vec4 p=modelViewMatrix*vec4(a,1.);gl_PointSize=high*projectionMatrix[1][1]*size/max(.1,-p.z);gl_Position=projectionMatrix*p;}`,
      fragmentShader:
        "varying vec2 k;void main(){float d=length(gl_PointCoord-.5)*2.;float c=smoothstep(.42,.16,d),g=pow(max(0.,1.-d),2.2);vec3 w=mix(vec3(1.,.5,.16),vec3(1.,.84,.5),k.y);gl_FragColor=vec4((w*c+w*g*.4)*k.x,1.);}",
    }),
  );
  sparks.renderOrder = 8;
  sparks.frustumCulled = false;

  const tiles = MADE.map(({ number, symbol, colour }, i) => {
    const [a, b] = spotOf(number);
    const map = tile(symbol, colour);
    const mesh = new T.Mesh(
      // The line of a tile is larger than its place, so that one reads it from where one works.
      new T.PlaneGeometry(WIDE * 2.9, WIDE * 2.9),
      new T.ShaderMaterial({
        ...LIGHT,
        side: T.DoubleSide,
        uniforms: { near, map: { value: map } },
        vertexShader: `varying vec2 q;void main(){q=uv;${RIGHT}vec4 w=modelMatrix*vec4(0.,0.,0.,1.);w.xyz+=right*(${a.toFixed(3)}+position.x);w.y+=${(HIGH + b).toFixed(3)}+position.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader:
          "uniform sampler2D map;uniform float near;varying vec2 q;void main(){vec4 t=texture2D(map,q);t.a*=smoothstep(.55,1.,near);if(t.a<.01)discard;gl_FragColor=t;}",
      }),
    );
    mesh.renderOrder = 9 + i;
    mesh.frustumCulled = false;
    return { mesh, map };
  });
  group.add(sparks, ...tiles.map((t) => t.mesh));
  group.position.set(x, 0, z);

  return {
    group,
    at: new T.Vector3(x, HIGH, z),
    low: 2.05,
    wide: 2.7,
    // One sees it from the bench, where one learns what bronze is made of.
    from: [BENCH.x, BENCH.z - 1.4],
    wakes: [9, 7],
    step(now) {
      near.value = now.near;
      time.value = now.t;
      high.value = now.pixels;
      group.visible = now.near > 0;
    },
    dispose() {
      for (const { map } of tiles) map.dispose();
    },
  };
};
