import * as THREE from 'three';

const NOISE = /* glsl */ `
float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float f3(vec2 p){ return n1(p)*.55+n1(p*2.1+3.7)*.3+n1(p*4.3+9.1)*.15; }
/* Fire of the enemy is red and orange. What the hero sets on fire burns pale blue, so nobody has to ask whose it is. */
vec3 burn(float t, float own){
  t=clamp(t,0.,1.3);
  vec3 a=vec3(1.,.09,.008)*smoothstep(.04,.5,t)*1.3+vec3(1.,.36,.035)*smoothstep(.34,.85,t)*2.1+vec3(1.,.8,.4)*smoothstep(.8,1.2,t)*2.4;
  vec3 b=vec3(.05,.2,1.)*smoothstep(.04,.5,t)*1.1+vec3(.16,.62,1.)*smoothstep(.34,.85,t)*1.5+vec3(.8,.95,1.)*smoothstep(.8,1.2,t)*1.8;
  return mix(a,b,own);
}
`;

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
} as const;

/** Hundreds of small flames in one draw call. They are painted flat and always look at the camera. */
export class FlameField {
  readonly mesh: THREE.Mesh;
  private readonly spot: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly most: number;
  private n = 0;

  constructor(most: number) {
    this.most = most;
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.spot.setUsage(THREE.DynamicDrawUsage);
    this.look.setUsage(THREE.DynamicDrawUsage);
    const g = this.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iSpot', this.spot);
    g.setAttribute('iLook', this.look);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...additive,
        uniforms: { uTime: this.time },
        vertexShader: /* glsl */ `
          attribute vec4 iSpot; attribute vec4 iLook; varying vec2 vUv; varying vec4 vLook;
          void main(){
            vUv=position.xy; vLook=iLook;
            vec4 mv=viewMatrix*vec4(iSpot.xyz,1.);
            /* Halfway between standing upright and facing the camera. */
            vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+vec3(0.,.9,0.));
            mv.xyz+=vec3(position.x*iSpot.w*.62,0.,0.)+up*(position.y*1.7-.12)*iSpot.w;
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying vec4 vLook; uniform float uTime; ${NOISE}
          void main(){
            float seed=vLook.x; float t=uTime*(1.25+fract(seed*3.7)*.7)+seed*7.;
            float y=vUv.y; float n=f3(vec2(vUv.x*1.5+seed*5.,y*2.1-t*1.7));
            float lean=(f3(vec2(seed*3.,y*1.5-t*.9))-.5)*y*1.9;
            float w=pow(1.-y,.8)*(.45+.55*smoothstep(0.,.22,y));
            float d=abs(vUv.x+lean)/max(w,.02);
            float body=smoothstep(1.05,.2,d+(n-.5)*(.8+y))*smoothstep(1.,.5,y+(n-.5)*.8)*smoothstep(-.02,.14,y);
            float hot=body*(1.25-y*.75);
            gl_FragColor=vec4(burn(hot,vLook.z)*body*vLook.y,1.);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }

  begin(dt: number): void {
    this.time.value += dt;
    this.n = 0;
  }

  /** `own` is 1 for the fire of the hero. */
  put(x: number, y: number, z: number, size: number, seed: number, power = 1, own = 0): void {
    if (this.n >= this.most || size <= 0.01) return;
    this.spot.setXYZW(this.n, x, y, z, size);
    this.look.setXYZW(this.n, seed, power, own, 0);
    this.n++;
  }

  end(): void {
    this.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n === 0) return;
    for (const a of [this.spot, this.look]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}

export type SheetMaterial = THREE.ShaderMaterial & {
  uniforms: Record<'uTime' | 'uPower' | 'uGrown', THREE.IUniform<number>> & {
    /** How wide and how long the flame is, in metres: the pattern keeps its size. */
    uSize: THREE.IUniform<THREE.Vector2>;
    /** Gaps in a wall: up to three middles from -1 to 1, and half of their width in the same measure. */
    uHoles: THREE.IUniform<THREE.Vector4>;
  };
};

/** One large flame that runs from y = 0 to y = 1: jets, columns of lava and walls of fire. */
export function createSheetMaterial(wide = false): SheetMaterial {
  return new THREE.ShaderMaterial({
    ...additive,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 1 },
      uGrown: { value: 1 },
      uSize: { value: new THREE.Vector2(1, 1) },
      uHoles: { value: new THREE.Vector4(9, 9, 9, 0) },
    },
    vertexShader:
      'varying vec2 vUv; void main(){ vUv=uv*vec2(2.,1.)-vec2(1.,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uPower; uniform float uGrown; uniform vec2 uSize; uniform vec4 uHoles; ${NOISE}
      void main(){
        float y=vUv.y; vec2 p=vec2(vUv.x*uSize.x,y*uSize.y);
        ${
          wide
            ? `float n=f3(vec2(p.x*1.5,p.y*1.3-uTime*3.4)); float tall=.62+.38*f3(vec2(p.x*.9+7.,uTime*1.7));
               float edge=min(min(abs(vUv.x-uHoles.x),abs(vUv.x-uHoles.y)),abs(vUv.x-uHoles.z))-uHoles.w;
               float body=smoothstep(1.,.25,(y+(n-.5)*.7)/(tall*max(uGrown,.02)))*smoothstep(-.004,.018,edge+(n-.5)*.02)*smoothstep(1.,.985,abs(vUv.x));
               float hot=body*(1.3-y*.95);`
            : `float n=f3(vec2(p.x*2.4,p.y*1.15-uTime*6.5)); float n2=f3(vec2(p.x*1.2+9.,p.y*.55-uTime*4.));
               float w=(.34+.66*smoothstep(0.,.5,y))*smoothstep(1.02,.62,y+(n2-.5)*.3);
               float d=abs(vUv.x+(n2-.5)*.4*y)/max(w,.02);
               float body=smoothstep(1.,.25,d+(n-.5)*.9)*smoothstep(uGrown+.06,uGrown-.12,y+(n-.5)*.16);
               float hot=body*(1.12-y*.62)*(.62+n*.6);`
        }
        gl_FragColor=vec4(burn(hot,0.)*body*uPower*.72,1.);
      }`,
  }) as unknown as SheetMaterial;
}
