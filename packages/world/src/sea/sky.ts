import * as T from "three";

/** The evening sky over all of this sea. It goes with the camera. */
export function skyOf(picture: T.Texture) {
  const m = new T.Mesh(
    new T.SphereGeometry(390, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { picture: { value: picture } },
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}",
      // All around it is the same painting twice, each time turned over, so that it has no seam.
      fragmentShader: `uniform sampler2D picture;varying vec3 d;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)*.46+.5,y=asin(n.y);a=abs(mod(a+1.,2.)-1.);vec3 c=textureGrad(picture,vec2(clamp(a,.002,.998),clamp(y*.92,0.,1.)*.715+.285),vec2(.001,0.),vec2(0.,.001)).rgb;gl_FragColor=vec4(c*mix(vec3(1.04,.98,.98),vec3(.42,.44,.62),smoothstep(.05,1.,y)),1.);}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -9;
  return m;
}
