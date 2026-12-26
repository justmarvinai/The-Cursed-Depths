import * as THREE from 'three';

const MOST = 24;
const STYLE = { belt: 0, wind: 1, water: 2 } as const;

/** Belts, wind and running water: lines on the ground that show where they push somebody, and how strongly. */
export class FlowField {
  readonly mesh: THREE.Mesh;
  private readonly place: THREE.InstancedBufferAttribute;
  private readonly size: THREE.InstancedBufferAttribute;
  private readonly how: THREE.InstancedBufferAttribute;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private n = 0;

  constructor(time: THREE.IUniform<number>) {
    const four = (): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.place = four();
    this.size = four();
    this.how = four();
    const g = this.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('iPlace', this.place);
    g.setAttribute('iSize', this.size);
    g.setAttribute('iHow', this.how);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        uniforms: { uTime: time },
        vertexShader: /* glsl */ `
          attribute vec4 iPlace,iSize,iHow; varying vec2 vAt; varying vec2 vHalf; varying vec4 vHow;
          void main(){
            float s=sin(iPlace.w), c=cos(iPlace.w); vHalf=iSize.xy; vAt=position.xz*iSize.xy; vHow=iHow;
            vec3 p=iPlace.xyz+vec3(c*vAt.x+s*vAt.y,0.,-s*vAt.x+c*vAt.y);
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vAt; varying vec2 vHalf; varying vec4 vHow; uniform float uTime;
          float fh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
          float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
          void main(){
            float run=vHow.y, speed=vHow.z, style=vHow.x; float way=vHow.w;
            vec2 edge=smoothstep(vec2(0.),vec2(.5),vHalf-abs(vAt)); float rim=edge.x*edge.y;
            if(style<.5){
              /* A belt: slats and arrows that move with it. */
              float z=vAt.y-way; float slat=abs(fract(z/.42)-.5)*2.; vec2 a=vec2(abs(vAt.x)/max(vHalf.x,.01),fract(z/1.7));
              float arrow=smoothstep(.09,.05,abs(a.y-.62+a.x*.42))*step(a.x,.72);
              vec3 col=mix(vec3(.028,.022,.02),vec3(.085,.07,.06),smoothstep(.55,.95,slat)); col+=vec3(.9,.42,.08)*arrow*(.25+run*.75);
              gl_FragColor=vec4(col,step(abs(vAt.x),vHalf.x*.94)*.96); return;
            }
            float t=uTime*speed;
            /* Long threads that are torn along the wind. */
            float lane=floor(vAt.x*3.3); float seed=fh(vec2(lane,3.)); float s=vAt.y/ (2.2+seed*2.)-t*(.32+seed*.16)+seed*9.;
            float thread=smoothstep(.5,.0,abs(fract(vAt.x*3.3)-.5+ (fn(vec2(s*2.,lane))-.5)*.5)*2.)*smoothstep(.0,.35,fract(s))*smoothstep(1.,.62,fract(s))*step(.42,fh(vec2(floor(s),lane)));
            float cloud=fn(vec2(vAt.x*.8,vAt.y*.35-t*.4))*fn(vec2(vAt.x*1.9+4.,vAt.y*.7-t*.7));
            if(style<1.5) gl_FragColor=vec4(vec3(.32,.62,1.15)*(thread*1.1+cloud*.25),(thread*.62+cloud*.3)*run*rim);
            else { float foam=smoothstep(.34,.62,fn(vec2(vAt.x*1.7,vAt.y*.55-t*.55))*.65+fn(vec2(vAt.x*3.9,vAt.y*1.1-t*1.1))*.35); gl_FragColor=vec4(vec3(.13,.21,.21),(foam*.42+thread*foam*.3)*run*rim); }
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3.5;
  }

  private readonly ways = new Map<string, number>();

  begin(): void {
    this.n = 0;
  }

  put(
    spot: { id: string; style: keyof typeof STYLE; w: number; d: number; speed: number },
    amount: number,
    x: number,
    y: number,
    z: number,
    angle: number,
  ): void {
    // A belt stays where it is when it stops.
    const way = (this.ways.get(spot.id) ?? 0) + (spot.speed * amount) / 60;
    this.ways.set(spot.id, way % 1000);
    if (this.n >= MOST || (amount < 0.01 && spot.style !== 'belt')) return;
    const i = this.n++;
    this.place.setXYZW(i, x, y + (spot.style === 'wind' ? 0.35 : 0.04), z, angle);
    this.size.setXYZW(i, spot.w, spot.d, 0, 0);
    this.how.setXYZW(i, STYLE[spot.style], amount, spot.speed, way % 1000);
  }

  end(): void {
    this.geometry.instanceCount = this.n;
    if (this.n > 0) this.place.needsUpdate = this.size.needsUpdate = this.how.needsUpdate = true;
  }
}
