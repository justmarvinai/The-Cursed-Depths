import * as THREE from 'three';

export interface GlassUniforms extends Record<string, THREE.IUniform> {
  uColor: THREE.IUniform<THREE.Color>;
  /** 0 is invisible. */
  uPower: THREE.IUniform<number>;
  /** 0 to 1: how many cracks run through it. */
  uCrack: THREE.IUniform<number>;
  /** How much of it stays visible where one looks straight through. */
  uBody: THREE.IUniform<number>;
}
export type GlassMaterial = THREE.ShaderMaterial & { uniforms: GlassUniforms };

/** Clear ice: bright at the edges, with a glint on every facet. For panes, wards and whoever stands frozen inside. */
export function createGlassMaterial(color = 0x9fdcff, body = 0.16): GlassMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: 1 },
      uCrack: { value: 0 },
      uBody: { value: body },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW; varying vec3 vP;
      void main(){
        vec4 p=vec4(position,1.); vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
        #endif
        p=modelMatrix*p; vN=mat3(modelMatrix)*n; vW=p.xyz; vP=position;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW; varying vec3 vP;
      uniform vec3 uColor; uniform float uPower; uniform float uCrack; uniform float uBody;
      vec3 h3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
      float cracks(vec3 p){
        vec3 i=floor(p),f=fract(p); float a=9.,b=9.;
        for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
          vec3 g=vec3(x,y,z); vec3 r=g+h3(i+g)-f; float d=dot(r,r);
          if(d<a){ b=a; a=d; } else if(d<b) b=d;
        }
        return sqrt(b)-sqrt(a);
      }
      void main(){
        vec3 n=normalize(vN+vec3(1e-5)); vec3 v=normalize(cameraPosition-vW);
        float f=1.-clamp(abs(dot(n,v)),0.,1.);
        float glint=h3(floor(n*7.+.5)).x;
        float spec=pow(max(dot(n,normalize(v+vec3(-.35,.8,.4))),0.),26.);
        float c=cracks(vP*3.1+2.);
        float line=smoothstep(.07,.0,c)*step(h3(floor(vP*1.7+9.)).y,.12+uCrack);
        float veil=smoothstep(.25,.9,h3(floor(vP*9.)).z)*.05;
        vec3 deep=uColor*vec3(.22,.42,.62);
        vec3 col=mix(deep,uColor,f*f*.8+glint*.2)*.62+vec3(.75,.92,1.)*(spec*.8+line*.7+pow(f,6.)*.5);
        float a=(uBody+f*f*.62+glint*.1+line*.5+spec*.6+veil)*uPower;
        gl_FragColor=vec4(col,clamp(a,0.,.94));
      }`,
    transparent: true,
    depthWrite: false,
  }) as GlassMaterial;
}

/** A lump of ice with flat facets, one metre in radius. Every facet has its own light. */
export function iceShell(rough = 0.09, detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const s =
      Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) *
      43758.5453;
    const k = 1 + (s - Math.floor(s) - 0.5) * 2 * rough;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}
