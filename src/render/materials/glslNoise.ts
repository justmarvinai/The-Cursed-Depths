/** Noise for texture shaders. `p` repeats every `per` units, so textures tile without seams. */
export const GLSL_NOISE = /* glsl */ `
float hash1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec2 hash2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float gnoise(vec2 p, vec2 per, float seed){
  vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  vec4 r;
  for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1); float a=hash1(vec3(mod(i+o,per),seed))*6.2831853; r[k]=dot(vec2(cos(a),sin(a)),f-o); }
  return mix(mix(r.x,r.y,u.x),mix(r.z,r.w,u.x),u.y)*1.42;
}
float gnoise(vec2 p, float per, float seed){ return gnoise(p,vec2(per),seed); }
float fbm(vec2 p, vec2 per, float seed, int oct){ float a=.5,s=0.; for(int i=0;i<oct;i++){ s+=a*gnoise(p,per,seed+float(i)*7.3); p*=2.; per*=2.; a*=.5; } return s; }
float fbm(vec2 p, float per, float seed, int oct){ return fbm(p,vec2(per),seed,oct); }
float ridge(vec2 p, float per, float seed, int oct){ float a=.5,s=0.; for(int i=0;i<oct;i++){ s+=a*(1.-abs(gnoise(p,per,seed+float(i)*7.3))*1.6); p*=2.; per*=2.; a*=.5; } return s; }
/* x: distance to nearest point, y: distance to the border, z: cell id */
vec3 cells(vec2 p, float per, float jitter, float seed){
  vec2 i=floor(p), f=fract(p); float d1=9.; vec2 mr=vec2(0.), mg=vec2(0.); float id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,per)+seed*17.; vec2 r=g+.5+(hash2(c)-.5)*jitter-f; float d=dot(r,r); if(d<d1){d1=d;mr=r;mg=g;id=hash1(vec3(c,3.));} }
  float b=9.;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y); vec2 c=mod(i+g,per)+seed*17.; vec2 r=g+.5+(hash2(c)-.5)*jitter-f; if(dot(mr-r,mr-r)>1e-5) b=min(b,dot(.5*(mr+r),normalize(r-mr))); }
  return vec3(sqrt(d1),b,id);
}
`;
