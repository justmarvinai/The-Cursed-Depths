/** Texture recipes for the mine. Each defines `surface(uv, color, height, rough)`. */

/** Broken rock floor: plates of different size and height, split by uneven cracks. */
export const FLOOR_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*6.,6.,3.,5),fbm(uv*6.,6.,9.,5));
  vec3 big=cells(uv*5.+warp*.42,5.,.9,1.);
  vec3 small=cells(uv*13.+warp*.7,13.,.9,2.);
  float f=fbm(uv*9.,9.,12.,6), f2=fbm(uv*44.,44.,13.,4), pits=smoothstep(.2,.42,fbm(uv*26.,26.,15.,3));
  float openB=smoothstep(-.22,.12,fbm(uv*6.,6.,44.,3)), openS=smoothstep(.04,.26,fbm(uv*4.,4.,31.,3));
  float crackB=1.-(1.-smoothstep(.0,.05,big.y+f2*.05))*openB;
  float crackS=1.-(1.-smoothstep(.0,.05,small.y+f2*.06))*openS*.8;
  float plate=.5+(big.z-.5)*.2+(small.z-.5)*.12*openS;
  h=(plate+f*.34+f2*.1-pits*.06)*mix(.62,1.,crackB)*mix(.84,1.,crackS);
  float tone=.088+big.z*.022+small.z*.018*openS+f*.075+f2*.045;
  c=vec3(tone*1.04,tone*.97,tone*.93);
  float dirt=smoothstep(-.12,.34,fbm(uv*4.,4.,21.,5)+f2*.12);
  c=mix(c,vec3(.098,.07,.05)*(.75+f*.9+f2*.5),dirt*.72);
  c=mix(c,vec3(.05,.056,.064),smoothstep(.06,.34,fbm(uv*3.,3.,27.,4))*.55);
  c*=mix(.6,1.,crackB)*mix(.8,1.,crackS)*(1.-pits*.3);
  r=.88-f*.24-smoothstep(.1,.3,f)*.1+dirt*.06;
}`;

/** Trodden dirt with pebbles of several sizes. */
export const GRAVEL_GLSL = /* glsl */ `
float dome(vec2 uv, float n, float seed, out float id){
  vec2 w=uv*n+vec2(fbm(uv*n*2.,n*2.,seed+3.,2),fbm(uv*n*2.,n*2.,seed+6.,2))*.42;
  vec3 k=cells(w,n,.9,seed); id=k.z; float keep=step(.5,fract(k.z*7.31)); float size=.2+.26*fract(k.z*3.7);
  return keep*sqrt(max(0.,1.-pow(k.x/size,2.)));
}
void surface(vec2 uv, out vec3 c, out float h, out float r){
  float a,b,d; float p1=dome(uv,11.,1.,a), p2=dome(uv,23.,2.,b), p3=dome(uv,47.,3.,d);
  float f=fbm(uv*8.,8.,5.,6), f2=fbm(uv*60.,60.,6.,3);
  float dirt=.36+f*.34+f2*.12;
  float h1=p1*.34+.34, h2=p2*.2+.33, h3=p3*.1+.33;
  h=max(dirt,max(h1*step(.01,p1),max(h2*step(.01,p2),h3*step(.01,p3))));
  vec3 soil=mix(vec3(.046,.032,.023),vec3(.098,.07,.05),smoothstep(-.35,.4,f+f2*.5));
  vec3 stone=mix(vec3(.085,.08,.077),vec3(.1,.078,.06),.5+f);
  c=soil;
  c=mix(c,stone*(.55+.6*d),step(.01,p3)*smoothstep(-.02,.05,h3-dirt));
  c=mix(c,stone*(.6+.65*b),step(.01,p2)*smoothstep(-.02,.05,h2-dirt));
  c=mix(c,stone*(.65+.7*a)*(1.+f2*.6),step(.01,p1)*smoothstep(-.02,.05,h1-dirt));
  c*=.7+.6*smoothstep(.25,.7,h);
  r=.95-step(dirt+.02,h)*.12;
}`;

/** Hewn rock with layers, chips and pick marks. */
export const ROCK_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*5.,5.,3.,5),fbm(uv*5.,5.,8.,5));
  float layers=fbm(vec2(uv.x*2.+warp.x*.4,uv.y*9.+warp.y*.9),vec2(2.,9.),2.,5);
  vec3 k=cells(uv*vec2(5.,5.)+vec2(warp.x*.4,warp.y*.4),5.,.95,4.);
  vec3 k2=cells(uv*14.+warp*.8,14.,.95,5.);
  float f=fbm(uv*10.,10.,9.,6), f2=fbm(uv*48.,48.,10.,3);
  float open=smoothstep(-.1,.2,fbm(uv*5.,5.,51.,3));
  float crack=1.-(1.-smoothstep(.0,.045,k.y+f2*.05))*open;
  float facet=(k.z-.5)*.22+(k2.z-.5)*.16;
  h=(.5+layers*.4+facet+f*.36+f2*.1)*mix(.6,1.,crack);
  float tone=.098+layers*.06+(k.z-.5)*.03+(k2.z-.5)*.02+f*.08+f2*.045;
  c=vec3(tone*1.05,tone*.97,tone*.92);
  c=mix(c,vec3(.125,.08,.05)*(.8+f),smoothstep(.0,.4,fbm(vec2(uv.x*3.,uv.y*6.),vec2(3.,6.),30.,4))*.6);
  c=mix(c,vec3(.05,.056,.066),smoothstep(.05,.35,fbm(uv*3.,3.,37.,4))*.55);
  c*=mix(.5,1.,crack);
  r=.92-f*.2;
}`;

