const P=new Uint8Array(512);{let s=1337;const r=()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0)>>>0)/4294967296;const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)P[i]=p[i&255]}
const f=t=>t*t*t*(t*(t*6-15)+10),L=(a,b,t)=>a+(b-a)*t;
const g=(h,x,y,z)=>{h&=15;const u=h<8?x:y,v=h<4?y:h===12||h===14?x:z;return((h&1)?-u:u)+((h&2)?-v:v)};
// periodic (per) perlin
export function n3(x,y,z,per=256){const X0=Math.floor(x),Y0=Math.floor(y),Z0=Math.floor(z);x-=X0;y-=Y0;z-=Z0;const w=a=>((a%per)+per)%per&255;const X=w(X0),Y=w(Y0),Z=w(Z0),X1=w(X0+1),Y1=w(Y0+1),Z1=w(Z0+1);const u=f(x),v=f(y),t=f(z);
const H=(a,b,c)=>P[P[P[a]+b]+c];
return L(L(L(g(H(X,Y,Z),x,y,z),g(H(X1,Y,Z),x-1,y,z),u),L(g(H(X,Y1,Z),x,y-1,z),g(H(X1,Y1,Z),x-1,y-1,z),u),v),L(L(g(H(X,Y,Z1),x,y,z-1),g(H(X1,Y,Z1),x-1,y,z-1),u),L(g(H(X,Y1,Z1),x,y-1,z-1),g(H(X1,Y1,Z1),x-1,y-1,z-1),u),v),t)}
export function fbm(x,y,z,o=4,per=256){let a=.5,s=0;for(let i=0;i<o;i++){s+=a*n3(x,y,z,per);x*=2;y*=2;z*=2;per*=2;if(per>256)per=256;a*=.5}return s}
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// tileable worley: returns [F1,F2,id]
export function worley(x,y,per,seed=0){const X=Math.floor(x),Y=Math.floor(y);let a=9,b=9,id=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const cx=((X+i)%per+per)%per,cy=((Y+j)%per+per)%per;const h=P[P[(cx+seed)&255]+cy],h2=P[h+17&255];const dx=X+i+.15+.7*h/255-x,dy=Y+j+.15+.7*h2/255-y;const d=Math.sqrt(dx*dx+dy*dy);if(d<a){b=a;a=d;id=h}else if(d<b)b=d}return[a,b,id/255]}
