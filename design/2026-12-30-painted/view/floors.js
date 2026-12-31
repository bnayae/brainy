// How each floor is painted: from a place `u` on the ground, in metres, to its colour `c`. Written for the graphics card.
// The page of an area draws with it, and packages/world/model/town.mjs puts it into the file of a place in the app.
const f = (v) => (Number.isInteger(v) ? `${v}.` : `${v}`),
  V = (a) => `vec${a.length}(${a.map(f).join(",")})`;
const LAID = (F) => ({
  table: () =>
    `vec3 c=texture2D(map,u/${f(F.tile)}).rgb;vec2 q=(u-${V([F.x, F.z])})/${f(F.w)};if(abs(q.x)<.5&&abs(q.y)<.5){c=texture2D(table,vec2(q.x+.5,.5-q.y)).rgb;c=pow(c,vec3(.80))*vec3(1.22,1.16,1.06);on=1.;}`,
  square: () =>
    `if(u.x>${f(F.canal[0])}&&u.x<${f(F.canal[1])}&&u.y>${f(F.canal[2])}&&u.y<${f(F.canal[3])})discard;
 vec3 c=texture2D(map,u/vec2(4.284,-3.36)).rgb;c*=.90+.16*vn(u*.21);vec2 e=u-${V([F.x, F.z])};float R=length(e);
 if(R>7.485&&R<11.015){float a=atan(e.x,e.y)*1.909859;c=textureGrad(table,vec2(a,(R-7.485)/3.53),dFdx(e)*.212,dFdy(e)*.283).rgb;on=.35;}
 if(u.x>${f(F.tram[0])}&&u.x<${f(F.tram[1])}&&u.y>${f(F.tram[2])}){c=texture2D(map,u.yx/vec2(4.284,3.36)).rgb*vec3(.60,.60,.68);float k=min(abs(u.x-${f(F.rails[0])}),abs(u.x-${f(F.rails[1])})),g=min(u.x-${f(F.tram[0])},${f(F.tram[1])}-u.x);if(g<.16)c=g<.02||g>.14?vec3(.10,.09,.13):vec3(.66,.60,.56);if(k<.085)c=vec3(.08,.08,.12);if(k<.048)c=vec3(.62,.64,.74);on=.2;}`,
  // one picture holds the three floors. Six-sided stones: every stone of the ground is one of the painted stones, so no two places repeat and there is no seam.
  // Square slabs on the raised side. And between them a court of painted shapes, whose edges stay sharp from any distance
  shapes: () => {
    const [w, h] = F.size,
      at = (x, y) => `vec2(${f(0.5 + x / w)},${f(0.5 + y / h)})`,
      side = (P) => {
        const turn = Math.sign(
          P.reduce((s, [x, y], i) => s + x * P[(i + 1) % P.length][1] - y * P[(i + 1) % P.length][0], 0),
        );
        return P.map(([x, y], i) => {
          const [a, b] = P[(i + 1) % P.length],
            l = Math.hypot(a - x, b - y) * turn;
          return `dot(u-${V([x, y])},${V([(b - y) / l, (x - a) / l])})`;
        }).reduce((a, b) => `max(${a},${b})`);
      };
    return `vec3 c;vec2 dx=dFdx(u),dy=dFdy(u),S=1./${V([w, h])};float fw=length(dx)+length(dy);dx.y=-dx.y;dy.y=-dy.y;vec2 p=vec2(u.x,-u.y);
 if(vP.y>.06){vec2 e=p/.9,i=floor(e),k=floor(vec2(hash(i),hash(i+7.))*${V(F.slabs.count)});c=textureGrad(map,${at(...F.slabs.at)}+(k*.9+fract(e)*.9)*S,dx*S,dy*S).rgb;c*=.94+.12*hash(i+3.);vec2 o=min(fract(e),1.-fract(e))*.9;c=mix(vec3(.30,.24,.22),c,.62+.38*smoothstep(0.,.016+fw,min(o.x,o.y)));if(u.y>${f(F.edge - 0.24)})c=textureGrad(map,${at(...F.paint.at)}+(vec2(fract(u.x*.25)*2.,.4+u.y*.0))*S,dx*S*.5,dy*S*.5).rgb*vec3(.93,.90,.86)*mix(.35,1.,smoothstep(0.,.014+fw,min(u.y+${f(0.24 - F.edge)},min(fract(u.x/1.2),1.-fract(u.x/1.2))*1.2)));}
 else{const vec2 r=${V([F.hex * Math.sqrt(3), F.hex * 3])};vec2 a=mod(p,r)-r*.5,b=mod(p-r*.5,r)-r*.5,g=dot(a,a)<dot(b,b)?a:b,id=floor((p-g)/r*2.+.5);float q=floor(hash(id*1.7+5.)*${f(F.stones.length)});vec2 m=${F.stones.map((o, i) => (i < F.stones.length - 1 ? `q<${f(i + 0.5)}?${at(...o)}:` : at(...o))).join("")};
 c=textureGrad(map,m+g*S,dx*S,dy*S).rgb;c*=.95+.10*hash(id+3.);g=abs(g);c=mix(vec3(.25,.20,.18),c,smoothstep(.002,.012+fw,${f(F.hex * 0.866)}-max(g.x,g.x*.5+g.y*.866)));float d=1e3,l=.8;vec3 k=vec3(1.);
 if(u.y>${f(F.court[0])}&&u.y<${f(F.court[1])}){float t;${F.fields.map(([P, col]) => `t=${side(P)};if(t<d){d=t;k=${V(col)};}`).join("")}}
 if(d<0.){vec2 e=abs(fract(p/8.)*2.-1.);vec3 w=textureGrad(map,${at(...F.paint.at)}+e*vec2(3.9,3.)*S,dx*S*.9,dy*S*.75).rgb;l=dot(w,vec3(.3,.59,.11));float worn=smoothstep(.62,.80,vn(u*.9)*.55+vn(u*3.7)*.30+vn(u*13.)*.15);c=mix(k*(.42+.72*l),c,worn*.45);c=mix(c,vec3(.95,.93,.86)*(.5+.55*l),smoothstep(-.075,-.055,d)*(1.-worn*.7));on=1.;
}
 ${F.rings.map(([x, z, r, col]) => `t2=length(u-${V([x, z])});${col ? `if(t2<${f(r)})c=${V(col)}*(.45+.7*l);` : ""}c=mix(c,vec3(.97,.95,.90)*(.5+.55*l),smoothstep(.062,.045,abs(t2-${f(r)})));`).join("")}
 ${F.marks.map(([x, z, r]) => `{vec2 o=u-${V([x, z])};float t3=max(max(dot(o,vec2(.8660,-.5)),dot(o,vec2(-.8660,-.5))),o.y)-${f(r / 2)};c=mix(c,vec3(.97,.95,.90)*(.5+.55*l),smoothstep(.05,.036,abs(t3)));}`).join("")}}`;
  },
  // warm stones on both banks of a canal. Here and there a stone is cut into equal parts, with one part in colour: halves, thirds, quarters two ways, and eighths
  cut: () => {
    const [w, h] = F.size,
      at = (x, y) => `vec2(${f(0.5 + x / w)},${f(0.5 + y / h)})`,
      [a, b] = F.seed;
    return `if(u.x>${f(F.canal[0])}&&u.x<${f(F.canal[1])}&&u.y>${f(F.canal[2])}&&u.y<${f(F.canal[3])})discard;
 vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y),i=floor(p/1.2),e=fract(p/1.2);float fw=length(dx)+length(dy);
 float t=floor(hash(i+31.)*4.);vec2 r=t<.5?e:t<1.5?vec2(e.y,1.-e.x):t<2.5?1.-e:vec2(1.-e.y,e.x);vec2 k=floor(vec2(hash(i+3.),hash(i+17.))*${V(F.warm.count)});
 vec3 c=textureGrad(map,${at(...F.warm.at)}+(k+.06+r*.88)*1.2*S,dx*S,dy*S).rgb;c*=.93+.13*hash(i+9.);vec2 o=min(e,1.-e)*1.2;float j=min(o.x,o.y);
 vec2 I=floor(p/2.4);if(hash(I+${V([a, b])})<=${f(F.share)}&&abs((I.x+.5)*2.4)>5.8){vec2 g=fract(p/2.4);float K=floor(hash(I+${V([a + 7, b + 3])})*5.),n=floor(hash(I+${V([a + 19, b + 11])})*5.),d=min(min(g.x,1.-g.x),min(g.y,1.-g.y)),A=abs(g.x-g.y)*.7071,B=abs(g.x+g.y-1.)*.7071,H=abs(g.x-.5),G=abs(g.y-.5);bool one;
  if(K<.5){d=min(d,A);one=g.y<g.x;}else if(K<1.5){d=min(d,min(abs(g.x-1./3.),abs(g.x-2./3.)));one=g.x<1./3.;}else if(K<2.5){d=min(d,min(H,G));one=g.x<.5&&g.y<.5;}else if(K<3.5){d=min(d,min(A,B));one=g.y<g.x&&g.y<1.-g.x;}else{d=min(d,min(min(A,B),min(H,G)));one=g.x<.5&&g.y<g.x;}
  c=textureGrad(map,${at(...F.pale)}+(.08+g*.84)*2.4*S,dx*S,dy*S).rgb*(.95+.10*hash(I+5.));if(one){vec3 k2=${F.colours.map((v, i) => (i < F.colours.length - 1 ? `n<${f(i + 0.5)}?${V(v)}:` : V(v))).join("")};c=k2*(.36+.74*dot(c,vec3(.3,.59,.11)));}j=d*2.4;}
 c=mix(vec3(.27,.17,.15),c,.28+.72*smoothstep(.004,.018+fw,j));c*=1.+.07*smoothstep(.05,.03,abs(j-.045))*step(fw,.05);`;
  },
  // grass, and in it a path like the vein of a leaf: one stem and pairs of branches. Along its edge runs a thin line of light
  vein: () => {
    const [w, h] = F.size,
      [cx, cz, cr] = F.court;
    return `soak=0.;vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy),d=length(u-${V([cx, cz])})-${f(cr)};
 ${F.veins.map(([a, b, c, e, r]) => `{vec2 a=${V([a, b])},s=${V([c - a, e - b])},q=u-a;float t=clamp(dot(q,s)/dot(s,s),0.,1.);{float D=length(q-s*t-vec2(0.,${f(c === a ? 0 : 1.3)}*sin(t*3.1416)*.6))-${f(r)}*(1.-.35*t*${f(c === a ? 0 : 1)}),k=clamp(.5+.5*(d-D)/1.6,0.,1.);d=mix(d,D,k)-1.6*k*(1.-k);}}`).join("")}
 d+=(vn(u*1.7)-.5)*.22;vec2 e=abs(fract(p/12.8)*2.-1.),g=abs(fract(p/12.8+.5)*2.-1.);
 vec3 c;if(d>.0){vec2 k=abs(fract(p/vec2(6.4,7.))*2.-1.);c=textureGrad(map,vec2(.5-(k.x*6.4+.4)/${f(w)},.5+(k.y-.5)*7./${f(h)}),dx*S*2.,dy*S*2.).rgb;c*=.72+.50*vn(u*.33)*vn(u*1.1+9.)*2.;c=mix(c*.55,c,smoothstep(.0,.35,d));}
 else{vec2 k=abs(fract(p/vec2(6.0,6.6))*2.-1.);c=textureGrad(map,vec2(.5+(k.x*6.0+.6)/${f(w)},.5+(k.y-.5)*6.6/${f(h)}),dx*S*2.,dy*S*2.).rgb*1.02;soak=.55*wet;}
 beam=vec3(.22,.95,.70)*(smoothstep(.055+fw,.02,abs(d-.02))*.55+smoothstep(.9,.0,abs(d))*.07);
 ${F.pools.map(([x, z, r]) => `{float q=length(u-${V([x, z])})-${f(r)}+(vn(u*1.3)-.5)*.3;if(q<.55){c=mix(textureGrad(map,vec2(.5+(1.+fract(p.x/5.)*5.)/${f(w)},.5+(fract(p.y/5.)-.5)*5./${f(h)}),dx*S,dy*S).rgb,c,smoothstep(.45,.55,q));beam*=smoothstep(.3,.6,q);}}`).join("")}`;
  },
  // five grounds that melt into each other on the way north, a path of slabs with the line of longitude in brass, and the lines that have a name
  climes: () => {
    const [w, h] = F.size;
    return `vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy),G=(${f(F.zero)}-u.y)/42.*90.,N=clamp((${f(F.zero + 4)}-u.y)/10.05+(vn(u*.5)-.5)*.42+(vn(u*2.3)-.5)*.16,0.,4.99),a=floor(N),t=smoothstep(.90,1.,N-a);
 vec2 wp=p+vec2(vn(u*.55),vn(u*.55+9.))*.5,k=abs(fract(wp/vec2(4.6,14.4))*2.-1.)*vec2(2.3,7.2)+vec2(.1,.15),k3=abs(fract((wp.yx*.9+vec2(1.3,4.1))/vec2(4.6,14.4))*2.-1.)*vec2(2.3,7.2)+vec2(.1,.15);k=mix(k,k3,step(.5,vn(u*.42+20.)+(vn(u*5.)-.5)*.35));
 vec3 c=textureGrad(map,vec2((a*2.5+k.x)*S.x,k.y*S.y),dx*S,dy*S).rgb,c2=textureGrad(map,vec2((min(a+1.,4.)*2.5+k.x)*S.x,k.y*S.y),dx*S,dy*S).rgb;c=mix(c,c2,t);c*=.92+.16*vn(u*.31);
 float d=abs(u.x)-${f(F.path)}-(vn(u*1.9)-.5)*.16;if(d<0.){vec2 m=vec2(mod(p.x+1.25,2.5),abs(fract(p.y/14.4)*2.-1.)*7.2+.15);vec3 s=textureGrad(map,vec2((12.5+clamp(m.x,.04,2.46))*S.x,m.y*S.y),dx*S,dy*S).rgb;c=mix(s,mix(s,c,.55),smoothstep(3.,4.4,N)*smoothstep(.35,.62,vn(u*.8+3.)));}else c*=.78+.22*smoothstep(.0,.22,d);
 vec3 B=vec3(.83,.62,.28);c=mix(c,B,smoothstep(.055+fw,.05,abs(u.x))*step(-1.,G)*step(G,91.));
 ${F.lines.map(([z, dash]) => `{float e=abs(u.y-(${f(z)}));${dash ? "if(fract(u.x/1.2)<.62)" : ""}c=mix(c,B,smoothstep(.055+fw,.05,e));}`).join("")}`;
  },
  // six-sided stones, each one of the painted ones. Along the middle they wear the colours of the ruler, from sour to its opposite
  hexes: () => {
    const [w, h] = F.size,
      H = F.side * Math.sqrt(3),
      trail = F.trail ?? Array.from({ length: 15 }, (_, i) => [0, i * 3 - 21]);
    return `vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy);
 const vec2 r=${V([F.side * 3, H])};vec2 a=mod(p+r*.5,r)-r*.5,b=mod(p,r)-r*.5,g=dot(a,a)<dot(b,b)?a:b,id=floor((p-g)/r*2.+.5);
 float I=floor(hash(id*1.7+5.)*13.)-6.,J=floor(hash(id*2.3+11.)*6.)-3.;vec2 m=vec2(I*${f(F.side * 1.5)},(J+.5*mod(abs(I),2.))*${f(H)});
 vec3 c=textureGrad(map,.5+(m+g*.97)*S,dx*S,dy*S).rgb;c*=.90+.18*hash(id+3.);vec2 ag=abs(g);float e=${f(H / 2)}-max(ag.y,ag.x*.866+ag.y*.5);
 vec2 at=p-g;float n=-1.,far=${f(F.ruler[0])};${trail.map(([x, y], i) => (i ? `{vec2 q=${V(trail[i - 1])},w=${V([x - trail[i - 1][0], y - trail[i - 1][1]])};float t=clamp(dot(at-q,w)/dot(w,w),0.,1.),d=length(at-q-w*t);if(d<far){far=d;n=${f(i - 1)}+t;}}` : "")).join("")}
 if(n>=0.){vec3 A=vec3(1.),B=A;float N=floor(n);${F.colours.map((v, i) => `if(N==${f(i)})A=${V(v)};if(N+1.==${f(i)})B=${V(v)};`).join("")}
 if(N>13.5)B=A;A=mix(A,B,n-N);float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(dot(A,vec3(.3,.59,.11))),A,.86)*(.34+.92*l),.80);on=.35;}
 c=mix(vec3(.30,.24,.32),c,.25+.75*smoothstep(.004,.020+fw,e));`;
  },
  // the small stones of an old street, and a painted panel laid in them
  lanes: () => {
    const [w, h] = F.size;
    return `vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y)+vec2(vn(u*.35),vn(u*.35+9.))*.5,k=abs(fract(p/${V([w * 1.9, h * 1.9])})*2.-1.);
 vec3 c=textureGrad(map,.5+(k-.5)*.95,dx*S,dy*S).rgb;c*=.84+.30*vn(u*.27);
 ${F.panels.map(([x, z, pw, ph, tw, th]) => `{vec2 e=u-${V([x, z])};if(abs(e.x)<${f(pw / 2)}&&abs(e.y)<${f(ph / 2)}){c=textureGrad(table,.5+vec2(e.x,-e.y)/${V([tw, th])},dx/${V([tw, th])},dy/${V([tw, th])}).rgb;on=1.;}}`).join("")}`;
  },
  // the wet stones of a harbour, laid like bricks, and one track in them that parts into three
  dock: () => {
    const [w, h] = F.size;
    return `if(${F.canals.map(([a, b]) => `(u.x>${f(a)}&&u.x<${f(b)})`).join("||")}){if(u.y>${f(F.ends[0])}&&u.y<${f(F.ends[1])})discard;}
 vec2 S=1./${V([w, h])},dx=dFdx(u)*vec2(1.,-1.),dy=dFdy(u)*vec2(1.,-1.),p=vec2(u.x,-u.y);float fw=length(dx)+length(dy),row=floor(p.y/.65),X=p.x/1.3+.5*mod(row,2.);vec2 id=vec2(floor(X),row),e=vec2(fract(X),fract(p.y/.65));
 float R=floor(hash(id+3.)*${f(F.stones.rows)}),C=floor(hash(id+17.)*${f(F.stones.count)});if(hash(id+29.)>.5)e=1.-e;vec2 at=vec2(${f(F.stones.at[0])}+(C+.5*mod(R+${f(F.stones.odd)},2.)+.03+e.x*.94)*1.3,${f(F.stones.at[1])}+(R+.05+e.y*.90)*.65);
 vec3 c=textureGrad(map,.5+at*S,dx*S,dy*S).rgb;c*=.86+.26*hash(id+9.);vec2 o=min(e,1.-e)*vec2(1.3,.65);float j=min(o.x,o.y);c=mix(vec3(.13,.14,.18),c,.35+.65*smoothstep(.004,.018+fw,j));
 if(u.y>${f(F.stop)}){float t=clamp((${f(F.split[0])}-u.y)/${f(F.split[0] - F.split[1])},0.,1.);t=t*t*(3.-2.*t);float r=min(min(abs(abs(u.x-(${f(F.tracks[0])})*t)-.5),abs(abs(u.x-(${f(F.tracks[1])})*t)-.5)),abs(abs(u.x-(${f(F.tracks[2])})*t)-.5));if(r<.085)c=vec3(.08,.08,.11);if(r<.045)c=vec3(.60,.63,.70);}`;
  },
});
export const floorOf = (F) => LAID(F)[F.kind]();
