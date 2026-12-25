import { ShaderPass } from 'postprocessing';
import * as THREE from 'three';
import { DARK, LANTERN, SHADOW } from '../content/tomb.ts';
import { damp } from '../shared/math.ts';
import type { World } from '../sim/world.ts';

/** How many clouds and candles the shader can look at. Both lists hold only what is near the hero. */
const MOST = { clouds: 4, halls: 4, candles: 10, dens: 6 } as const;
const NEAR = 30;

const fragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D inputBuffer; uniform highp sampler2D uDepth;
uniform mat4 uBack; uniform float uOn; uniform float uTime; uniform vec2 uHero;
uniform vec4 uNight; uniform float uNightOn; uniform vec4 uCalm;
uniform float uReach; uniform float uStarve; uniform vec4 uHalls[${MOST.halls}]; uniform float uTaken[${MOST.halls}];
uniform vec4 uClouds[${MOST.clouds}]; uniform vec4 uCandles[${MOST.candles}];
uniform vec4 uDens[${MOST.dens}]; uniform float uDenOn;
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
    for(int i=0;i<${MOST.halls};i++){
      vec2 rim=min(p.xz-uHalls[i].xy,uHalls[i].zw-p.xz);
      dark=max(dark,uTaken[i]*smoothstep(-.6,${SHADOW.edge.toFixed(2)},min(rim.x,rim.y)+(smoke-.5)*3.6));
    }
    vec2 inner=min(p.xz-uNight.xy,uNight.zw-p.xz);
    /* Walls are part of the room, so the night goes a little further than the floor. */
    dark=max(dark,uNightOn*smoothstep(-5.5,-3.5,min(inner.x,inner.y)));
    if(dark>.002){
      float away=distance(p.xz,uHero)+(smoke-.5)*.7;
      float light=(1.-smoothstep(uReach*.45,uReach,away))*(1.-uStarve*.45);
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
      c.rgb+=vec3(.020,.007,.055)*k*(1.-k)*4.*(.4+smoke)*(1.+uStarve*5.)*uOn;
      /* Without oil, fingers of darkness reach for whoever stands there. */
      float claw=pow(n(vec2(atan(p.x-uHero.x,p.z-uHero.y)*5.,away*1.1-uTime*1.6)),2.)*smoothstep(3.4,1.2,away)*smoothstep(.35,1.,away);
      c.rgb=mix(c.rgb,vec3(.012,.004,.03),claw*uStarve*.85*(1.-keep)); c.rgb+=vec3(.16,.04,.42)*claw*uStarve*.35;
    }
  }
  if(uDenOn>.5){
    /* The chambers where the carts live. Light ends at their bars: behind them only the tops of the rocks can be guessed. */
    float depth=texture2D(uDepth,vUv).r;
    vec4 w=uBack*vec4(vUv*2.-1.,depth*2.-1.,1.); vec3 p=w.xyz/w.w;
    float dark=0.;
    for(int i=0;i<${MOST.dens};i++){
      vec2 way=uDens[i].zw-uDens[i].xy; float len=max(length(way),.01); way/=len;
      vec2 q=p.xz-uDens[i].xy; float along=dot(q,way); float side=abs(dot(q,vec2(way.y,-way.x)));
      dark=max(dark,smoothstep(-.7,1.5,along+(n(p.xz*1.7)-.5)*.5)*smoothstep(len+3.8,len+2.4,along)*smoothstep(3.3,2.1,side+(n(p.xz*1.3)-.5)*.6)*step(.5,len));
    }
    if(dark>.002){
      float red=smoothstep(.08,.4,c.r-1.6*max(c.g*.9,c.b));
      float rim=smoothstep(.7,2.9,p.y+(n(p.xz*2.3)-.5)*.7);
      vec3 gone=c.rgb*(.012+rim*.5)+vec3(.0005,.0006,.0012);
      c.rgb=mix(c.rgb,mix(gone,c.rgb,red*.7),dark);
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
  private reach = 4.4;
  /** The light that somebody carries: how bright it is, where it was seen last, and how far it reaches. */
  private lamp = 0;
  private readonly carrier = new THREE.Vector3();
  /** How far the shadow has let go of each hall. */
  private readonly taken = new Map<string, number>();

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
      uReach: { value: 4.4 },
      uStarve: { value: 0 },
      uHalls: { value: vectors(MOST.halls) },
      uTaken: { value: Array.from({ length: MOST.halls }, () => 0) },
      uClouds: { value: vectors(MOST.clouds) },
      uCandles: { value: vectors(MOST.candles) },
      uDens: { value: vectors(MOST.dens) },
      uDenOn: { value: 0 },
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
    const dens = u.uDens.value as THREE.Vector4[];
    let d = 0;
    for (const track of world.hazards.tracks)
      for (const den of track.dens)
        if (den && d < dens.length && near(den, 4)) dens[d++].set(den.x, den.z, den.end[0], den.end[1]);
    u.uDenOn.value = d > 0 ? 1 : 0;
    if (d > 0) this.look(camera);
    for (; d < dens.length; d++) dens[d].set(0, 0, 0, 0);
    const clouds = u.uClouds.value as THREE.Vector4[];
    let n = 0;
    for (const c of gloom.clouds)
      if (n < clouds.length && near(c, c.radius)) clouds[n++].set(c.x, c.z, c.radius, 1);
    const halls = u.uHalls.value as THREE.Vector4[];
    const taken = u.uTaken.value as number[];
    let h = 0;
    for (const hall of gloom.halls) {
      const before = this.taken.get(hall.id) ?? (hall.free === null ? 1 : 0);
      const goal = hall.free === null ? 1 : 0;
      const now = before + (goal - before) * damp(1.1, dt);
      this.taken.set(hall.id, now);
      const [x0, z0, x1, z1] = hall.area;
      const away = Math.max(x0 - x, x - x1, z0 - z, z - z1);
      if (h >= halls.length || now < 0.01 || away > NEAR) continue;
      halls[h].set(x0, z0, x1, z1);
      taken[h++] = now;
    }
    const any = n > 0 || h > 0 || this.night > 0.004;
    for (; h < halls.length; h++) taken[h] = 0;
    for (; n < clouds.length; n++) clouds[n].w = 0;
    u.uOn.value = any ? 1 : 0;
    if (!any) return;
    const candles = u.uCandles.value as THREE.Vector4[];
    let lit = 0;
    // The light that somebody carries: only as strong as its flame.
    this.lamp += ((gloom.carried ? 1 : 0) - this.lamp) * damp(gloom.carried ? 7 : 16, dt);
    if (gloom.carried) this.carrier.set(gloom.carried.x, gloom.carried.z, gloom.carried.radius);
    if (this.lamp > 0.02) {
      const { x: lx, y: lz, z: reach } = this.carrier;
      candles[lit++].set(
        lx,
        lz,
        reach * (0.55 + this.lamp * 0.45) * (1 + Math.sin(time * 11) * 0.02),
        this.lamp,
      );
    }
    for (const c of gloom.candles)
      if (c.lit && lit < candles.length && near(c, 0))
        candles[lit++].set(c.x, c.z, c.radius * (1 + Math.sin(time * 9 + c.id * 2.1) * 0.018), 1);
    for (; lit < candles.length; lit++) candles[lit].w = 0;
    this.reach += (gloom.reach - this.reach) * damp(5, dt);
    // The last oil flickers.
    const low = Math.max(0, 1 - gloom.oil / LANTERN.low);
    const flicker = gloom.oil > 0 ? Math.sin(time * 23) * Math.sin(time * 7.3) * low * 0.16 : 0;
    u.uReach.value = this.reach * (1 + flicker);
    const starve = u.uStarve.value as number;
    u.uStarve.value = starve + ((gloom.oil === 0 && gloom.inShadow ? 1 : 0) - starve) * damp(4, dt);
    u.uNightOn.value = this.night;
    u.uTime.value = time;
    (u.uHero.value as THREE.Vector2).set(x, z);
    this.look(camera);
  }

  /** The night is over at once, for example after a jump. */
  forget(): void {
    this.night = 0;
    this.lamp = 0;
    this.taken.clear();
    this.u.uOn.value = 0;
  }
}
