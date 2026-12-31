/** Flat light in steps, as in a cartoon. */
export const shade = /* glsl */ `
vec3 toon(vec3 c, vec3 n, vec3 v, float inked, float deep){
  float l = dot(n, normalize(vec3(-.45,.8,.55)));
  if(inked>.5){ float s = smoothstep(-.02,.02,l+.05); return mix(vec3(.62),vec3(1.),s); }
  float a = smoothstep(-.12,-.06,l), b = smoothstep(.55,.62,l);
  vec3 dark = c*c*.55+c*.12, light = mix(c, vec3(1.), .26);
  vec3 o = mix(mix(dark, c, a), light, b);
  float rim = pow(1.-max(0.,dot(n,v)), 2.6);
  return o + (c*.7+.3)*smoothstep(.35,.6,rim)*.75;
}`;
