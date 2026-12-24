import * as THREE from 'three';
import { damp } from '../../shared/math.ts';
import { Rng } from '../../shared/rng.ts';
import { GLSL_NOISE } from '../materials/glslNoise.ts';
import type { LightSlot } from './lights.ts';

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
  private readonly center: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2() };
  private readonly density: THREE.IUniform<number> = { value: 1 };
  private readonly heat: THREE.IUniform<number> = { value: 0 };
  private readonly spores: THREE.IUniform<number> = { value: 0 };
  private readonly dawn: THREE.IUniform<number> = { value: 0 };
  private readonly mists: THREE.Mesh[] = [];
  private goal = 1;

  constructor(amount: number, time: THREE.IUniform<number>) {
    for (let i = 0; i < MAX_SOURCES; i++) {
      this.positions.push(new THREE.Vector4(0, -99, 0, 0.01));
      this.colors.push(new THREE.Vector3());
    }
    const shared = {
      uTime: time,
      uCenter: this.center,
      uDensity: this.density,
      uHeat: this.heat,
      uSpores: this.spores,
      uDawn: this.dawn,
      uLamp: { value: this.positions },
      uLampColor: { value: this.colors },
    };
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
          attribute vec4 aSeed; varying vec3 vColor; uniform vec2 uCenter; uniform float uTime; uniform float uHeight; uniform float uHeat; uniform float uSpores; uniform float uDawn; ${lit}
          void main(){
            float t=uTime*(.35+aSeed.w*.5);
            vec3 p=vec3(aSeed.x*28.-14.,aSeed.y*4.2,aSeed.z*18.-9.);
            p+=vec3(sin(t*.31+aSeed.y*40.)*.9,sin(t*.23+aSeed.x*50.)*.45,cos(t*.27+aSeed.z*60.)*.9);
            p.x+=t*.12;
            /* In a world of fire most specks are ash that falls, and some are embers that rise. */
            float ember=uHeat*step(.8,aSeed.w);
            /* In the jungle some of them are alive: small lights that wander and go out for a moment. */
            float fly=uSpores*step(.86,aSeed.w);
            p.xz+=fly*vec2(sin(uTime*(.5+aSeed.x)+aSeed.z*30.),cos(uTime*(.4+aSeed.z)+aSeed.x*30.))*.8;
            p.y=mix(p.y,mod(aSeed.y*4.4+(ember>.5?1.:-.42)*t,4.4),uHeat);
            /* The same few specks surround the camera wherever it goes. */
            p.x=mod(p.x-uCenter.x+14.,28.)-14.+uCenter.x; p.z=mod(p.z-uCenter.y+9.,18.)-9.+uCenter.y;
            float twinkle=.55+.45*sin(uTime*(1.+aSeed.x*2.)+aSeed.z*40.);
            vColor=(lampLight(p)*1.5+vec3(.012,.016,.026)+vec3(.2,.12,.05)*uDawn)*mix(twinkle,.8,uHeat*.6)*(.4+aSeed.w);
            vColor=mix(vColor,vec3(2.6,.62,.07)*twinkle*smoothstep(4.3,2.6,p.y)*smoothstep(0.,.5,p.y),ember);
            vColor=mix(vColor,(aSeed.x>.8?vec3(1.7,.42,1.05):vec3(.34,1.5,.72))*pow(.5+.5*sin(uTime*(.7+aSeed.y)+aSeed.x*60.),3.)*1.3,fly);
            vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
            gl_PointSize=(.022+aSeed.w*.035)*(1.+uHeat*.45*(1.-ember)+uSpores*.35)*projectionMatrix[1][1]*uHeight*.5/-mv.z;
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
        new THREE.PlaneGeometry(34, 21).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({
          uniforms: { ...shared, uLayer: { value: i } },
          vertexShader:
            'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
          fragmentShader: /* glsl */ `
            varying vec3 vP; uniform float uTime; uniform float uLayer; uniform float uDensity; uniform float uDawn; ${GLSL_NOISE} ${lit}
            void main(){
              vec2 p=vP.xz*.24+vec2(uTime*.018,uTime*.007)*(1.+uLayer)+uLayer*7.;
              float n=fbm(p+fbm(p*1.7+uTime*.01,64.,3.,2)*.5,64.,1.,4);
              float a=smoothstep(-.12-.12*(uDensity-1.),.5,n)*uDensity;
              vec3 c=lampLight(vP)*.5+vec3(.016,.021,.036)+vec3(.34,.24,.15)*uDawn*smoothstep(-10.,-6.5,vP.z);
              gl_FragColor=vec4(c*a*.2,1.);
            }`,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      mist.position.y = y;
      mist.renderOrder = 5;
      mist.frustumCulled = false;
      this.mists.push(mist);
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

  /** Dust turns into ash and embers. */
  setHeat(hot: boolean): void {
    this.heat.value = hot ? 1 : 0;
  }

  /** 1: the mist over the meadows and the specks in the air have caught the sun. */
  setDawn(amount: number): void {
    this.dawn.value = amount;
  }

  /** Some of the dust begins to glow and to wander. */
  setSpores(alive: boolean): void {
    this.spores.value = alive ? 1 : 0;
  }

  /** 1 is normal, more is thicker. */
  setMist(amount: number, now = false): void {
    this.goal = amount;
    if (now) this.density.value = amount;
  }

  /** Follows the camera and takes over the lamps that shine right now. */
  update(slots: readonly LightSlot[], x: number, z: number, dt: number): void {
    this.center.value.set(x, z);
    for (const m of this.mists) {
      m.position.x = x;
      m.position.z = z;
    }
    this.density.value += (this.goal - this.density.value) * damp(1.4, dt);
    for (let i = 0; i < MAX_SOURCES; i++) {
      const slot = slots[i];
      const s = slot?.source;
      const halo = this.halos[i];
      halo.mesh.visible = s !== null && s !== undefined && slot.fade > 0;
      if (!s) {
        this.colors[i].set(0, 0, 0);
        this.positions[i].set(0, -99, 0, 0.01);
        continue;
      }
      const k = s.strength * slot.flicker * slot.fade;
      this.colors[i].set(s.color.r * k, s.color.g * k, s.color.b * k);
      this.positions[i].set(s.position.x, s.position.y, s.position.z, s.reach);
      halo.color.value.copy(s.color);
      halo.mesh.position.copy(s.position);
      halo.mesh.scale.setScalar(
        s.kind === 'crystal' || s.kind === 'ice' ? 3.4 : s.kind === 'fire' ? 5.2 : 3.6,
      );
      halo.power.value =
        (s.kind === 'crystal' ? 0.26 : s.kind === 'ice' ? 0.2 : 0.42) *
        Math.sqrt(s.strength) *
        slot.flicker *
        slot.fade;
    }
  }
}
