/** Texture recipes for the Enchanted Jungle. Each defines `surface(uv, color, height, rough)`. */

/** Wet black earth under a cover of rotting leaves, with thin roots running through it. */
export const HUMUS_GLSL = /* glsl */ `
/* One layer of fallen leaves: every cell holds one, turned its own way. */
float leaf(vec2 uv, float n, float seed, float keep, out float id, out float vein){
  vec2 p=uv*n+vec2(fbm(uv*n,n,seed+2.,2),fbm(uv*n,n,seed+5.,2))*.5; vec2 i=floor(p), f=fract(p);
  float best=0.; id=0.; vein=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y); vec2 c=mod(i+g,n); float h=hash1(vec3(c,seed)); if(h>keep) continue;
    vec2 r=f-g-.5-(hash2(c+seed)-.5)*.8; float a=hash1(vec3(c,seed+9.))*6.2831853; r=mat2(cos(a),-sin(a),sin(a),cos(a))*r;
    float len=.42+.3*hash1(vec3(c,seed+4.)); float t=r.x/len; if(abs(t)>1.) continue;
    float w=.2*(1.-t*t)*(1.+.35*t); float d=1.-abs(r.y+.09*t*t)/max(w,.001); if(d<=0.) continue;
    float up=.35+.65*hash1(vec3(c,seed+6.)); if(up>best){ best=up; id=h/keep; vein=smoothstep(.22,.0,abs(r.y+.09*t*t)*8.)*.7+smoothstep(.75,1.,sin((r.x*9.-abs(r.y)*13.)*3.)*.5+.5)*.3; best*=smoothstep(0.,.18,d)*.3+.7; }
  }
  return best;
}
void surface(vec2 uv, out vec3 c, out float h, out float r){
  float f=fbm(uv*6.,6.,3.,6), f2=fbm(uv*50.,50.,6.,3), damp=smoothstep(-.1,.35,fbm(uv*3.,3.,13.,4));
  float a,b,d,va,vb,vd; float l1=leaf(uv,9.,1.,.55,a,va), l2=leaf(uv,14.,2.,.5,b,vb), l3=leaf(uv,22.,3.,.45,d,vd);
  float some=smoothstep(-.22,.2,fbm(uv*4.,4.,31.,4)); l1*=step(.25,some); l2*=step(.1,some);
  vec2 q=uv+vec2(fbm(uv*5.,5.,41.,3),fbm(uv*5.,5.,44.,3))*.16; float cord=abs(gnoise(q*4.,4.,51.)), cord2=abs(gnoise(q*7.,7.,57.));
  float root=max(sqrt(max(0.,1.-pow(cord/.055,2.))),.7*sqrt(max(0.,1.-pow(cord2/.05,2.)))*step(.45,some));
  h=.3+f*.26+f2*.06;
  c=mix(vec3(.018,.015,.0095),vec3(.05,.038,.022),clamp(.5+f*1.1+f2*.6,0.,1.));
  vec3 dry=vec3(.115,.072,.026), old=vec3(.062,.036,.016), green=vec3(.04,.062,.02);
  #define LAY(L,ID,V,Y) if(L>0.){ float hh=Y+L*.22; if(hh>h){ h=hh; c=mix(mix(old,dry,fract(ID*7.3)),green,step(.7,fract(ID*3.1)))*(.55+L*.6)*(1.+V*.45); } }
  LAY(l3,d,vd,.24) LAY(l2,b,vb,.32) LAY(l1,a,va,.42)
  float hr=.36+root*.34; if(root>.02&&hr>h){ h=hr; c=mix(vec3(.036,.026,.017),vec3(.105,.078,.05),root*(.6+f2)); }
  c*=mix(1.,.62,damp);
  r=.94-damp*.3-root*.1;
}`;

