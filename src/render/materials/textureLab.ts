import * as THREE from 'three';
import { GLSL_NOISE } from './glslNoise.ts';

/** Colour with height, and normal with roughness and occlusion. */
export interface Surface {
  color: THREE.Texture;
  normal: THREE.Texture;
}

const VERTEX = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

/** Draws textures on the graphics card. Nothing is downloaded. */
export class TextureLab {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly anisotropy: number;

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    this.scene.add(this.quad);
    this.quad.frustumCulled = false;
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  private draw(
    target: THREE.WebGLRenderTarget,
    fragment: string,
    uniforms: Record<string, THREE.IUniform>,
  ): void {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: fragment,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    material.dispose();
  }

  private target(size: number, float: boolean): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(size, size, {
      type: float ? THREE.HalfFloatType : THREE.UnsignedByteType,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: float ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: !float,
      depthBuffer: false,
      anisotropy: this.anisotropy,
    });
  }

  /** `body` must define `vec4 pixel(vec2 uv)`. */
  plain(size: number, body: string): THREE.Texture {
    const t = this.target(size, false);
    this.draw(t, `varying vec2 vUv;${GLSL_NOISE}${body} void main(){ gl_FragColor=pixel(vUv); }`, {});
    return t.texture;
  }

  /**
   * `body` must define `void surface(vec2 uv, out vec3 color, out float height, out float rough)`.
   * Colours are linear light. `relief` is the height of the pattern relative to its width.
   */
  surface(size: number, body: string, relief: number): Surface {
    const raw = this.target(size, true);
    const rough = this.target(size, true);
    const head = `varying vec2 vUv;${GLSL_NOISE}${body}`;
    const call = 'vec3 c; float h; float r; surface(vUv,c,h,r);';
    this.draw(raw, `${head} void main(){ ${call} gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),h); }`, {});
    this.draw(rough, `${head} void main(){ ${call} gl_FragColor=vec4(r); }`, {});
    const color = this.target(size, false);
    this.draw(color, 'varying vec2 vUv; uniform sampler2D a; void main(){ gl_FragColor=texture2D(a,vUv); }', {
      a: { value: raw.texture },
    });
    const normal = this.target(size, false);
    this.draw(
      normal,
      `varying vec2 vUv; uniform sampler2D a; uniform sampler2D b; uniform float px; uniform float k;
      float H(float x,float y){ return texture2D(a,vUv+vec2(x,y)*px).a; }
      void main(){
        float gx=(H(1.,0.)-H(-1.,0.))*.5+(H(2.,0.)-H(-2.,0.))*.125, gy=(H(0.,1.)-H(0.,-1.))*.5+(H(0.,2.)-H(0.,-2.))*.125;
        vec3 n=normalize(vec3(-gx*k,-gy*k,1.));
        float here=H(0.,0.), o=0.;
        for(int i=0;i<16;i++){ float t=float(i)*2.399963; float r=3.+float(i)*1.7; o+=clamp((H(cos(t)*r,sin(t)*r)-here)*2.2,0.,.5); }
        gl_FragColor=vec4(n.xy*.5+.5, texture2D(b,vUv).r, clamp(1.-o/16.*3.,0.,1.));
      }`,
      {
        a: { value: raw.texture },
        b: { value: rough.texture },
        px: { value: 1 / size },
        k: { value: relief * size },
      },
    );
    raw.dispose();
    rough.dispose();
    return { color: color.texture, normal: normal.texture };
  }
}

/** Fine surface relief for sculpted models: stone, cloth, leather, wood grain in one texture. */
export const DETAIL_GLSL = /* glsl */ `
vec4 pixel(vec2 uv){
  float stone=.5+fbm(uv*10.,10.,1.,5)*.7-smoothstep(.06,.0,cells(uv*5.+fbm(uv*8.,8.,4.,3)*.25,5.,.9,2.).y)*.35;
  vec2 w=uv*96.; float weave=(sin(w.x*3.14159)*sin(w.y*3.14159))*.5+.5;
  float cloth=.5+fbm(uv*7.,7.,9.,5)*.62+(weave-.5)*.16;
  vec3 c=cells(uv*38.+fbm(uv*10.,10.,3.,2)*.4,38.,.9,5.);
  float leather=.44+smoothstep(.0,.2,c.y)*.14+fbm(uv*8.,8.,12.,5)*.62;
  float wood=.5+fbm(vec2(uv.x*30.,uv.y*2.),vec2(30.,2.),20.,4)*.55+(sin((uv.x*18.+gnoise(vec2(uv.x*3.,uv.y*2.),vec2(3.,2.),30.)*1.6)*6.2831853)*.5)*.22;
  return vec4(stone,cloth,leather,wood);
}`;
