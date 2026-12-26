import * as THREE from 'three';
import { STORM } from '../../../content/works/numbers.ts';
import { Rng } from '../../../shared/rng.ts';
import type { World } from '../../../sim/world.ts';

const FLAKES = 620;
const WARM = 6;

/** Snow that flies past, and a white wall that only opens around the hero and around every fire. */
export class Blizzard {
  readonly group = new THREE.Group();
  private readonly power: THREE.IUniform<number> = { value: 0 };
  private readonly center: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2() };
  private readonly fires: THREE.Vector3[] = Array.from({ length: WARM }, () => new THREE.Vector3(0, 0, -1));
  private readonly wall: THREE.Mesh;

  constructor(time: THREE.IUniform<number>) {
    const shared = {
      uTime: time,
      uPower: this.power,
      uCenter: this.center,
      uFire: { value: this.fires },
    };
    const near = /* glsl */ `
      uniform vec3 uFire[${WARM}]; uniform float uTime; uniform float uPower; uniform vec2 uCenter;
      float warmth(vec2 p){ float k=0.; for(int i=0;i<${WARM};i++) if(uFire[i].z>0.) k=max(k,1.-smoothstep(.45,1.25,length(p-uFire[i].xy)/uFire[i].z)); return k; }`;
    const rng = new Rng(12, 5);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(FLAKES * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng.next();
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = FLAKES;
    const flakes = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: shared,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec4 aSeed; varying vec2 vAt; varying float vA; ${near}
          void main(){
            float gust=.75+.25*sin(uTime*.8)+.2*sin(uTime*2.3+aSeed.x*6.);
            float speed=(9.+aSeed.w*9.)*gust;
            vec3 p=vec3(aSeed.x*30.,aSeed.y*4.6,aSeed.z*20.);
            p.x+=uTime*(9.+aSeed.w*9.); p.z+=uTime*(1.6+aSeed.w*1.4)+sin(uTime*1.7+aSeed.x*30.)*.5; p.y-=uTime*(1.1+aSeed.y);
            p.x=mod(p.x-uCenter.x+15.,30.)-15.+uCenter.x; p.z=mod(p.z-uCenter.y+10.,20.)-10.+uCenter.y; p.y=mod(p.y,4.6)+.05;
            vec3 dir=normalize(vec3(1.,-.12,.17)); vec4 a=viewMatrix*vec4(p,1.); vec4 b=viewMatrix*vec4(p-dir*(.12+speed*.028)*(.6+aSeed.y),1.);
            vec2 d=normalize(b.xy-a.xy+1e-5); vec2 n=vec2(-d.y,d.x)*(.009+aSeed.w*.016);
            vec4 v=mix(a,b,position.y); v.xy+=n*position.x; gl_Position=projectionMatrix*v;
            vAt=vec2(position.x,position.y);
            vA=uPower*(1.-warmth(p.xz)*.85)*smoothstep(0.,.5,p.y)*(.35+aSeed.w*.65);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vAt; varying float vA;
          void main(){ float a=(1.-abs(vAt.x))*sin(vAt.y*3.14159)*vA; gl_FragColor=vec4(vec3(.5,.78,1.2),a*.85); }`,
      }),
    );
    flakes.frustumCulled = false;
    flakes.renderOrder = 8;
    this.wall = new THREE.Mesh(
      new THREE.PlaneGeometry(56, 40).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: shared,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
        fragmentShader: /* glsl */ `
          varying vec3 vP; ${near}
          float bh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
          float bn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y); }
          void main(){
            vec2 p=vP.xz; vec2 q=vec2(dot(p,vec2(.986,.17)),dot(p,vec2(-.17,.986)));
            float t=uTime*5.5;
            /* Banners of snow that are torn along the wind. */
            float n=bn(vec2(q.x*.11-t*.11,q.y*.42))*.5+bn(vec2(q.x*.24-t*.27,q.y*1.1+4.))*.32+bn(vec2(q.x*.5-t*.6,q.y*2.3+9.))*.18;
            float far=smoothstep(3.2,10.5,length((p-uCenter)*vec2(.82,1.05)));
            float a=uPower*mix(smoothstep(.42,.8,n)*.34,.34+smoothstep(.25,.75,n)*.52,far)*(1.-warmth(p));
            gl_FragColor=vec4(mix(vec3(.045,.09,.16),vec3(.16,.27,.42),smoothstep(.3,.8,n)),a);
          }`,
      }),
    );
    this.wall.position.y = 2.3;
    this.wall.frustumCulled = false;
    this.wall.renderOrder = 7.5;
    this.group.add(this.wall, flakes);
    this.group.name = 'blizzard';
  }

  update({ works }: World, x: number, z: number): void {
    let power = 0;
    for (const s of works.storms) power = Math.max(power, s.amount);
    this.power.value = power;
    this.group.visible = power > 0.01;
    if (!this.group.visible) return;
    this.center.value.set(x, z);
    this.wall.position.x = x;
    this.wall.position.z = z;
    let n = 0;
    for (const part of works.parts) {
      if (part.spot.kind !== 'brazier' || part.amount < 0.05) continue;
      if (Math.abs(part.x - x) > 28 || Math.abs(part.z - z) > 20) continue;
      if (n < WARM) this.fires[n++].set(part.x, part.z, STORM.warm * part.amount);
    }
    while (n < WARM) this.fires[n++].z = -1;
  }
}
