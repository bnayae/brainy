/**
 * The paintings of the town are made for an evening in soft light. The drawing that the owners chose for this street has a fine dark
 * pen and a violet night, so both are made here out of the same paintings, and nothing more is downloaded.
 */

/**
 * Seen from so near that one dot of the painting covers several of the screen, a painting smears. Here every edge in it is pulled
 * together again (each dot looks a little further away from the edge that it lies at), so an edge stays an edge, as ink does. Then what
 * is darker than what lies around it gets darker, and the painting is a little crisper.
 */
export const pen = (shader: string) =>
  shader.replace(
    "vec4 t=texture2D(map,vU);",
    `vec4 t=texture2D(map,vU,-.7);vec3 soft=texture2D(map,vU,1.9).rgb;{vec2 dots=vec2(textureSize(map,0)),ax=dFdx(vU)*dots,ay=dFdy(vU)*dots;
float near=smoothstep(1.3,.55,sqrt(min(dot(ax,ax),dot(ay,ay))));if(near>.01&&plain<.5){vec2 e=1./dots;const vec3 W=vec3(.3,.59,.11);
float l=dot(textureLod(map,vU,0.).rgb,W),r=dot(textureLod(map,vU+e*vec2(.87,-.5),0.).rgb,W),m=dot(textureLod(map,vU+e*vec2(-.87,-.5),0.).rgb,W),u=dot(textureLod(map,vU+vec2(0.,e.y),0.).rgb,W);
vec2 g=vec2(.577*(r-m),.667*u-.333*(r+m));t=texture2D(map,vU-e*g/(length(g)+.006)*clamp((r+m+u-3.*l)*18.,-1.,1.)*.85*near,-.7);}
float d=dot(t.rgb-soft,vec3(.3,.59,.11));
t.rgb=clamp(t.rgb+(t.rgb-soft)*.75,0.,1.)*mix(1.,.42,smoothstep(.025,.13,-d));}`,
  );

/** The sky that was painted for this street (design/2027-01-02-electric-street/sky.py), and over it the grain of the paper. */
export const evening = (shader: string) =>
  shader.replace(
    /void main\(\)\{.*$/,
    `void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)/3.14159265,e=degrees(asin(n.y));
vec3 c=texture2D(map,vec2(a+.5,clamp((e+4.)/68.,.002,.998)),-.6).rgb;
vec2 p=floor(gl_FragCoord.xy);float g=fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(p,vec2(39.346,11.135)))*24634.6345)-1.;
gl_FragColor=vec4(c*(1.+g*.13),1.);}`,
  );
