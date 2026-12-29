import * as THREE from 'three';
import { CLASS, CLASSES, type HeroClass } from '../content/classes.ts';
import { COSMETIC, COSMETICS, type CosmeticId } from '../content/cosmetics.ts';
import { PIECES, type Piece, TIERS } from '../content/gear.ts';
import { ARMS, armourModel, trimModel } from '../content/wardrobe.ts';
import { isPair, WEAPONS } from '../content/weapons.ts';
import { lerpAngle } from '../shared/math.ts';
import { fbm } from '../shared/noise.ts';
import type { Player } from '../sim/entities/player.ts';
import { HeroActor } from './characters/heroActor.ts';
import { type Attire, armOf, showMake } from './characters/outfit.ts';
import { createSculptMaterial, type SculptMaterial } from './materials/sculptMaterial.ts';
import { displayMesh, displayOf } from './models/display.ts';
import type { ModelLibrary } from './models/library.ts';
import { groundHeight } from './scene/ground.ts';

const ICON = 192;
/** Small things that the interface shows, too. */
const THINGS = ['scrap', 'core'] as const;
const RAD = Math.PI / 180;

/** How a piece is held up for its picture: turned around itself, tipped towards us, leaning to the side. */
type Pose = readonly [yaw: number, pitch: number, roll: number];
const BLADE: Pose = [0, 0, -45];
const POSES: Readonly<Record<Exclude<Piece, 'weapon'> | 'hat' | 'face' | 'back' | 'thing', Pose>> = {
  helmet: [-30, 10, 0],
  chest: [-22, 8, 0],
  gloves: [0, 16, 0],
  trousers: [-16, 4, 0],
  boots: [-38, 20, 0],
  hat: [-26, 12, 0],
  face: [-14, 4, 0],
  back: [150, 8, 0],
  thing: [-24, 24, 0],
};

/** Tones of the finished picture: the same curve as the game, a little light around bright metal, and a dark niche. */
const DEVELOP = /* glsl */ `
varying vec2 vUv; uniform sampler2D uMap; uniform float uNiche; uniform float uExposure; uniform vec2 uStep;
vec3 aces(vec3 c){
  c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c*uExposure/.6;
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
}
vec4 blurred(float lod){ return textureLod(uMap,vUv,lod+(uStep.x>0.?1.:0.)); }
void main(){
  vec4 c=texture2D(uMap,vUv);
  vec3 glow=(blurred(3.)+blurred(4.)+blurred(5.)).rgb/3.;
  glow=min(max(glow-(uNiche>.5?.55:.16),0.)*(uNiche>.5?.4:.55),vec3(.8));
  float a=c.a;
  if(uNiche>.5){
    vec2 q=(vUv-vec2(.5,.56))*vec2(1.5,1.05); float d=length(q);
    vec3 back=mix(vec3(.105,.066,.042),vec3(.008,.006,.007),smoothstep(.0,.78,d));
    back+=vec3(.05,.025,.09)*smoothstep(.7,.0,length((vUv-vec2(.95,.12))*vec2(1.1,1.)))*.6;
    /* Four points for one: each gets its brightness first, or a single spark would win against its neighbours. */
    vec3 sum=vec3(0.);
    for(int i=0;i<4;i++){
      vec4 s=textureLod(uMap,vUv+uStep*vec2(i%2==0?-.5:.5,i<2?-.5:.5),0.);
      sum+=aces(max(s.rgb+back*(1.-s.a)+glow,0.));
    }
    c.rgb=sum/4.; a=1.;
  } else {
    a=clamp(a+dot(glow,vec3(.6)),0.,1.);
    c.rgb=(c.rgb+glow)/max(a,1e-4);
  }
  vec3 o=uNiche>.5?c.rgb:aces(max(c.rgb,0.));
  if(uNiche>.5){ vec2 v=vUv-.5; o*=1.-smoothstep(.12,.46,dot(v,v)*1.4)*.85; }
  o=mix(o*12.92,1.055*pow(max(o,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),o));
  gl_FragColor=vec4(o,a);
}`;

/** What an icon shows: a model, perhaps with what Runa adds in a deeper stage. */
interface Drawn {
  name: string;
  trim: string | null;
  tier: number;
  pair: boolean;
  pose: Pose;
}
const keyOf = (d: Drawn): string => (d.tier > 1 ? `${d.name}*${d.tier}` : d.name);

