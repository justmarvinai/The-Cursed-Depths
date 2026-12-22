import { N8AOPostPass } from 'n8ao';
import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';
import type { Quality } from './quality.ts';

/** Final colour grade: warm lights, cool shadows, dark corners, and feedback for being hurt. */
class GradeEffect extends Effect {
  constructor() {
    super(
      'GradeEffect',
      /* glsl */ `
      uniform float uHurt; uniform float uLow; uniform float uFade; uniform float uTime;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c=inputColor.rgb;
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,1.08-uLow*.35);
        c+=vec3(-.006,-.001,.017)*(1.-smoothstep(0.,.35,l));
        c*=mix(vec3(1.),vec3(1.035,1.,.95),smoothstep(.25,.9,l));
        c=mix(c,c*c*(3.-2.*c),.22);
        vec2 q=(uv-.5)*vec2(1.,.92); float d=dot(q,q);
        c*=1.-smoothstep(.1,.52,d)*.72;
        float edge=smoothstep(.07,.42,d);
        float beat=.75+.25*sin(uTime*6.5);
        c=mix(c,vec3(.42,.012,.01),clamp(edge*(uHurt*.95+uLow*.42*beat),0.,.85));
        vec3 q3=fract(vec3(gl_FragCoord.xyx+fract(uTime*7.)*97.)*.1031); q3+=dot(q3,q3.yzx+33.33);
        c+=(fract((q3.x+q3.y)*q3.z)-.5)*.014;
        outputColor=vec4(c*uFade,inputColor.a);
      }`,
      {
        blendFunction: BlendFunction.NORMAL,
        uniforms: new Map<string, THREE.Uniform>([
          ['uHurt', new THREE.Uniform(0)],
          ['uLow', new THREE.Uniform(0)],
          ['uFade', new THREE.Uniform(1)],
          ['uTime', new THREE.Uniform(0)],
        ]),
      },
    );
  }
}

export class PostStack {
  readonly composer: EffectComposer;
  private readonly grade = new GradeEffect();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(scene, camera));
    if (quality.occlusion !== 'off') {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const ao = new N8AOPostPass(scene, camera, size.x, size.y);
      Object.assign(ao.configuration, {
        aoRadius: 0.9,
        intensity: 2.6,
        distanceFalloff: 0.7,
        gammaCorrection: false,
        halfRes: quality.occlusion === 'half',
        depthAwareUpsampling: true,
        color: new THREE.Color(0.012, 0.008, 0.02),
      });
      ao.setQualityMode(quality.occlusion === 'half' ? 'Medium' : 'High');
      this.composer.addPass(ao);
    }
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const bloom = new BloomEffect({
      luminanceThreshold: 0.95,
      luminanceSmoothing: 0.3,
      intensity: 1.0,
      mipmapBlur: true,
      radius: 0.74,
    });
    this.composer.addPass(quality.bloom ? new EffectPass(camera, bloom, tone, this.grade) : new EffectPass(camera, tone, this.grade));
    this.composer.addPass(new EffectPass(camera, new SMAAEffect()));
  }

  set(name: 'uHurt' | 'uLow' | 'uFade' | 'uTime', value: number): void {
    const u = this.grade.uniforms.get(name);
    if (u) u.value = value;
  }

  render(dt: number): void {
    this.composer.render(dt);
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  dispose(): void {
    this.composer.dispose();
  }
}
