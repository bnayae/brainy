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

/** The same sky later in the evening: dark violet, with darker clouds, and pink only low over the roofs. */
export const evening = (shader: string) =>
  shader.replace(
    /gl_FragColor=.*$/,
    `{float l=dot(c,vec3(.3,.59,.11)),hi=max(c.r,max(c.g,c.b)),grey=1.-smoothstep(.40,.72,(hi-min(c.r,min(c.g,c.b)))/max(hi,.01));
vec3 k=mix(vec3(.88,.50,.52),vec3(.74,.45,.54),smoothstep(7.,14.,e));k=mix(k,vec3(.48,.39,.56),smoothstep(12.,21.,e));k=mix(k,vec3(.32,.31,.52),smoothstep(19.,31.,e));k=mix(k,vec3(.185,.20,.40),smoothstep(28.,46.,e));k=mix(k,vec3(.12,.125,.28),smoothstep(44.,66.,e));
float cloud=grey*smoothstep(7.,13.,e),rim=smoothstep(.02,.20,c.r-c.b+.06)*cloud*smoothstep(44.,20.,e);
vec3 s2=k*(.90+.45*(l-.35));s2=mix(s2,k*vec3(.50,.47,.56)+vec3(.015,.012,.03),cloud*.95);s2=mix(s2,mix(k,vec3(.66,.38,.45),.5),rim*.5);
gl_FragColor=vec4(mix(c*vec3(.62,.50,.62),s2,smoothstep(3.,8.,e)),1.);}}`,
  );
