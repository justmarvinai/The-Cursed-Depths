import * as THREE from 'three';
import { Rng } from '../../shared/rng.ts';
import { GLSL_NOISE } from '../materials/glslNoise.ts';
import type { LightSource } from './lights.ts';

const MAX_SOURCES = 12;

/** Floating dust, low mist and the soft halo around every lamp. */
export class Atmosphere {
  readonly group = new THREE.Group();
  private readonly positions: THREE.Vector4[] = [];
  private readonly colors: THREE.Vector3[] = [];
  private readonly halos: {
    mesh: THREE.Mesh;
    power: THREE.IUniform<number>;
    color: THREE.IUniform<THREE.Color>;
  }[] = [];
  private sources: readonly LightSource[] = [];

  constructor(amount: number, time: THREE.IUniform<number>) {
    for (let i = 0; i < MAX_SOURCES; i++) {
      this.positions.push(new THREE.Vector4(0, -99, 0, 0.01));
      this.colors.push(new THREE.Vector3());
    }
    const shared = { uTime: time, uLamp: { value: this.positions }, uLampColor: { value: this.colors } };
    const lit = /* glsl */ `
      uniform vec4 uLamp[${MAX_SOURCES}]; uniform vec3 uLampColor[${MAX_SOURCES}];
      vec3 lampLight(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<${MAX_SOURCES};i++){ float d=length(p-uLamp[i].xyz)/uLamp[i].w; s+=uLampColor[i]*pow(max(0.,1.-d),2.5); } return s; }`;

    // ---- Dust
    const count = Math.round(900 * amount);
    const rng = new Rng(5, 3);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) seeds.set([rng.next(), rng.next(), rng.next(), rng.next()], i * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    const dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uHeight: { value: 1080 } },
        vertexShader: /* glsl */ `
          attribute vec4 aSeed; varying vec3 vColor; uniform float uTime; uniform float uHeight; ${lit}
          void main(){
            float t=uTime*(.35+aSeed.w*.5);
            vec3 p=vec3(aSeed.x*28.-14.,aSeed.y*4.2,aSeed.z*18.-9.);
            p+=vec3(sin(t*.31+aSeed.y*40.)*.9,sin(t*.23+aSeed.x*50.)*.45,cos(t*.27+aSeed.z*60.)*.9);
            p.x+=t*.12; p.x=mod(p.x+14.,28.)-14.;
            float twinkle=.55+.45*sin(uTime*(1.+aSeed.x*2.)+aSeed.z*40.);
            vColor=(lampLight(p)*1.5+vec3(.012,.016,.026))*twinkle*(.4+aSeed.w);
            vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
            gl_PointSize=(.022+aSeed.w*.035)*projectionMatrix[1][1]*uHeight*.5/-mv.z;
          }`,
        fragmentShader:
          'varying vec3 vColor; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d); gl_FragColor=vec4(vColor*a,1.); }',
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    dust.frustumCulled = false;
    dust.name = 'dust';
    this.group.add(dust);

    // ---- Mist: two thin layers that take on the colour of the nearest lamp
    for (const [i, y] of [0.22, 0.62].entries()) {
      const mist = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 19).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({
          uniforms: { ...shared, uLayer: { value: i } },
          vertexShader:
            'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
          fragmentShader: /* glsl */ `
            varying vec3 vP; uniform float uTime; uniform float uLayer; ${GLSL_NOISE} ${lit}
            void main(){
              vec2 p=vP.xz*.24+vec2(uTime*.018,uTime*.007)*(1.+uLayer)+uLayer*7.;
              float n=fbm(p+fbm(p*1.7+uTime*.01,64.,3.,2)*.5,64.,1.,4);
              float a=smoothstep(-.12,.5,n);
              vec3 c=lampLight(vP)*.5+vec3(.016,.021,.036);
              gl_FragColor=vec4(c*a*.2,1.);
            }`,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      mist.position.y = y;
      mist.renderOrder = 5;
      this.group.add(mist);
    }

    // ---- Halos
    for (let i = 0; i < MAX_SOURCES; i++) {
      const power = { value: 0 };
      const color = { value: new THREE.Color() };
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          uniforms: { uPower: power, uColor: color },
          vertexShader:
            'varying vec2 vUv; void main(){ vUv=uv*2.-1.; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.z+=.6; vec2 s=vec2(length(modelMatrix[0].xyz)); gl_Position=projectionMatrix*(mv+vec4(position.xy*s,0.,0.)); }',
          fragmentShader:
            'varying vec2 vUv; uniform float uPower; uniform vec3 uColor; void main(){ float d=length(vUv); float a=pow(max(0.,1.-d),2.6)+pow(max(0.,1.-d*2.6),3.)*1.4; gl_FragColor=vec4(uColor*a*uPower,1.); }',
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      halo.renderOrder = 6;
      halo.visible = false;
      this.group.add(halo);
      this.halos.push({ mesh: halo, power, color });
    }
  }

  /** Moves mist, dust and halos to the lamps of another room. */
  place(sources: readonly LightSource[]): void {
    this.sources = sources;
    for (let i = 0; i < MAX_SOURCES; i++) {
      const s = sources[i];
      const halo = this.halos[i];
      halo.mesh.visible = s !== undefined;
      this.colors[i].set(0, 0, 0);
      if (!s) {
        this.positions[i].set(0, -99, 0, 0.01);
        continue;
      }
      this.positions[i].set(s.position.x, s.position.y, s.position.z, s.reach);
      halo.color.value.copy(s.color);
      halo.mesh.position.copy(s.position);
      halo.mesh.scale.setScalar(s.kind === 'lantern' ? 3.6 : 3.4);
    }
  }

  update(): void {
    this.sources.forEach((s, i) => {
      const k = s.strength * s.flicker;
      this.colors[i]?.set(s.color.r * k, s.color.g * k, s.color.b * k);
      this.halos[i].power.value = (s.kind === 'lantern' ? 0.42 : 0.26) * Math.sqrt(s.strength) * s.flicker;
    });
  }
}
