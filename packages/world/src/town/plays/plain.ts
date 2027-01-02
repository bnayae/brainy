import * as T from "three";
import { MIDST, NOISE, Setting, type Sheets } from "./setting";

const sheets = {
  land: new URL("../../../assets/town/plain/land.avif", import.meta.url).href,
  sky: new URL("../../../assets/town/plain/sky.avif", import.meta.url).href,
  grass: new URL("../../../assets/town/plain/grass.avif", import.meta.url).href,
  things: new URL("../../../assets/town/rift/things.avif", import.meta.url).href,
};
/** Where the painting stands, and how far the ground goes to both sides and towards us. */
const FAR = 30;
const [SIDE, FRONT] = [46, 21] as const;
/**
 * The way of the sun: how far to each side it rises and sets, how high the land is there, and how much higher it stands at
 * noon, in metres at the painting.
 */
const ARC = { up: [6.3, 0.95, 9.5], wide: [14, 1, 5.6] } as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const height = (x: number, z: number) =>
  ease(5, 12, Math.abs(x)) * (0.5 + 0.35 * Math.sin(x * 0.4 + 1) * Math.cos(z * 0.37));

/** The light of an hour, from 0 to 24: how deep the night is, how low the sun, and what colour lies over the land. */
const LIGHT = `float day(float h){return sin((h-6.)*.2617994);}
float nightly(float h){return smoothstep(.06,-.24,day(h));}
float lowly(float h){float d=day(h)-.02;return exp(-d*d/.045);}
vec3 over(float h){vec3 c=mix(vec3(1.03,1.01,.97),vec3(.20,.28,.52),nightly(h));
return mix(c,mod(h,24.)<12.?vec3(1.02,.80,.72):vec3(1.04,.68,.50),lowly(h)*.72);}`;

/** An open plain whose sky is the one of the hour: the sun comes up in the east, and at night there are stars. */
export class Plain extends Setting {
  /** What time it is there, in hours. It may run past midnight, and then the sky goes on the same way. */
  hour = 12;
  readonly #hour = { value: 12 };
  #new = true;

