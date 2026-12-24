/** Texture recipes for the Origin of the Curse. Each defines `surface(uv, color, height, rough)`. */

/** A floor of hewn slabs, four by four. Some are split, some are cracked, and a few are black. */
export const SLAB_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*4.,4.,3.,4),fbm(uv*4.,4.,8.,4));
  float f=fbm(uv*8.,8.,12.,6), f2=fbm(uv*52.,52.,13.,4), chip=fbm(uv*26.,26.,14.,4);
  vec2 p=uv*4., i=floor(p), f0=fract(p); float k=hash1(vec3(mod(i,4.),3.));
  vec2 s=k<.34?vec2(1.):k<.54?vec2(2.,1.):k<.74?vec2(1.,2.):vec2(2.);
  vec2 q=f0*s, j=floor(q), g=fract(q); float id=hash1(vec3(mod(i,4.)*7.+j,k*19.+2.)), id2=hash1(vec3(mod(i,4.)*5.+j,k*31.+7.));
  vec2 e=min(g,1.-g)/s; float edge=min(e.x,e.y);
  float joint=smoothstep(.004,.026,edge+chip*.016), bevel=smoothstep(.0,.075,edge+chip*.03);
  /* Feet have worn the middle of each slab down. */
  float worn=smoothstep(.05,.45,edge);
  vec3 k1=cells(uv*5.+warp*.7,5.,.95,4.); float crack=mix(1.,smoothstep(.0,.03,k1.y+f2*.03),step(.52,id2));
  float corner=smoothstep(.10,.03,length(e)-.02+chip*.08)*step(.7,id);
  float tilt=dot(g-.5,hash2(vec2(id*91.,id2*57.))-.5)*.16;
  h=(.6+(id-.5)*.16+tilt+f*.13+f2*.05-worn*.05-corner*.2)*mix(.5,1.,joint)*mix(.82,1.,bevel)*mix(.68,1.,crack);
  float tone=.17+(id-.5)*.05+f*.075+f2*.04+chip*.02;
  vec3 pale=vec3(tone*1.0,tone*.955,tone*.985);
  /* Damp has left stains with a hem. */
  float damp=fbm(uv*3.,3.,27.,5); pale=mix(pale,pale*vec3(.52,.48,.62),smoothstep(.05,.3,damp)*.8);
  pale*=1.-smoothstep(.035,.0,abs(damp-.06))*.28;
  float black=step(.9,hash1(vec3(mod(i,4.),11.)));
  vec3 dark=vec3(.021,.018,.03)*(.8+f)+vec3(.10,.045,.2)*smoothstep(.035,.0,abs(gnoise(uv*7.+warp,7.,31.)))*.5;
  c=mix(pale,dark,black);
  c*=mix(.2,1.,joint)*mix(.72,1.,bevel)*mix(.4,1.,crack)*(1.-corner*.35);
  r=mix(.86-f*.2-worn*.12,.34+f2*.3,black);
}`;

/** What time has made of bones and stone: pale dust with chips in it. */
export const BONEDUST_GLSL = /* glsl */ `
float bits(vec2 uv, float n, float seed, float keep, out float id){
  vec2 w=uv*n+vec2(fbm(uv*n*2.,n*2.,seed+3.,2),fbm(uv*n*2.,n*2.,seed+6.,2))*.4;
  vec3 k=cells(w,n,.9,seed); id=k.z; float size=.16+.24*fract(k.z*3.7);
  return step(keep,fract(k.z*7.31))*sqrt(max(0.,1.-pow(k.x/size,2.)));
}
void surface(vec2 uv, out vec3 c, out float h, out float r){
  float a,b,d; float p1=bits(uv,9.,1.,.72,a), p2=bits(uv,19.,2.,.6,b), p3=bits(uv,41.,3.,.5,d);
  float f=fbm(uv*6.,6.,5.,6), f2=fbm(uv*70.,70.,6.,3), wave=fbm(vec2(uv.x*5.+f,uv.y*13.),vec2(5.,13.),9.,4);
  h=.4+f*.3+wave*.12+f2*.07;
  vec3 dust=mix(vec3(.052,.046,.06),vec3(.15,.138,.15),clamp(.5+f*.9+wave*.4+f2*.4,0.,1.));
  c=dust;
  vec3 bone=vec3(.29,.265,.225), stone=vec3(.15,.143,.155);
  #define BIT(P,ID,HI,Y) if(P>.02){ float hh=Y+P*HI; if(hh>h){ h=hh; c=mix(stone,bone,step(.45,fract(ID*5.3)))*(.5+.55*P); } }
  BIT(p3,d,.1,.4) BIT(p2,b,.2,.36) BIT(p1,a,.32,.33)
  r=.96;
}`;

/** Masonry: four courses of two blocks. The mesher sets its blocks in the same pattern. */
export const MASONRY_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*4.,4.,3.,4),fbm(uv*4.,4.,8.,4));
  float f=fbm(uv*7.,7.,9.,6), f2=fbm(uv*56.,56.,10.,3), chip=fbm(uv*22.,22.,14.,4);
  float row=floor(uv.y*4.), fy=fract(uv.y*4.), x=uv.x*2.+mod(row,2.)*.5, col=mod(floor(x),2.), fx=fract(x);
  float id=hash1(vec3(col,row,5.)), id2=hash1(vec3(col,row,8.));
  vec2 e=vec2(min(fx,1.-fx)*1.2,min(fy,1.-fy)*.6); float edge=min(e.x,e.y)+chip*.035;
  float joint=smoothstep(.006,.034,edge), bevel=smoothstep(.0,.11,edge);
  vec3 k=cells(uv*6.+warp*.7,6.,.95,4.); float crack=mix(1.,smoothstep(.0,.028,k.y+f2*.03),step(.55,id2));
  /* Traces of the chisel, each block worked in its own direction. */
  float a=(id-.5)*1.1; float mark=sin((fx*cos(a)*1.2+fy*sin(a)*.6)*95.+f*9.)*.5+.5;
  float pits=smoothstep(.16,.4,fbm(uv*30.,30.,15.,3));
  h=(.58+(id-.5)*.14+f*.2+f2*.06+mark*.025-pits*.1)*mix(.5,1.,joint)*mix(.78,1.,bevel)*mix(.7,1.,crack);
  float tone=.165+(id-.5)*.045+f*.07+f2*.035+mark*.008;
  c=vec3(tone*1.0,tone*.95,tone*.985);
  /* Water has run down from the joints. */
  float run=smoothstep(.02,.32,fbm(vec2(uv.x*17.+warp.x,uv.y*2.),vec2(17.,2.),21.,4)+fbm(uv*3.,3.,25.,3)*.5);
  c=mix(c,c*vec3(.42,.39,.52),run*.85);
  c*=mix(.24,1.,joint)*mix(.72,1.,bevel)*mix(.45,1.,crack)*(1.-pits*.35);
  r=.9-f*.18-run*.2;
}`;

/** Where the floor ends. Red: slow swirls, green: far lights, blue: thin wisps. */
export const ABYSS_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*3.,3.,3.,5),fbm(uv*3.,3.,9.,5));
  vec2 warp2=vec2(fbm(uv*3.+warp*1.6,3.,13.,5),fbm(uv*3.+warp*1.6,3.,19.,5));
  float swirl=clamp(.5+fbm(uv*3.+warp2*1.9,3.,23.,6)*1.2,0.,1.);
  float wisp=1.-smoothstep(.0,.16,abs(fbm(uv*4.+warp2*2.4,4.,29.,6)));
  vec3 k=cells(uv*26.,26.,.95,2.), k2=cells(uv*61.,61.,.95,6.);
  float star=smoothstep(.11,.0,k.x)*step(.8,k.z)*(.4+.6*fract(k.z*31.))+smoothstep(.13,.0,k2.x)*step(.88,k2.z)*.5;
  c=vec3(swirl,star,wisp); h=swirl; r=1.;
}`;