/** A worn round of stone to stand on. Its top is flat, at height 0. */
function boulder(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.66, 0.78, 0.3, 46, 7);
  g.translate(0, -0.15, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (Math.hypot(x, z) < 0.1) continue;
    const n = fbm(x * 3.1, y * 5 + 7, z * 3.1, 4) + (Math.abs(((y + 0.15) * 20) % 2) < 0.4 ? -0.05 : 0.05);
    const k = 1 + (n - 0.1) * 0.13;
    p.setXYZ(i, x * k, y > -0.01 ? y - Math.abs(n) * 0.02 : y, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Paints the small pictures of the interface with the real models: one icon for every piece of equipment,
 * and the hero in front of a dark niche.
 */
export class Portraits {
  /** Where the hero in the niche looks. The player turns it with the mouse. */
  turn = -0.42;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly library: ModelLibrary;
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.PerspectiveCamera(22, 0.5, 1, 20);
  private readonly lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  private readonly hero: HeroActor;
  private readonly stand: THREE.Mesh;
  private readonly shelf = new THREE.Group();
  private readonly piece: THREE.Mesh;
  private readonly twin: THREE.Mesh;
  private readonly key = new THREE.DirectionalLight(0xffdcb4, 3.6);
  private readonly rim = new THREE.DirectionalLight(0x8fa6ff, 1.9);
  private readonly raw: THREE.WebGLRenderTarget;
  private readonly small: THREE.WebGLRenderTarget;
  private readonly large: THREE.WebGLRenderTarget;
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly icons: Map<string, string>;
  private names: readonly Drawn[] = [];
  private readonly trim: THREE.Mesh;
  private readonly look: SculptMaterial;
  private readonly trimLook: SculptMaterial;
  private readonly ground = groundHeight(0, 0);
  private yaw = -0.42;
  /** 0: from head to toe, 1: only the face. */
  close = 0;
  /** Without a strong graphics card the hero in the niche is drawn once and not four times. */
  fine = true;
  private near = 0;
  private swing = -1;

  constructor(
    renderer: THREE.WebGLRenderer,
    library: ModelLibrary,
    detail: THREE.Texture,
    reflections: THREE.Texture | null,
    icons: Map<string, string>,
  ) {
    this.renderer = renderer;
    this.library = library;
    this.icons = icons;
    const { scene, key, rim, ground } = this;
    scene.environment = reflections;
    scene.environmentIntensity = 0.75;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 2;
    Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 1, far: 12 });
    key.position.set(-2.6, ground + 4.6, 3.6);
    key.target.position.set(0, ground + 0.95, 0);
    rim.position.set(3.2, ground + 2.6, -3.4);
    rim.target.position.copy(key.target.position);
    this.hero = new HeroActor(library, detail);
    this.stand = new THREE.Mesh(
      boulder(),
      new THREE.MeshStandardMaterial({ color: 0x2e2723, roughness: 0.92, metalness: 0 }),
    );
    this.stand.position.y = ground;
    this.stand.rotation.y = 0.2;
    this.stand.receiveShadow = true;
    this.look = createSculptMaterial(detail, 0.45);
    this.trimLook = createSculptMaterial(detail, 0.45);
    this.piece = displayMesh(library, this.look);
    this.twin = displayMesh(library, this.look);
    this.trim = displayMesh(library, this.trimLook);
    this.trim.visible = false;
    this.piece.add(this.trim);
    this.shelf.add(this.piece, this.twin);
    scene.add(
      key,
      key.target,
      rim,
      rim.target,
      new THREE.HemisphereLight(0x8c94b4, 0x3a2a1e, 0.9),
      this.hero.group,
      this.stand,
      this.shelf,
    );
    const target = (samples: number): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(ICON, ICON, {
        type: THREE.HalfFloatType,
        samples,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
    this.raw = target(4);
    this.large = target(4);
    this.small = new THREE.WebGLRenderTarget(ICON, ICON, { depthBuffer: false });
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: null },
          uNiche: { value: 0 },
          uExposure: { value: 1.25 },
          uStep: { value: new THREE.Vector2() },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: DEVELOP,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.quad.frustumCulled = false;
    this.learn();
  }

  /** The models of a deeper layer have arrived. */
  learn(): void {
    this.hero.learn();
    this.plan(this.of);
  }

  private of: HeroClass = 'knight';
  /** Which pictures will be asked for: everything of this class, one weapon of each other, and what the trader sells. */
  private plan(hero: HeroClass): void {
    this.of = hero;
    const { library } = this;
    const all: Drawn[] = CLASSES.map((c) => this.pieceOf(c, 'weapon', 1));
    for (let tier = 1; tier <= TIERS; tier++) {
      if (tier > 1 && !library.has(trimModel(tier, 'chest') ?? '')) continue;
      for (const piece of PIECES) all.push(this.pieceOf(hero, piece, tier));
    }
    for (const id of COSMETICS) if (library.has(id)) all.push(this.wearOf(id));
    for (const name of THINGS) if (library.has(name)) all.push(this.thingOf(name));
    this.names = all;
  }

  /** Draws everything once, so that nothing has to be prepared when the bag is opened. */
  warmUp(player: Player): void {
    this.update(player, 0);
    const hidden: THREE.Object3D[] = [];
    const culled: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
    });
    for (const o of hidden) o.visible = true;
    for (const o of culled) o.frustumCulled = false;
    this.arrange(this.names[0]);
    // Twice: the first shadows of a scene are drawn before its lamps are counted, with another shader.
    this.expose(this.large, this.eye);
    this.expose(this.large, this.eye);
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    // The picture of a piece and the way onto the screen use shaders of their own.
    this.paint(this.names[0]);
    this.develop(this.large, null, true);
    this.hero.reset();
  }

  // ---- Pieces of equipment

  private pieceOf(hero: HeroClass, piece: Piece, tier: number): Drawn {
    const { library } = this;
    if (piece === 'weapon') {
      const name = armOf(library, hero, tier);
      return {
        ...{ name, trim: null, tier: name === ARMS[hero][0] ? tier : 1, pose: BLADE },
        pair: isPair(CLASS[hero].weapon),
      };
    }
    const trim = trimModel(tier, piece);
    return {
      ...{ name: armourModel(hero, piece), tier, pair: false, pose: POSES[piece] },
      trim: trim && library.has(trim) ? trim : null,
    };
  }

  private wearOf(id: CosmeticId): Drawn {
    return { name: id, trim: null, tier: 1, pair: false, pose: POSES[COSMETIC[id].slot] };
  }

  private thingOf(name: string): Drawn {
    return { name, trim: null, tier: 1, pair: false, pose: POSES.thing };
  }

  /** Picture of a piece of this class, made for this stage, on a clear background. */
  icon(hero: HeroClass, piece: Piece, tier: number): string {
    return this.picture(this.pieceOf(hero, piece, tier));
  }

  /** The same for a costume, or nothing as long as it is not here. */
  wearIcon(id: CosmeticId): string | null {
    return this.library.has(id) ? this.picture(this.wearOf(id)) : null;
  }

  thingIcon(name: (typeof THINGS)[number]): string {
    return this.picture(this.thingOf(name));
  }

  /** Paints one more picture before anybody asks for it. */
  prepare(hero: HeroClass): void {
    if (hero !== this.of) this.plan(hero);
    const next = this.names.find((n) => !this.icons.has(keyOf(n)));
    if (next) this.picture(next);
  }

  private picture(what: Drawn): string {
    const key = keyOf(what);
    const known = this.icons.get(key);
    if (known) return known;
    this.paint(what);
    const pixels = new Uint8Array(ICON * ICON * 4);
    this.renderer.readRenderTargetPixels(this.small, 0, 0, ICON, ICON, pixels);
    this.renderer.setRenderTarget(null);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ICON;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2D canvas');
    const image = ctx.createImageData(ICON, ICON);
    // The graphics card counts its rows from below.
    for (let y = 0; y < ICON; y++)
      image.data.set(pixels.subarray(y * ICON * 4, (y + 1) * ICON * 4), (ICON - 1 - y) * ICON * 4);
    ctx.putImageData(image, 0, 0);
    const url = canvas.toDataURL();
    this.icons.set(key, url);
    return url;
  }

  private paint(what: Drawn): void {
    this.arrange(what);
    this.hero.group.visible = this.stand.visible = false;
    this.shelf.visible = true;
    this.expose(this.raw, this.lens);
    this.develop(this.raw, this.small, false);
  }

  /** Turns the piece to its best side and moves it so that it fills the picture. */
  private arrange({ name, trim, tier, pair, pose }: Drawn): void {
    const { shelf, piece, twin, ground, lens } = this;
    showMake(this.look.u, tier);
    this.trim.visible = trim !== null;
    if (trim) this.trim.geometry = displayOf(this.library, trim).geometry;
    const { geometry, center } = displayOf(this.library, name);
    const [yaw, pitch, roll] = pose;
    piece.geometry = geometry;
    twin.geometry = geometry;
    twin.visible = pair;
    for (const [mesh, side] of [
      [piece, 1],
      [twin, -1],
    ] as const) {
      const lean = pair ? 45 * side : roll;
      mesh.rotation.set(pitch * RAD, yaw * RAD, lean * RAD, 'ZXY');
      mesh.position.copy(center).applyEuler(mesh.rotation).negate();
      mesh.position.z += pair ? side * 0.05 : 0;
      mesh.updateMatrix();
    }
    const box = new THREE.Box3();
    const at = new THREE.Vector3();
    const points = geometry.getAttribute('position');
    for (const mesh of pair ? [piece, twin] : [piece])
      for (let i = 0; i < points.count; i += 3)
        box.expandByPoint(
          at.fromBufferAttribute(points as THREE.BufferAttribute, i).applyMatrix4(mesh.matrix),
        );
    const size = box.getSize(new THREE.Vector3());
    const scale = 1.8 / Math.max(size.x, size.y);
    shelf.scale.setScalar(scale);
    box.getCenter(shelf.position).multiplyScalar(-scale);
    shelf.position.y += ground + 0.95;
    lens.position.set(0, ground + 0.95, 8);
    lens.lookAt(0, ground + 0.95, 0);
  }

  // ---- The hero

  /** The hero makes a move with the new weapon. */
  flourish(): void {
    this.swing = 0;
  }

  /** `who`: somebody who does not exist yet. Their weapon is another one, too. */
  update(player: Player, dt: number, who?: Attire & { version: number }): void {
    this.near += (this.close - this.near) * Math.min(1, dt * 5);
    const before = this.yaw;
    this.yaw = lerpAngle(this.yaw, this.turn, Math.min(1, dt * 9));
    // The same hero with the same things on, but at rest and in another place.
    const doll: Player = Object.create(player);
    const weapon = who ? WEAPONS[CLASS[who.hero].weapon] : player.weapon;
    const attack = weapon.combo[0];
    const length = attack.windup + attack.active + attack.recovery;
    if (this.swing >= 0) this.swing += dt;
    if (this.swing > length) this.swing = -1;
    const free = this.swing < 0;
    Object.assign(doll, {
      ...{ x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, freeze: 0 },
      ...(who && { kit: who }),
      facing: this.yaw,
      pfacing: before,
      state: free ? 'free' : 'attack',
      attack: free ? null : attack,
      t: free ? 0 : this.swing,
      pt: free ? 0 : Math.max(0, this.swing - dt),
    });
    Object.defineProperty(doll, 'weapon', { value: weapon });
    this.hero.update(doll, 1, dt);
  }

  /** Paints the hero into a canvas of the interface. */
  show(canvas: HTMLCanvasElement): void {
    const ratio = Math.min(2, window.devicePixelRatio);
    const { renderer, large, eye, ground } = this;
    const source = renderer.domElement;
    const fit = Math.min(
      1,
      source.width / (canvas.clientWidth * ratio),
      source.height / (canvas.clientHeight * ratio),
    );
    const w = Math.max(2, Math.round(canvas.clientWidth * ratio * fit));
    const h = Math.max(2, Math.round(canvas.clientHeight * ratio * fit));
    // Drawn larger than it is seen: hair, chain mail and the lines of a face are finer than one point of the screen.
    const more = this.fine && ratio * fit < 1.5 ? 2 : 1;
    large.setSize(w * more, h * more);
    this.quad.material.uniforms.uStep.value.set(more === 2 ? 0.5 / w : 0, more === 2 ? 0.5 / h : 0);
    // Every time the bag is opened the interface brings a new canvas, which starts with a size of its own.
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    eye.aspect = w / h;
    const { near } = this;
    eye.position.set(0, ground + 1.72 + near * 0.12, 8.1 - near * 6.1);
    eye.lookAt(0, ground + 1.06 + near * 0.66, 0);
    eye.updateProjectionMatrix();
    this.hero.group.visible = this.stand.visible = true;
    this.shelf.visible = false;
    this.expose(large, eye);
    // Through the picture of the game, which is painted anew right after this. Reading it back would stall.
    const k = renderer.getPixelRatio();
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, w / k, h / k);
    this.develop(large, null, true);
    renderer.setViewport(0, 0, source.width / k, source.height / k);
    canvas.getContext('2d')?.drawImage(source, 0, source.height - h, w, h, 0, 0, w, h);
  }

  // ---- The camera

  private expose(target: THREE.WebGLRenderTarget, camera: THREE.Camera): void {
    const { renderer } = this;
    const color = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setClearColor(color, alpha);
  }

  private develop(from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null, niche: boolean): void {
    const { uniforms } = this.quad.material;
    uniforms.uMap.value = from.texture;
    uniforms.uNiche.value = niche ? 1 : 0;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quad, this.flat);
  }
}
