import * as THREE from 'three';
import { groundHeight } from '../scene/ground.ts';

const MOST = 48;

/** Pillars of light and the glow at their feet. Two draw calls, however many there are. */
export class Beams {
  readonly group = new THREE.Group();
  private readonly shaft: THREE.InstancedBufferGeometry;
  private readonly glow: THREE.InstancedBufferGeometry;
  private readonly place: THREE.InstancedBufferAttribute;
  private readonly color: THREE.InstancedBufferAttribute;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly tint = new THREE.Color();
  private count = 0;

  constructor() {
    const attribute = (): THREE.InstancedBufferAttribute =>
      new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.place = attribute();
    this.color = attribute();
    const quad = (corners: number[]): THREE.InstancedBufferGeometry => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('iPlace', this.place);
      g.setAttribute('iColor', this.color);
      g.instanceCount = 0;
      return g;
    };
    this.shaft = quad([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
    this.glow = quad([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1]);
    const material = (vertexShader: string, fragmentShader: string): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: this.time },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec4 iPlace; attribute vec4 iColor; varying vec2 vUv; varying vec4 vColor; varying float vSeed; varying float vTall; void main(){ vColor=iColor; vSeed=fract(iPlace.x*3.7+iPlace.z*1.3)*40.; vTall=iPlace.w; ${vertexShader} }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec4 vColor; varying float vSeed; varying float vTall; ${fragmentShader}`,
      });
    const shaft = new THREE.Mesh(
      this.shaft,
      material(
        /* glsl */ `
        vUv=vec2(position.x,position.y);
        vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 p=iPlace.xyz+right*position.x*(.2+.03*iPlace.w)+vec3(0.,position.y*iPlace.w,0.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`,
        /* glsl */ `
        void main(){
          float x=abs(vUv.x), y=vUv.y;
          float core=smoothstep(.22,.0,x), wide=pow(max(0.,1.-x),2.6);
          float drift=.8+.2*sin(y*vTall*2.4-uTime*2.2+vSeed)*sin(y*vTall*.9-uTime*1.1+vSeed*2.);
          float fade=pow(max(0.,1.-y),1.5)*smoothstep(0.,.05,y);
          gl_FragColor=vec4(vColor.rgb*(core*.95+wide*.4)*fade*drift*vColor.a,1.);
        }`,
      ),
    );
    const glow = new THREE.Mesh(
      this.glow,
      material(
        /* glsl */ `
        vUv=position.xz; float r=.62+.05*iPlace.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(iPlace.xyz+vec3(position.x*r,.03,position.z*r),1.);`,
        /* glsl */ `
        void main(){
          float d=length(vUv); if(d>1.) discard;
          float a=atan(vUv.x,vUv.y);
          float rays=.72+.28*sin(a*7.+uTime*.5+vSeed)*sin(a*4.-uTime*.35);
          float ring=smoothstep(.05,.0,abs(d-.72-.03*sin(uTime*1.7+vSeed)));
          gl_FragColor=vec4(vColor.rgb*(pow(1.-d,2.)*.55*rays+ring*.22)*vColor.a,1.);
        }`,
      ),
    );
    for (const m of [glow, shaft]) {
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.group.add(m);
    }
  }

  begin(dt: number): void {
    this.time.value += dt;
    this.count = 0;
  }

  /** A height of 0 leaves only the glow on the ground. */
  add(x: number, z: number, height: number, color: number, power: number, lift = 0): void {
    if (this.count >= MOST || power <= 0) return;
    const i = this.count++;
    this.tint.setHex(color);
    this.place.setXYZW(i, x, groundHeight(x, z) + lift, z, height);
    this.color.setXYZW(i, this.tint.r, this.tint.g, this.tint.b, power);
  }

  end(): void {
    this.shaft.instanceCount = this.glow.instanceCount = this.count;
    this.group.visible = this.count > 0;
    if (this.count > 0) this.place.needsUpdate = this.color.needsUpdate = true;
  }
}
