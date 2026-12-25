import * as THREE from 'three';
import { groundHeight } from '../scene/ground.ts';

/** What a light on the ground can look like. */
export const CIRCLE = {
  /** Soft light around something or somebody. */
  halo: 0,
  /** A ring that fills while time passes. */
  ring: 1,
} as const;

interface Circle {
  mesh: THREE.Mesh;
  uniforms: {
    uKind: THREE.IUniform<number>;
    uColor: THREE.IUniform<THREE.Color>;
    uPower: THREE.IUniform<number>;
    uMeter: THREE.IUniform<number>;
    uTime: THREE.IUniform<number>;
    uSize: THREE.IUniform<number>;
  };
}

/** Light on the ground that stays as long as somebody asks for it in every frame. */
export class Circles {
  readonly group = new THREE.Group();
  private readonly list: Circle[] = [];
  private used = 0;
  private time = 0;

  constructor(count = 26) {
    const geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const uniforms: Circle['uniforms'] = {
        uKind: { value: 0 },
        uColor: { value: new THREE.Color() },
        uPower: { value: 0 },
        uMeter: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: 1 },
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        // Passes only where the floor has been drawn: nothing shines on the void behind the walls.
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        transparent: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        vertexShader:
          'varying vec2 vUv; void main(){ vUv=vec2(position.x,position.z); vec4 p=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*p; p.y-=.6; vec4 low=projectionMatrix*viewMatrix*p; gl_Position.z=low.z/low.w*gl_Position.w; }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv; uniform float uKind; uniform vec3 uColor; uniform float uPower; uniform float uMeter; uniform float uTime; uniform float uSize;
          void main(){
            float d=length(vUv); if(d>1.) discard; float ang=atan(vUv.x,-vUv.y); vec3 c;
            if(uKind<.5){
              float k=1.-d; c=uColor*k*k*(.9+.1*sin(ang*5.+uTime*.6));
            } else {
              float m=(1.-d)*uSize; float turn=ang*.15915494+.5;
              float line=smoothstep(.05,.0,abs(m-.09));
              float dash=step(.5,fract(turn*48.+uTime*.12)); float outer=smoothstep(.035,.0,abs(m-.26))*dash;
              float band=smoothstep(.075,.03,abs(m-.42)); float full=step(turn,uMeter)*step(.0001,uMeter);
              float edge=smoothstep(.012,.0,abs(turn-uMeter))*band*step(.0001,uMeter);
              float inside=smoothstep(1.6,.0,m)*.1+.035;
              c=uColor*(line*.95+outer*.6+band*(.12+full*1.15)+edge*2.+inside*(.85+.15*sin(uTime*1.7)));
            }
            gl_FragColor=vec4(c*uPower,1.);
          }`,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = -8;
      this.group.add(mesh);
      this.list.push({ mesh, uniforms });
    }
    this.group.name = 'circles';
  }

  /** Begins a new picture. */
  begin(dt: number): void {
    this.time += dt;
    this.used = 0;
  }

  show(kind: number, x: number, z: number, radius: number, color: number, power: number, meter = 0): void {
    const c = this.list[this.used];
    if (!c || power < 0.01) return;
    this.used++;
    const { mesh, uniforms: u } = c;
    mesh.visible = true;
    mesh.position.set(x, groundHeight(x, z) + 0.015, z);
    mesh.scale.set(radius, 1, radius);
    u.uKind.value = kind;
    u.uColor.value.setHex(color);
    u.uPower.value = power;
    u.uMeter.value = meter;
    u.uTime.value = this.time;
    u.uSize.value = radius;
  }

  /** Whatever nobody has asked for is gone. */
  end(): void {
    for (let i = this.used; i < this.list.length; i++) this.list[i].mesh.visible = false;
  }
}
