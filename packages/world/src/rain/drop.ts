import * as T from "three";

/** One drop of water, as round and clear as a real one: the sky is in its upper half, and the field upside down below. */
export function drop() {
  const side: T.Vector2[] = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI;
    // Round below, and a point on top.
    const r = Math.sin(a) * Math.sin(a / 2) ** 1.25;
    side.push(new T.Vector2(Math.max(0, r) * 1.06, -Math.cos(Math.PI - a) * 1.2));
  }
  const g = new T.LatheGeometry(side, 36);
  const u = { show: { value: 0 }, dark: { value: new T.Color("#0b4f86") } };
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: u,
      vertexShader:
        "varying vec3 n,e,p;void main(){p=position;vec4 w=modelMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: `varying vec3 n,e,p;uniform float show;uniform vec3 dark;
 void main(){vec3 N=normalize(n),E=normalize(e);float f=1.-max(0.,dot(N,E));vec3 r=refract(-E,N,.75);
  vec3 sky=mix(vec3(.62,.83,.97),vec3(.13,.43,.80),smoothstep(-.1,.9,-r.y)),land=mix(vec3(.25,.47,.28),vec3(.46,.56,.36),smoothstep(0.,.8,r.y));
  vec3 c=mix(sky,land,smoothstep(.02,.22,r.y)*.55);c=mix(c,vec3(.33,.68,.95),.42);c=mix(c,dark,pow(f,2.2)*.80);
  c+=vec3(.50,.72,.80)*pow(max(0.,dot(r,normalize(vec3(.35,-.25,-.9)))),7.)*.5;
  float sun=pow(max(0.,dot(reflect(-E,N),normalize(vec3(-.50,.62,.60)))),60.);c+=vec3(1.)*sun*1.3;
  gl_FragColor=vec4(c,show*mix(.90,1.,f));}`,
    }),
  );
  mesh.renderOrder = 6;
  mesh.visible = false;
  /** Where it fell: the wet ground, and a ring that runs from there. */
  const ring = { value: 0 };
  const wet = { value: 0 };
  const spot = new T.Mesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ring, wet },
      vertexShader:
        "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 q;uniform float ring,wet;void main(){float r=length(q),a=smoothstep(.62,.2,r)*.5*wet,l=smoothstep(.05,0.,abs(r-ring*.95))*(1.-ring)*step(.01,ring);gl_FragColor=vec4(mix(vec3(.10,.06,.03),vec3(.9,.97,1.),l/max(.001,l+a)),max(a,l*.9));}`,
    }),
  );
  spot.renderOrder = 2;
  spot.visible = false;
  return { mesh, u, spot, ring, wet };
}
