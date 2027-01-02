import * as T from "three";

// Tongues of fire, in three flat tones with torn edges, as they are painted. They always look at whoever sees them.
const vertexShader =
  "varying vec2 v;void main(){v=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*p;}";
const fragmentShader = `uniform float time;varying vec2 v;
float luck(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(luck(i),luck(i+vec2(1,0)),f.x),mix(luck(i+vec2(0,1)),luck(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vec2(v.x*2.-1.,v.y);p.x+=.3*p.y*(soft(vec2(p.y*3.-time*2.4,time*.7))-.5)*2.;
 float n=soft(vec2(p.x*3.2,p.y*2.6-time*2.9))*.6+soft(vec2(p.x*7.,p.y*5.-time*4.3))*.4,wide=.82*sqrt(max(0.,1.-p.y))*(.35+.65*smoothstep(0.,.3,p.y));
 float f=1.-abs(p.x)/max(.02,wide)-p.y*.55+(n-.5)*1.25;if(f<.06)discard;
 vec3 c=f>.72?vec3(1.,.93,.62):f>.4?vec3(1.,.66,.16):vec3(.94,.3,.07);
 gl_FragColor=vec4(c,smoothstep(.06,.12,f)*smoothstep(0.,.08,v.y));
}`;

/** A small fire. One unit high, and it stands on nought. */
export class Flame {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  constructor(order: number) {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: { value: 0 } },
        vertexShader,
        fragmentShader,
      }),
    );
    this.mesh.renderOrder = order;
  }
  step(time: number) {
    this.mesh.material.uniforms.time = { value: time };
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
