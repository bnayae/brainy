/**
 * The paintings of the town are made for an evening in soft light. The drawing that the owners chose for this street has a fine dark
 * pen and a violet night, so both are made here out of the same paintings, and nothing more is downloaded.
 */

/** What is darker than what lies around it gets darker, and the painting is a little crisper. */
export const pen = (shader: string) =>
  shader.replace(
    "vec4 t=texture2D(map,vU);",
    `vec4 t=texture2D(map,vU,-.7);{vec3 soft=texture2D(map,vU,1.9).rgb;float d=dot(t.rgb-soft,vec3(.3,.59,.11));
t.rgb=clamp(t.rgb+(t.rgb-soft)*.75,0.,1.)*mix(1.,.42,smoothstep(.025,.13,-d));}`,
  );

/** The sky that was painted for this street (design/2027-01-02-electric-street/sky.py), and over it the grain of the paper. */
export const evening = (shader: string) =>
  shader.replace(
    /void main\(\)\{.*$/,
    `void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)/3.14159265,e=degrees(asin(n.y));
vec3 c=texture2D(map,vec2(a+.5,clamp((e+4.)/68.,.002,.998)),-.6).rgb;
vec2 p=floor(gl_FragCoord.xy);float g=fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))+fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-1.;
gl_FragColor=vec4(c*(1.+g*.13),1.);}`,
  );
