/**
 * Seen from so near that one dot of a painting covers several of the screen, a painting smears. `keen` reads it in place of `texture2D`
 * there, and pulls every edge in it together again: each dot looks a little further away from the edge that it lies at, so an edge
 * stays an edge, as ink does. What is far is read as always, and so is everything on a phone that draws fewer dots.
 * @param easy When the phone is asked to draw less, and this is left out.
 * @param soft Over how many of its dots an edge of this painting is spread. One that was enlarged before it came here has 2.
 */
export const keenOf = (easy = "false", soft = 1) => `float magnified=0.;
float nearness(sampler2D s,vec2 x,vec2 y){vec2 dots=vec2(textureSize(s,0))/${soft.toFixed(1)},a=x*dots,b=y*dots;return ${easy}?0.:smoothstep(1.2,.5,sqrt(min(dot(a,a),dot(b,b))));}
vec2 pulled(sampler2D s,vec2 u,float near){vec2 e=${soft.toFixed(1)}/vec2(textureSize(s,0));const vec3 W=vec3(.3,.59,.11);
float l=dot(textureLod(s,u,0.).rgb,W),r=dot(textureLod(s,u+e*vec2(.87,-.5),0.).rgb,W),m=dot(textureLod(s,u+e*vec2(-.87,-.5),0.).rgb,W),o=dot(textureLod(s,u+vec2(0.,e.y),0.).rgb,W);
vec2 g=vec2(.577*(r-m),.667*o-.333*(r+m));return u-e*g/(length(g)+.006)*clamp((r+m+o-3.*l)*18.,-1.,1.)*.85*near;}
vec4 keen(sampler2D s,vec2 u,vec2 x,vec2 y){float n=magnified=nearness(s,x,y);if(n>.02)u=pulled(s,u,n);return n>.98?textureLod(s,u,0.):textureGrad(s,u,x,y);}
vec4 keen(sampler2D s,vec2 u){vec4 t=texture2D(s,u);float n=magnified=nearness(s,dFdx(u),dFdy(u));return n>.02?mix(t,textureLod(s,pulled(s,u,n),0.),min(1.,n*1.6)):t;}
`;
