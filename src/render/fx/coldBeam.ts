import * as THREE from 'three';

const STEPS = 28;

/** A stream of cold from one point to another, and its light on the floor. The red rim says: do not touch. */
export class ColdBeam {
  readonly group = new THREE.Group();
  private readonly uniforms = {
    uFrom: { value: new THREE.Vector3() },
    uTo: { value: new THREE.Vector3(0, 0, 1) },
    uTime: { value: 0 },
    uPower: { value: 0 },
    uHalf: { value: 0.42 },
  };

  constructor() {
    const g = new THREE.BufferGeometry();
    const at = new Float32Array((STEPS + 1) * 6);
    const index: number[] = [];
    for (let i = 0; i <= STEPS; i++) {
      at.set([-1, i / STEPS, 0, 1, i / STEPS, 0], i * 6);
      if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setIndex(index);
    const make = (vertex: string, fragment: string): THREE.Mesh => {
      const mesh = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: this.uniforms,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          vertexShader: `uniform vec3 uFrom,uTo; uniform float uTime,uHalf; varying vec2 vUv; varying float vLong; void main(){ vUv=position.xy; vLong=length(uTo-uFrom); ${vertex} }`,
          fragmentShader: `uniform float uTime,uPower; varying vec2 vUv; varying float vLong;
            float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
            float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
            void main(){ ${fragment} }`,
        }),
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      return mesh;
    };
    // In the air: a ribbon that always shows its broad side.
    make(
      /* glsl */ `
      vec3 p=mix(uFrom,uTo,position.y); vec3 dir=normalize(uTo-uFrom);
      vec3 side=normalize(cross(dir,normalize(cameraPosition-p)));
      float wide=.34+.36*smoothstep(0.,.22,position.y)+.05*sin(position.y*19.-uTime*31.);
      p+=side*position.x*wide*1.5;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`,
      /* glsl */ `
      float x=abs(vUv.x), l=vUv.y*vLong;
      float flow=n(vec2(l*1.3-uTime*24.,vUv.x*3.+7.))*.6+n(vec2(l*3.1-uTime*38.,vUv.x*7.))*.4;
      float core=smoothstep(.1+flow*.14,.0,x);
      float mantle=pow(max(0.,1.-x),1.8)*(.35+flow*.95);
      float threads=smoothstep(.09,.0,abs(vUv.x-.55*sin(l*1.5-uTime*17.)))+smoothstep(.09,.0,abs(vUv.x+.55*sin(l*1.5-uTime*17.)));
      float ends=smoothstep(0.,.02,vUv.y);
      vec3 c=vec3(.95,1.7,2.1)*core+vec3(.1,.55,1.25)*mantle+vec3(.4,1.,1.6)*threads*.38;
      gl_FragColor=vec4(c*ends*uPower,1.);`,
    );
    // On the floor: how broad it is.
    make(
      /* glsl */ `
      vec3 dir=uTo-uFrom; dir.y=0.; dir=normalize(dir); vec3 side=vec3(dir.z,0.,-dir.x);
      vec3 p=mix(uFrom,uTo,position.y); p.y=.05; p+=side*position.x*uHalf*1.7;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`,
      /* glsl */ `
      float x=abs(vUv.x), l=vUv.y*vLong;
      float rim=smoothstep(.2,.0,abs(x-.8));
      float dash=.65+.35*step(.45,fract(l*.9-uTime*3.));
      float body=smoothstep(.95,.0,x)*(.45+.55*n(vec2(l*1.7-uTime*12.,vUv.x*3.)));
      gl_FragColor=vec4((vec3(1.6,.2,.05)*rim*dash+vec3(.5,.16,.14)*body)*uPower*smoothstep(0.,.03,vUv.y),1.);`,
    );
    this.group.visible = false;
  }

  show(from: THREE.Vector3, to: THREE.Vector3, half: number, power: number, dt: number): void {
    const u = this.uniforms;
    this.group.visible = power > 0.01;
    u.uFrom.value.copy(from);
    u.uTo.value.copy(to);
    u.uHalf.value = half;
    u.uPower.value = power;
    u.uTime.value = (u.uTime.value + dt) % 200;
  }

  hide(): void {
    this.group.visible = false;
  }
}
