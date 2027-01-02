import * as T from "three";

type Point = readonly [number, number, number];
/** The moon, up between the roofs and the clock tower. */
const MOON: Point = [-94.5, 119, -256.5];
/** Somebody lit a candle in these windows: where its flame is. */
const CANDLES: readonly Point[] = [
  [-7.05, 8.6, -2.46],
  [-7.05, 14.6, -4.95],
  [-7.6, 12.2, -12.1],
  [-7.35, 9, -9.25],
  [-6.6, 5.5, -42.5],
  [-2.3, 8.7, -38.7],
  [7.05, 5.6, -5.2],
  [7.05, 5.5, -2.2],
  [6.85, 8.85, -12.35],
  [5.05, 12.5, -24.2],
  [7.05, 8.95, -7.9],
];

/** What gives light while there is no power: the moon, and a few candles. */
export class Night {
  readonly light: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u = { h: { value: 1 }, time: { value: 0 }, dark: { value: 1 } };

  constructor() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([...MOON, ...CANDLES.flat()], 3));
    // How wide each is with the light around it, in metres, and when it flickers.
    g.setAttribute(
      "of",
      new T.Float32BufferAttribute([62, 0, ...CANDLES.flatMap((_, i) => [2.3, 1 + i * 1.7])], 2),
    );
    this.light = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: this.#u,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader:
          "uniform float h;attribute vec2 of;varying float s;void main(){s=of.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(h*projectionMatrix[1][1]*of.x*.5/max(.1,-p.z),h);p.z+=of.y>0.?.25:0.;gl_Position=projectionMatrix*p;}",
        fragmentShader: `precision highp float;uniform float time,dark;varying float s;
float ha(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+1.),f.x),f.y);}
void main(){vec2 q=(gl_PointCoord-.5)*2.;q.y=-q.y;float r=length(q);if(s<.5){
// The moon: a pale disc with its dark seas, drawn with a brush, and a cold light around it.
vec2 m=q/.30;float d=length(m),w=fwidth(d),sea=smoothstep(.46,.60,no(m*1.7+3.)*.65+no(m*4.3)*.35);vec3 c=mix(vec3(.97,.97,.90),vec3(.70,.74,.82),sea*.75);c*=mix(1.,.82,smoothstep(.62,1.,d+m.x*.15));c*=.93+.07*no(m*11.);
float a=smoothstep(1.+w,1.-w,d),glow=pow(max(0.,1.-r),2.2);gl_FragColor=vec4(mix(vec3(.36,.47,.80)*glow*.55*mix(.3,1.,dark),c*mix(vec3(.66,.71,.82),vec3(1.),dark),a),a);
}else{
float t=time*5.+s*9.,f=.86+.09*sin(t)+.05*sin(t*2.7);vec2 p=q*1.15;p.x+=.006*sin(t*1.3)*step(0.,p.y);
float e=length(vec2(p.x/(.048*(1.-.75*clamp(p.y/.2,0.,1.))),(p.y-.06)/.15)),flame=smoothstep(1.15,.75,e);vec2 k=abs(p-vec2(0.,-.20))-vec2(.032,.11);float wax=step(max(k.x,k.y),0.);
float pool=pow(max(0.,1.-r),2.)*f;vec3 c=vec3(1.,.55,.18)*pool*.62;c=mix(c,vec3(.80,.66,.46),wax);c=mix(c,mix(vec3(1.,.62,.16),vec3(1.,.96,.74),smoothstep(.85,.25,e)),flame);gl_FragColor=vec4(c,max(wax,flame))*dark;}}`,
      }),
    );
    this.light.frustumCulled = false;
    this.light.renderOrder = 3;
  }
  /** `dark`: 1 without power, and 0 when the street is light again. */
  step(dt: number, dark: number, high: number) {
    this.#u.time.value = (this.#u.time.value + dt) % 1000;
    this.#u.dark.value = dark;
    this.#u.h.value = high;
  }
  dispose() {
    this.light.geometry.dispose();
    this.light.material.dispose();
  }
}
