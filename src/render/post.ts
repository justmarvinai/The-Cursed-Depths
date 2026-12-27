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
import { DarkPass } from './darkPass.ts';
import type { Quality } from './quality.ts';

/** Final colour grade: warm lights, cool shadows, dark corners, and feedback for being hurt. */
class GradeEffect extends Effect {
  constructor() {
    super(
      'GradeEffect',
      /* glsl */ `
      uniform float uHurt; uniform float uLow; uniform float uFade; uniform float uTime; uniform float uSlow; uniform float uFrost; uniform float uHeat; uniform float uDawn; uniform float uBeyond;
      /* Hot air bends the light. It rises, and it is stronger far away than near the hero. */
      void mainUv(inout vec2 uv){
        if(uHeat>.001){
          vec2 p=uv*vec2(1.78,1.);
          float a=sin(p.y*94.-uTime*6.1+sin(p.x*21.+uTime*.9)*2.1), b=sin(p.y*51.-uTime*4.3+sin(p.x*33.-uTime*1.3)*1.7);
          float far=.35+.65*smoothstep(.02,.24,dot(uv-vec2(.5,.44),uv-vec2(.5,.44)));
          uv.x+=(a*.6+b)*.00062*uHeat*far;
        }
      }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c=inputColor.rgb;
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,1.08-uLow*.35);
        c+=vec3(-.006,-.001,.017)*(1.-smoothstep(0.,.35,l))*(1.-uDawn);
        c*=mix(vec3(1.),vec3(1.035,1.,.95),smoothstep(.25,.9,l));
        c=mix(c,c*c*(3.-2.*c),.22);
        c=mix(c,vec3(l)*vec3(1.12,1.02,.72)+vec3(.012,.008,0.),uSlow*.62);
        if(uBeyond>.001){
          /* Behind the mirror there are no colours. What is dark here shines a little there. */
          float turned=l*.95+.018*(1.-smoothstep(0.,.2,l));
          c=mix(c,vec3(turned)*vec3(.58,.76,1.22)+max(vec3(0.),c-vec3(l))*vec3(.1,.35,.9),uBeyond*.88);
        }
        vec2 q=(uv-.5)*vec2(1.,.92); float d=dot(q,q);
        c*=1.-smoothstep(.1,.52,d)*(.72-.4*uDawn);
        float edge=smoothstep(.07,.42,d);
        float beat=.75+.25*sin(uTime*6.5);
        c=mix(c,vec3(.42,.012,.01),clamp(edge*(uHurt*.7+uLow*.42*beat),0.,.85));
        if(uBeyond>.001){
          /* Pale mist creeps in from all sides. */
          vec2 g=(uv-.5)*vec2(1.78,1.); float k=0.; float s=.5;
          for(int i=0;i<3;i++){ vec2 w=g*(3.+float(i)*4.)+vec2(uTime*.11,-uTime*.07)*(1.+float(i)); w+=sin(w.yx*1.6+uTime*.3)*.7; k+=s*(sin(w.x)*cos(w.y)*.5+.5); s*=.5; }
          float veil=smoothstep(.09,.4,d+(k-.45)*.12);
          c=mix(c,vec3(.2,.27,.44)*(.5+k*.8),veil*.4*uBeyond);
        }
        if(uFrost>.001){
          /* Ice flowers grow from the edges of the picture. */
          vec2 g=(uv-.5)*vec2(1.78,1.); float k=0.; float s=1.;
          for(int i=0;i<4;i++){ vec2 w=g*(6.+float(i)*8.); w+=sin(w.yx*1.7+float(i)*2.3)*.8; k+=s*(1.-abs(sin(w.x+w.y*.4)*cos(w.y-w.x*.3))); s*=.66; }
          k=clamp(k/2.4,0.,1.);
          float rim=min(.89-abs(g.x),.5-abs(g.y));
          float deep=uFrost*uFrost*.2+uFrost*.05;
          float grow=smoothstep(deep,deep*.15,rim-(k-.55)*.22*uFrost);
          c=mix(c,vec3(.3,.58,.78)*(.28+pow(k,5.)*1.1),grow*.72);
        }
        vec3 q3=fract(vec3(gl_FragCoord.xyx+fract(uTime*7.)*97.)*.1031); q3+=dot(q3,q3.yzx+33.33);
        c+=(fract((q3.x+q3.y)*q3.z)-.5)*.008;
        outputColor=vec4(c*uFade,inputColor.a);
      }`,
      {
        blendFunction: BlendFunction.NORMAL,
        uniforms: new Map<string, THREE.Uniform>([
          ['uHurt', new THREE.Uniform(0)],
          ['uLow', new THREE.Uniform(0)],
          ['uFade', new THREE.Uniform(1)],
          ['uTime', new THREE.Uniform(0)],
          ['uSlow', new THREE.Uniform(0)],
          ['uFrost', new THREE.Uniform(0)],
          ['uHeat', new THREE.Uniform(0)],
          ['uDawn', new THREE.Uniform(0)],
          ['uBeyond', new THREE.Uniform(0)],
        ]),
      },
    );
  }
}

export class PostStack {
  readonly composer: EffectComposer;
  readonly dark = new DarkPass();
  private readonly grade = new GradeEffect();

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    quality: Quality,
  ) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(scene, camera));
    if (quality.occlusion !== 'off') {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const ao = new N8AOPostPass(scene, camera, size.x, size.y);
      // It would draw everything transparent two more times, only to keep it free of these faint shadows.
      ao.autoDetectTransparency = false;
      Object.assign(ao.configuration, {
        transparencyAware: false,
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
    this.composer.addPass(this.dark);
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const bloom = new BloomEffect({
      luminanceThreshold: 0.95,
      luminanceSmoothing: 0.3,
      intensity: 1.0,
      mipmapBlur: true,
      radius: 0.74,
    });
    this.composer.addPass(
      quality.bloom
        ? new EffectPass(camera, bloom, tone, this.grade)
        : new EffectPass(camera, tone, this.grade),
    );
    this.composer.addPass(new EffectPass(camera, new SMAAEffect()));
  }

  set(
    name: 'uHurt' | 'uLow' | 'uFade' | 'uTime' | 'uSlow' | 'uFrost' | 'uHeat' | 'uDawn' | 'uBeyond',
    value: number,
  ): void {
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