  protected sheets(): Sheets {
    return sheets;
  }
  protected build(tex: Readonly<Record<string, T.Texture>>, upright: boolean) {
    const { land, sky, grass, things } = tex;
    if (!land || !sky || !grass || !things) return;
    const wide = upright ? 46 : 52;
    const [aside, rim, high] = ARC[upright ? "up" : "wide"];
    const line = (560 + 498 * 1.4629) / 1710;
    this.behind(land, {
      wide,
      far: FAR,
      shift: upright ? -4.5 : -3,
      line,
      high: 0.35,
      middle: {
        land: sky,
        head: `uniform float hour;${LIGHT}
float star(vec2 p,float s){vec2 q=p*s,i=floor(q),f=fract(q)-.5;float r=rnd(i+7.),o=rnd(i+31.);
vec2 d=f-(vec2(rnd(i+3.),rnd(i+5.))-.5)*.7;return step(.86,r)*smoothstep(.11*(.4+o),.0,length(d))*(.55+.45*sin(time*(1.+o*2.)+o*40.));}`,
        code: `float h=mod(hour,24.),d=day(h),n=nightly(h),low=lowly(h);
vec2 m=vec2((v.x-.5)*${wide.toFixed(1)}+${(upright ? -4.5 : -3).toFixed(1)},(v.y-${(1 - line).toFixed(4)})*${((wide * 1710) / 2048).toFixed(2)});
float up=clamp(m.y/${upright ? "15." : "17."},0.,1.);
vec3 top=mix(vec3(.20,.47,.78),vec3(.035,.05,.16),n);top=mix(top,vec3(.34,.34,.60),low*.75);
vec3 foot=mix(vec3(.74,.88,.93),vec3(.12,.17,.37),n);foot=mix(foot,h<12.?vec3(1.,.76,.55):vec3(1.,.57,.34),low*.92);
vec3 s=mix(foot,top,pow(up,.72));
// The sun goes from the right, where the east is on the map, over to the left. The moon is where the sun isn't.
float a=(h-6.)*.2617994;
vec2 sun=vec2(cos(a)*${aside.toFixed(1)},${rim.toFixed(1)}+sin(a)*${high.toFixed(1)});
float r=length(m-sun),moonly=length(m-vec2(-cos(a)*${(aside * 0.62).toFixed(1)},${rim.toFixed(1)}-sin(a)*${(high * 0.85).toFixed(1)}));
s+=mix(vec3(.55,.45,.25),vec3(1.,.42,.12),low)*(1.-n)*(exp(-r*.32)*.55+exp(-r*1.3)*.5);
vec4 look=texture2D(land,v);float cloud=look.b*smoothstep(.15,.65,look.b);
s+=vec3(.85,.9,1.)*n*(star(m,1.1)+star(m+40.,2.3)*.7)*smoothstep(.5,3.,m.y)*(1.-cloud);
s=mix(s,vec3(.96,.94,.84),smoothstep(.82,.74,moonly)*n);s+=vec3(.35,.4,.6)*n*exp(-moonly*.7)*.5;
s=mix(s,mix(vec3(1.,.97,.85),vec3(1.,.80,.50),low),smoothstep(1.02,.92,r)*(1.-n));
vec3 lit=mix(vec3(1.,.985,.95),vec3(.30,.35,.56),n);lit=mix(lit,vec3(1.,.74,.58),low*.8);
s=mix(s,lit*(.62+.42*look.r),cloud*.92);
c=s;all*=over(h)*(1.-.10*low);all=mix(all,foot*mix(.9,.55,n),smoothstep(.34,.0,abs(v.y-${(1 - line + 0.045).toFixed(4)})*6.)*.28);`,
        uniforms: { hour: this.#hour },
      },
    });
    this.group.add(this.#plain(grass));
    const [boulder, rock, block, stone] = [
      [350, 2, 346, 182],
      [702, 2, 258, 98],
      [702, 110, 150, 93],
      [860, 110, 120, 51],
    ] as const;
    this.stand(
      things,
      [
        { cut: boulder, x: -7.6, z: -5.2, wide: 2.4 },
        { cut: block, x: -5.6, z: -3.4, wide: 0.9 },
        { cut: rock, x: 6.8, z: -6.6, wide: 2.3, back: true },
        { cut: stone, x: 5.3, z: -2.6, wide: 0.8 },
        { cut: stone, x: -4.2, z: -8.6, wide: 1 },
        { cut: boulder, x: 11.4, z: -8.5, wide: 3.2, back: true },
        { cut: block, x: 7.9, z: 2.3, wide: 1.1 },
        { cut: rock, x: -8.6, z: 0.9, wide: 2 },
      ],
      height,
      {
        head: `uniform float hour;${LIGHT}`,
        code: "c.rgb*=over(mod(hour,24.));",
        uniforms: { hour: this.#hour },
      },
    );
  }
  #plain(grass: T.Texture) {
    const deep = FAR + FRONT;
    const g = new T.PlaneGeometry(SIDE * 2, deep, 60, 44)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, FRONT - deep / 2);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) - 0.01);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        uniforms: { t: { value: grass }, hour: this.#hour },
        vertexShader:
          "varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p,n;uniform sampler2D t;uniform float hour;${NOISE}${LIGHT}
void main(){vec2 q=p.xz;float n1=soft(q*.45+3.),n2=soft(q*1.7),n3=soft(q*6.5);
vec3 a=texture2D(t,q/vec2(6.4,7.2)).rgb,b=texture2D(t,vec2(q.y*.8+q.x*.35,q.x*.8-q.y*.35)/4.9+.37).rgb;
vec3 c=mix(a,b,smoothstep(.35,.65,n1+(n3-.5)*.3));c*=.9+.24*soft(q*.28+9.);
float green=smoothstep(.55,.8,soft(q*.3+30.)+(n2-.5)*.3);c=mix(c,c*vec3(.80,1.02,.72),green*.7);
vec3 earth=vec3(.66,.46,.29)*(.74+.42*n3)*(.82+.34*n2);
float way=abs(q.x+4.6-1.2*sin(q.y*.3)+.04*q.y)-.42+(n2-.5)*.5+(n3-.5)*.22;
float bare=max(1.-smoothstep(-.02,.07,way),smoothstep(.77,.81,soft(q*.62+40.)+(n3-.5)*.16)*step(4.2,abs(q.x)+max(0.,-q.y-4.)));
c=mix(c,earth,bare);
float light=dot(normalize(n),normalize(vec3(-.55,.72,.42)));c*=mix(vec3(.66,.66,.80),vec3(1.1,1.06,.96),smoothstep(.42,.84,light));
float end=${(FAR + MIDST).toFixed(1)}-length(vec2(q.x,q.y-${MIDST.toFixed(1)}));
c=mix(c,vec3(.84,.66,.36)*(.88+.24*n2),smoothstep(20.,6.,end)*.55);
c*=over(mod(hour,24.));
gl_FragColor=vec4(c,smoothstep(1.,13.,end+(n1-.5)*4.));}`,
      }),
    );
    m.renderOrder = -1;
    return m;
  }
  protected moves(dt: number) {
    const k = this.calm || this.#new ? 1 : 1 - Math.exp(-dt * 2.6);
    this.#new = false;
    // The shortest way round, and never back through a whole day.
    const far = ((((this.hour - this.#hour.value) % 24) + 36) % 24) - 12;
    this.#hour.value += far * k;
  }
}