/** Short grass and moss with bald patches of soil. */
export const MEADOW_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  float f=fbm(uv*7.,7.,4.,6), f2=fbm(uv*70.,70.,14.,3);
  vec2 bend=vec2(fbm(uv*9.,9.,21.,3),fbm(uv*9.,9.,25.,3))*.5;
  float blade=fbm(vec2(uv.x*110.+bend.x*9.,uv.y*30.+bend.y*9.),vec2(110.,30.),7.,3);
  float blade2=fbm(vec2(uv.x*34.+bend.y*9.,uv.y*120.+bend.x*9.),vec2(34.,120.),17.,3);
  float tuft=fbm(uv*22.,22.,33.,4);
  float bald=smoothstep(.12,.36,fbm(uv*5.,5.,41.,4)+f2*.12);
  float g=max(blade,blade2);
  h=mix(.46+g*.42+tuft*.34,.3+f*.2+f2*.1,bald);
  vec3 grass=mix(vec3(.026,.036,.018),vec3(.085,.098,.042),clamp(.42+g*1.25+tuft*.6,0.,1.));
  grass=mix(grass,vec3(.1,.088,.042),smoothstep(.0,.4,fbm(uv*4.,4.,51.,4))*.5);
  vec3 soil=mix(vec3(.036,.027,.02),vec3(.075,.056,.04),.5+f+f2*.3);
  c=mix(grass,soil,bald*.85)*(.75+.5*smoothstep(.25,.75,h));
  r=.96;
}`;

/** A way that carts and boots have pressed into the earth. */
export const EARTH_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  float f=fbm(uv*7.,7.,2.,6), f2=fbm(uv*55.,55.,6.,3), clods=fbm(uv*18.,18.,19.,4);
  vec2 w=uv*26.+vec2(fbm(uv*30.,30.,3.,2),fbm(uv*30.,30.,8.,2))*.5; vec3 k=cells(w,26.,.9,2.);
  float stone=step(.86,fract(k.z*7.31))*sqrt(max(0.,1.-pow(k.x/(.1+.22*fract(k.z*3.7)),2.)));
  h=max(.42+f*.3+clods*.22+f2*.08,stone*.22+.46*step(.01,stone));
  c=mix(vec3(.06,.045,.032),vec3(.1,.076,.054),smoothstep(-.5,.5,f+clods*.5+f2*.4));
  c=mix(c,mix(vec3(.07,.064,.058),vec3(.105,.093,.08),fract(k.z*5.1)),step(.01,stone)*smoothstep(-.02,.06,h-.46));
  c*=.82+.36*smoothstep(.25,.7,h);
  r=.96;
}`;
