/** Texture recipes for the Frost Caverns. Each defines `surface(uv, color, height, rough)`. */

/** Slate that has been frozen for centuries: dark plates, white frost in every crack. */
export const SLATE_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*6.,6.,3.,5),fbm(uv*6.,6.,9.,5));
  vec3 big=cells(uv*4.+warp*.5,4.,.92,1.);
  vec3 small=cells(uv*11.+warp*.8,11.,.92,2.);
  float f=fbm(uv*8.,8.,12.,6), f2=fbm(uv*52.,52.,13.,4);
  float crackB=smoothstep(.0,.055,big.y+f2*.05), crackS=mix(1.,smoothstep(.0,.06,small.y+f2*.06),smoothstep(-.05,.2,fbm(uv*5.,5.,31.,3)));
  float plate=.5+(big.z-.5)*.24+(small.z-.5)*.12;
  h=(plate+f*.3+f2*.09)*mix(.66,1.,crackB)*mix(.86,1.,crackS);
  float tone=.07+big.z*.03+small.z*.014+f*.055+f2*.03;
  c=vec3(tone*.82,tone*.98,tone*1.18);
  c=mix(c,vec3(.05,.085,.11),smoothstep(.0,.35,fbm(uv*3.,3.,27.,4))*.7);
  /* Frost grows like feathers out of the cracks. */
  float ferns=fbm(vec2(uv.x*60.+warp.x*22.,uv.y*18.+warp.y*22.),vec2(60.,18.),7.,4)+fbm(vec2(uv.x*20.+warp.y*22.,uv.y*64.+warp.x*22.),vec2(20.,64.),17.,4);
  float rime=smoothstep(.2,.0,big.y)*.9+smoothstep(.12,.0,small.y)*.5+smoothstep(.05,.5,fbm(uv*4.,4.,21.,5))*.6;
  rime=clamp(rime*(.55+ferns*1.1),0.,1.);
  c=mix(c,vec3(.27,.34,.4),rime*.62);
  h+=rime*.05;
  r=mix(.72-f*.2,.9,rime);
}`;

/** Old snow: wind has pressed it into flat waves, the crust has broken here and there. */
export const SNOW_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*4.,4.,3.,4),fbm(uv*4.,4.,8.,4));
  float waves=sin((uv.y*9.+warp.x*2.6+uv.x)*6.2831853)*.5+.5;
  float soft=fbm(uv*7.+warp*.8,7.,5.,5), fine=fbm(uv*70.,70.,6.,3), clumps=fbm(uv*24.,24.,16.,4);
  vec3 k=cells(uv*9.+warp*.9,9.,.95,4.);
  float crust=smoothstep(.02,.3,fbm(uv*5.,5.,41.,4)), edge=smoothstep(.0,.05,k.y);
  h=.5+waves*.12+soft*.3+clumps*.1+fine*.04+crust*(k.z-.5)*.12-crust*(1.-edge)*.1;
  float t=clamp(.5+soft*.9+waves*.18+fine*.3,0.,1.);
  c=mix(vec3(.13,.19,.28),vec3(.31,.37,.44),t)*mix(1.,.72,crust*(1.-edge));
  r=.93-crust*edge*.2;
}`;

/** Clear ice, seen in layers. Colour holds the clouds in it, height the cracks. */
export const LAKE_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*3.,3.,3.,4),fbm(uv*3.,3.,9.,4));
  // Long cracks that are nearly straight, and broken off here and there. Bent ones would look like water.
  vec3 k=cells(uv*2.+warp*.24,2.,1.,1.), k2=cells(uv*7.+warp*.5,7.,1.,2.);
  float f=fbm(uv*26.,26.,5.,3);
  float some=smoothstep(.06,.3,fbm(uv*3.,3.,31.,3)), most=smoothstep(-.16,.06,fbm(uv*4.,4.,37.,3));
  float line=smoothstep(.014,.0,k.y+f*.012)*most, fan=smoothstep(.1,.0,k.y)*smoothstep(.1,.45,fbm(uv*vec2(46.,46.),46.,12.,3)+.2)*most;
  float thin=smoothstep(.016,.0,k2.y+f*.02)*some;
  float cloud=smoothstep(-.1,.5,fbm(uv*5.+warp,5.,15.,5));
  vec3 b=cells(uv*30.+warp*3.,30.,.9,6.);
  float bubbles=step(.78,fract(b.z*7.3))*smoothstep(.2,.12,b.x)*smoothstep(.05,.35,fbm(uv*6.,6.,51.,3));
  h=clamp(line+thin*.55+fan*.24+bubbles*.35,0.,1.);
  c=vec3(cloud,bubbles,fbm(uv*9.,9.,61.,5)*.5+.5);
  r=.08+cloud*.1+line*.3;
}`;

/** Walls of blue ice: tall broken faces with white veins, and dirt that froze in with them. */
export const GLACIER_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*4.,4.,3.,5),fbm(uv*4.,4.,8.,5));
  vec3 k=cells(uv*5.+vec2(warp.x*.3,warp.y*.8),5.,.95,4.);
  vec3 k2=cells(uv*12.+warp*.9,12.,.95,5.);
  float f=fbm(uv*9.,9.,9.,6), f2=fbm(uv*50.,50.,10.,3);
  float bands=fbm(vec2(uv.x*2.+warp.x,uv.y*11.+warp.y*2.4),vec2(2.,11.),2.,4);
  float crack=smoothstep(.0,.05,k.y+f2*.04), crack2=smoothstep(.0,.04,k2.y+f2*.05);
  h=(.5+(k.z-.5)*.34+(k2.z-.5)*.14+f*.26+bands*.16)*mix(.62,1.,crack)*mix(.88,1.,crack2);
  float thick=clamp(.45+(k.z-.5)*.6+f*.6+bands*.7,0.,1.);
  c=mix(vec3(.018,.05,.085),vec3(.08,.2,.29),thick);
  c=mix(c,vec3(.26,.4,.48),(1.-crack)*.55+(1.-crack2)*.2);
  c=mix(c,vec3(.045,.05,.055),smoothstep(.16,.42,bands+f*.3)*.7);
  float rime=smoothstep(.1,.5,fbm(uv*5.,5.,33.,5)+f2*.2);
  c=mix(c,vec3(.3,.37,.43),rime*.5);
  r=mix(.24+f*.2,.85,rime);
}`;
