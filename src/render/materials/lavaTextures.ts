/** Texture recipes for the Lava Chambers. Each defines `surface(uv, color, height, rough)`. */

/** Basalt from above: the heads of columns, side by side like a honeycomb, each one broken off at its own height. */
export const BASALT_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*5.,5.,3.,4),fbm(uv*5.,5.,9.,4));
  vec3 k=cells(uv*8.+warp*.34,8.,.52,1.);
  float f=fbm(uv*11.,11.,12.,6), f2=fbm(uv*56.,56.,13.,4), pits=smoothstep(.16,.4,fbm(uv*40.,40.,15.,3));
  float gap=smoothstep(.0,.075,k.y+f2*.03), lip=smoothstep(.05,.2,k.y);
  vec3 chips=cells(uv*24.+warp*1.4,24.,.95,5.);
  float chipped=smoothstep(.12,.32,fbm(uv*6.,6.,31.,4));
  float dish=smoothstep(.0,.55,k.x);
  h=(.5+(k.z-.5)*.36+f*.16+f2*.07-pits*.05-(1.-dish)*.04+(chips.z-.5)*.12*chipped)*mix(.5,1.,gap);
  float tone=.043+(k.z-.5)*.02+f*.028+f2*.02+(chips.z-.5)*.012*chipped;
  c=vec3(tone*1.02,tone*.98,tone*1.0);
  c=mix(c,vec3(.075,.046,.034)*(.8+f),smoothstep(.02,.36,fbm(uv*4.,4.,21.,5)+f2*.14)*.55);
  c=mix(c,vec3(.03,.032,.038),smoothstep(.05,.3,fbm(uv*3.,3.,27.,4))*.6);
  c*=mix(.38,1.,gap)*mix(.86,1.12,lip)*(1.-pits*.3);
  r=.74-f*.2+pits*.1;
}`;

/** Ash that has fallen for a thousand years: soft waves, and small coals that went out in it. */
export const ASH_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*4.,4.,3.,4),fbm(uv*4.,4.,8.,4));
  float waves=sin((uv.x*7.+uv.y*3.+warp.x*2.4)*6.2831853)*.5+.5;
  float soft=fbm(uv*7.+warp*.7,7.,5.,5), fine=fbm(uv*80.,80.,6.,3), flakes=fbm(uv*30.,30.,16.,4);
  vec3 k=cells(uv*26.+warp*1.2,26.,.95,4.);
  float coal=step(.84,fract(k.z*7.31))*sqrt(max(0.,1.-pow(k.x/(.12+.22*fract(k.z*3.7)),2.)));
  h=max(.42+waves*.1+soft*.3+flakes*.1+fine*.05,coal*.2+.46*step(.01,coal));
  float t=clamp(.5+soft*.8+waves*.16+flakes*.35+fine*.3,0.,1.);
  c=mix(vec3(.026,.0235,.024),vec3(.08,.074,.073),t);
  c=mix(c,vec3(.016,.014,.014)*(.7+fract(k.z*5.1)),step(.01,coal)*smoothstep(-.02,.06,h-.44));
  r=.97;
}`;

/**
 * Melted rock. Colour holds how thick the crust is, how the melt below it is stirred, and small wrinkles;
 * the height is high on the plates and low in the cracks between them.
 */
export const LAVA_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*3.,3.,3.,5),fbm(uv*3.,3.,9.,5));
  vec3 big=cells(uv*4.+warp*.75,4.,1.,1.), small=cells(uv*11.+warp*1.6,11.,1.,2.);
  float f=fbm(uv*8.+warp,8.,12.,6), f2=fbm(uv*40.,40.,13.,4);
  float rope=sin((uv.x*17.+warp.x*9.+uv.y*5.+warp.y*7.)*6.2831853)*.5+.5;
  float crack=smoothstep(.0,.15,big.y+f*.08), crack2=smoothstep(.0,.09,small.y+f2*.05);
  float open=smoothstep(-.2,.24,fbm(uv*3.,3.,31.,4));
  float crust=clamp(crack*mix(.5,1.,crack2)*(.72+f*.7)+(big.z-.5)*.3,0.,1.)*mix(.35,1.,open);
  float stir=clamp(.5+fbm(uv*5.+warp*1.7,5.,41.,6)*1.1,0.,1.);
  h=clamp(crust*.8+rope*.12*crust+f2*.06,0.,1.);
  c=vec3(crust,stir,clamp(.5+f*.6+f2*.4+rope*.16-.08,0.,1.));
  r=1.-crack;
}`;

/** The side of basalt: tall flutes with sharp edges, cracks across them, rust in the joints. */
export const COLUMN_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*3.,3.,3.,3),fbm(uv*4.,4.,8.,4));
  float lane=uv.x*4.+warp.x*.05, i=floor(lane), f0=fract(lane);
  float id=hash1(vec3(mod(i,4.),3.,7.)), id2=hash1(vec3(mod(i,4.),9.,2.));
  float edge=smoothstep(.0,.045,min(f0,1.-f0));
  float across=uv.y*(3.+floor(id2*3.))+id*7.+warp.y*.2, j=floor(across), g0=fract(across);
  float chip=fbm(uv*30.,30.,14.,3);
  float joint=smoothstep(.0,.05,min(g0,1.-g0)+chip*.04);
  joint=mix(1.,joint,step(.3,hash1(vec3(mod(i,4.),j,4.))));
  float f=fbm(uv*9.,9.,9.,6), f2=fbm(uv*52.,52.,10.,3);
  float tilt=(f0-.5)*(id-.5)*.5;
  h=(.5+tilt+(id-.5)*.12+(hash1(vec3(mod(i,4.),j,9.))-.5)*.16+f*.22+f2*.08+chip*.05)*mix(.6,1.,edge)*mix(.72,1.,joint);
  float tone=.04+(id-.5)*.014+f*.024+f2*.016+(hash1(vec3(mod(i,4.),j,2.))-.5)*.012;
  c=vec3(tone*.99,tone*.98,tone*1.06);
  c=mix(c,vec3(.06,.036,.028)*(.8+f),smoothstep(.08,.4,fbm(uv*4.,4.,30.,4)+chip*.2)*.4);
  c*=mix(.4,1.,edge)*mix(.55,1.,joint);
  r=.78-f*.22;
}`;
