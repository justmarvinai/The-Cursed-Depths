import { ShaderPass } from 'postprocessing';
import * as THREE from 'three';
import { CANDLE, DARK } from '../content/tomb.ts';
import { damp } from '../shared/math.ts';
import type { World } from '../sim/world.ts';

/** How many clouds and candles the shader can look at. Both lists hold only what is near the hero. */
const MOST = { clouds: 4, candles: 9 } as const;
/** Metres that the hero's own light reaches in the dark. */
const LANTERN = 4.4;
const NEAR = 30;

const fragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D inputBuffer; uniform highp sampler2D uDepth;
uniform mat4 uBack; uniform float uOn; uniform float uTime; uniform vec2 uHero;
uniform vec4 uNight; uniform float uNightOn; uniform vec4 uCalm;
uniform vec4 uClouds[${MOST.clouds}]; uniform vec4 uCandles[${MOST.candles}];
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec4 c=texture2D(inputBuffer,vUv);
  bvec3 good=bvec3(c.r>=0.&&c.r<1e4,c.g>=0.&&c.g<1e4,c.b>=0.&&c.b<1e4);
  if(!all(good)) c=vec4(0.,0.,0.,1.);
  if(uOn>.001||uCalm.w>.001){
    float depth=texture2D(uDepth,vUv).r;
    vec4 w=uBack*vec4(vUv*2.-1.,depth*2.-1.,1.); vec3 p=w.xyz/w.w;
    if(uCalm.w>.001){
      /* Everything violet loses its colour and most of its light, from the middle outwards. At the edge it flares up once more. */
      float far=distance(p.xz,uCalm.xy)+(n(p.xz*.8)-.5)*1.6-uCalm.z;
      float violet=smoothstep(.12,.62,(c.b-c.g*1.12)/max(c.b,1e-3))*smoothstep(-.1,.3,(c.r-c.g)/max(c.b,1e-3)+.12);
      float grey=dot(c.rgb,vec3(.3,.4,.3));
      c.rgb=mix(c.rgb,vec3(.5,.62,.86)*grey*.2/(1.+grey*8.),violet*smoothstep(0.,-2.6,far)*uCalm.w);
      c.rgb+=vec3(.75,.85,1.2)*grey*violet*exp(-far*far*.9)*2.2*uCalm.w;
    }
  }
  if(uOn>.001){
    float depth=texture2D(uDepth,vUv).r;
    vec4 w=uBack*vec4(vUv*2.-1.,depth*2.-1.,1.); vec3 p=w.xyz/w.w;
    float smoke=n(p.xz*.55+vec2(uTime*.16,-uTime*.11))*.6+n(p.xz*1.5-vec2(uTime*.21,uTime*.13))*.4;
    float dark=0.;
    for(int i=0;i<${MOST.clouds};i++){
      vec4 k=uClouds[i];
      dark=max(dark,k.w*smoothstep(-.35,${DARK.edge.toFixed(2)},k.z-distance(p.xz,k.xy)+(smoke-.5)*2.2));
    }
    vec2 inner=min(p.xz-uNight.xy,uNight.zw-p.xz);
    /* Walls are part of the room, so the night goes a little further than the floor. */
    dark=max(dark,uNightOn*smoothstep(-5.5,-3.5,min(inner.x,inner.y)));
    if(dark>.002){
      float away=distance(p.xz,uHero)+(smoke-.5)*.7;
      float light=1.-smoothstep(${(LANTERN * 0.45).toFixed(2)},${LANTERN.toFixed(2)},away);
      for(int i=0;i<${MOST.candles};i++){
        vec4 k=uCandles[i];
        light=max(light,k.w*(1.-smoothstep(k.z*.62,k.z*1.12,distance(p.xz,k.xy)+(smoke-.5)*.9)));
      }
      float k=dark*(1.-light);
      float l=dot(c.rgb,vec3(.2126,.7152,.0722));
      /* Eyes, fire and warnings on the floor can still be seen. Everything else is only a shape. */
      float bright=smoothstep(.9,2.6,l);
      float red=smoothstep(.06,.3,c.r-1.7*max(c.g*.9,c.b));
      /* So can everything that the void itself lights: nobody may be hit by something they could not see. */
      float curse=smoothstep(.4,1.2,max(c.r,c.b)-1.5*c.g);
      float keep=clamp(max(max(bright*.75,red*.85),curse*.8),0.,1.);
      vec3 gone=c.rgb*vec3(.026,.022,.03)+vec3(.0012,.0007,.0021)*(.4+smoke);
      c.rgb=mix(c.rgb,mix(gone,c.rgb,keep),k*uOn);
      /* The line where the light ends has a hem of violet. */
      c.rgb+=vec3(.020,.007,.055)*k*(1.-k)*4.*(.4+smoke)*uOn;
    }
  }
  gl_FragColor=c;
}`;

/**
 * Two things every pixel needs before bloom runs. Invalid ones become black: one of them is enough to darken the
 * whole screen, because bloom spreads it, and graphics cards differ in when they produce them. And whatever stands
 * in the dark disappears, however many lamps shine on it.
 */
export class DarkPass extends ShaderPass {
  private readonly u: Record<string, THREE.IUniform>;
  private readonly back = new THREE.Matrix4();
  private night = 0;

  constructor() {
    const vectors = (count: number): THREE.Vector4[] =>
      Array.from({ length: count }, () => new THREE.Vector4(0, 0, 1, 0));
    const uniforms: Record<string, THREE.IUniform> = {
      inputBuffer: { value: null },
      uDepth: { value: null },
      uBack: { value: new THREE.Matrix4() },
      uOn: { value: 0 },
      uTime: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uNight: { value: new THREE.Vector4() },
      uNightOn: { value: 0 },
      uCalm: { value: new THREE.Vector4() },
      uClouds: { value: vectors(MOST.clouds) },
      uCandles: { value: vectors(MOST.candles) },
    };
    super(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader:
          'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }',
        fragmentShader: fragment,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.u = uniforms;
    this.needsDepthTexture = true;
  }

  override setDepthTexture(texture: THREE.Texture | null): void {
    this.u.uDepth.value = texture;
  }

  /** The purple light goes out in a circle that grows. Radius 0 is the world as it always was. */
  calm(camera: THREE.PerspectiveCamera, x: number, z: number, radius: number): void {
    (this.u.uCalm.value as THREE.Vector4).set(x, z, radius, radius > 0 ? 1 : 0);
    if (radius <= 0) return;
    this.look(camera);
  }

  /** From the picture back to the world. */
  private look(camera: THREE.PerspectiveCamera): void {
    camera.updateMatrixWorld();
    this.back.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    (this.u.uBack.value as THREE.Matrix4).copy(this.back);
  }

  /** Where it is dark in this moment. Costs nothing where there is no darkness. */
  watch(world: World, camera: THREE.PerspectiveCamera, x: number, z: number, time: number, dt: number): void {
    const { u } = this;
    const { gloom } = world;
    this.night += ((gloom.night ? 1 : 0) - this.night) * damp(gloom.night ? 2.6 : 1.5, dt);
    if (gloom.night) (u.uNight.value as THREE.Vector4).set(...gloom.night);
    const near = (t: { x: number; z: number }, reach: number): boolean =>
      Math.abs(t.x - x) < NEAR + reach && Math.abs(t.z - z) < NEAR + reach;
    const clouds = u.uClouds.value as THREE.Vector4[];
    let n = 0;
    for (const c of gloom.clouds)
      if (n < clouds.length && near(c, c.radius)) clouds[n++].set(c.x, c.z, c.radius, 1);
    const any = n > 0 || this.night > 0.004;
    for (; n < clouds.length; n++) clouds[n].w = 0;
    u.uOn.value = any ? 1 : 0;
    if (!any) return;
    const candles = u.uCandles.value as THREE.Vector4[];
    let lit = 0;
    for (const c of gloom.candles)
      if (c.lit && lit < candles.length && near(c, 0))
        candles[lit++].set(c.x, c.z, CANDLE.radius * (1 + Math.sin(time * 9 + c.id * 2.1) * 0.018), 1);
    for (; lit < candles.length; lit++) candles[lit].w = 0;
    u.uNightOn.value = this.night;
    u.uTime.value = time;
    (u.uHero.value as THREE.Vector2).set(x, z);
    this.look(camera);
  }

  /** The night is over at once, for example after a jump. */
  forget(): void {
    this.night = 0;
    this.u.uOn.value = 0;
  }
}