/** Moss: soft cushions of different greens, with tiny stars in them. */
export const MOSS_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*5.,5.,3.,4),fbm(uv*5.,5.,8.,4));
  vec3 big=cells(uv*7.+warp*.9,7.,.95,1.), small=cells(uv*19.+warp*1.6,19.,.95,2.);
  float cushion=sqrt(max(0.,1.-pow(big.x/.8,2.))), knob=sqrt(max(0.,1.-pow(small.x/.75,2.)));
  float fine=fbm(uv*110.,110.,14.,2), hair=gnoise(uv*150.,150.,21.), f=fbm(uv*6.,6.,30.,5);
  h=.2+cushion*.34+knob*.22+f*.18+fine*.14+hair*.06;
  float t=clamp(h*1.15-.12+f*.35+fine*.4,0.,1.);
  vec3 deep=vec3(.008,.02,.010), mid=vec3(.028,.062,.018), tip=vec3(.085,.135,.032);
  c=t<.5?mix(deep,mid,t*2.):mix(mid,tip,t*2.-1.);
  c=mix(c,c*vec3(.55,1.05,1.35),smoothstep(-.05,.3,fbm(uv*3.,3.,37.,3))*.7);
  c=mix(c,c*vec3(1.5,1.1,.7),step(.8,small.z)*.5);
  r=.97;
}`;

/** Walls: old rock that has been held by roots for so long that nobody can tell them apart. */
export const ROOTROCK_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*4.,4.,3.,5),fbm(uv*4.,4.,8.,5));
  vec3 k=cells(uv*vec2(5.,5.)+warp*.6,5.,.95,4.);
  float f=fbm(uv*9.,9.,9.,6), f2=fbm(uv*46.,46.,10.,3);
  float crack=smoothstep(.0,.05,k.y+f2*.04);
  float rock=(.38+(k.z-.5)*.2+f*.34+f2*.1)*mix(.6,1.,crack);
  /* Bark: long fibres, mostly downwards. */
  float fibre=fbm(vec2(uv.x*34.+warp.x*5.,uv.y*4.),vec2(34.,4.),17.,4), split=abs(gnoise(vec2(uv.x*12.+warp.x*3.,uv.y*2.),vec2(12.,2.),23.));
  float bark=.5+fibre*.45-smoothstep(.12,.0,split)*.3;
  float who=smoothstep(-.06,.1,fbm(vec2(uv.x*5.+warp.y,uv.y*2.),vec2(5.,2.),29.,4));
  h=mix(rock,bark+.08,who);
  float tone=.06+f*.05+(k.z-.5)*.02+f2*.03;
  vec3 stone=vec3(tone*.92,tone*1.02,tone*.9)*mix(.5,1.,crack);
  vec3 wood=mix(vec3(.026,.019,.013),vec3(.105,.08,.052),clamp(bark*1.2-.1,0.,1.));
  c=mix(stone,wood,who);
  /* Pale lichen in rings. */
  vec3 li=cells(uv*8.+warp,8.,.9,6.); float ring=smoothstep(.36,.3,li.x+f2*.25)*step(.72,li.z);
  c=mix(c,vec3(.085,.115,.088)*(.7+f2+.4*smoothstep(.12,.3,li.x)),ring*.7);
  r=.93-f*.15;
}`;

/** For water: duckweed in red, slow swirls in green, small waves in blue. The height is the waves. */
export const WATER_GLSL = /* glsl */ `
void surface(vec2 uv, out vec3 c, out float h, out float r){
  vec2 warp=vec2(fbm(uv*3.,3.,3.,4),fbm(uv*3.,3.,9.,4));
  vec3 k=cells(uv*34.,34.,.9,1.), k2=cells(uv*52.,52.,.9,2.);
  float lens=step(k.x,.36+.1*k.z)*(.6+.4*k.z), lens2=step(k2.x,.36)*(.5+.4*k2.z);
  float raft=smoothstep(-.02,.2,fbm(uv*4.+warp*.9,4.,12.,5));
  float weed=max(lens,lens2)*smoothstep(.15,.6,raft+fbm(uv*18.,18.,14.,3)*.5);
  float swirl=clamp(.5+fbm(uv*4.+warp*2.2,4.,21.,6)*1.1,0.,1.);
  float w=clamp(.5+fbm(uv*11.+warp,11.,31.,5)*.9,0.,1.);
  c=vec3(weed,swirl,w); h=w*.7+swirl*.3; r=raft;
}`;
