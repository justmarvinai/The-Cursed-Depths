import * as THREE from 'three';
import { ELITE_MODIFIERS } from '../content/elites.ts';
import { ENEMIES, type EnemyKind } from '../content/enemies.ts';
import { baseOf } from '../content/items/bases.ts';
import { type BaseId, type Item, RARITIES } from '../content/items/types.ts';
import { UNIQUES } from '../content/items/uniques.ts';
import { RAIL_HUB } from '../content/rooms.ts';
import { createEnemyActor } from '../render/characters/enemyActors.ts';
import { GravediggerActor } from '../render/characters/gravediggerActor.ts';
import { HeroActor } from '../render/characters/heroActor.ts';
import { MOODS, MoleBody } from '../render/characters/moleBody.ts';
import { UnquietActor, type UnquietShape } from '../render/characters/unquietActor.ts';
import { WardenActor } from '../render/characters/wardenActor.ts';
import { createReflections } from '../render/environment.ts';
import { createSculptMaterial } from '../render/materials/sculptMaterial.ts';
import { DETAIL_GLSL, TextureLab } from '../render/materials/textureLab.ts';
import { ModelLibrary, TREASURES } from '../render/models/library.ts';
import { groundHeight } from '../render/scene/ground.ts';
import { CORPSE_TIME } from '../sim/entities/enemy.ts';
import { RoomField } from '../sim/room/field.ts';
import { World } from '../sim/world.ts';

/** Does a weapon strike with its face, or with its back? Its face looks along x, its length along y. */
class Face {
  private readonly now = new THREE.Vector3();
  private readonly old = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private known = false;
  private sum = 0;
  private weight = 0;

  add(m: THREE.Matrix4, reach: number, hero: { x: number; z: number }, strikes: boolean): void {
    this.now.set(0, reach * 0.85, 0).applyMatrix4(m);
    this.now.x -= hero.x;
    this.now.z -= hero.z;
    if (this.known && strikes) {
      this.sum += this.side.setFromMatrixColumn(m, 0).dot(this.old.negate().add(this.now));
      this.weight += this.old.length();
    }
    this.old.copy(this.now);
    this.known = true;
  }

  /** 1 is the face, -1 is the back, 0 is the flat side. */
  get value(): string {
    return this.weight > 0.05 ? (this.sum / this.weight).toFixed(2) : '-';
  }
}

const SHAPES: readonly UnquietShape[] = ['body', 'aloft', 'dark'];

/**
 * Developer page for judging animation: `?anim=hero&clip=slash`.
 * Other weapons and armour: `&weapon=hammer&wear=plate&rarity=epic`.
 * Top row: the game camera. Bottom row: from the side. Time runs from left to right.
 */
export async function startAnimationViewer(params: URLSearchParams): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const library = new ModelLibrary();
  await library.need(1);
  await library.need(TREASURES);
  await library.need(2);
  await library.need(3);
  await library.need(4);
  await library.need(5);
  const detail = new TextureLab(renderer).plain(512, DETAIL_GLSL);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d1a1c);
  scene.environment = createReflections(renderer);
  scene.environmentIntensity = 0.8;
  const key = new THREE.DirectionalLight(0xffeedd, 2.6);
  key.position.set(-3, 7, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  key.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0x86a4ff, 1.4);
  rim.position.set(4, 4, -5);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x3b3432, roughness: 1 }),
  );
  floor.receiveShadow = true;
  scene.add(key, key.target, rim, new THREE.HemisphereLight(0x8090b0, 0x2a2018, 0.8), floor);

  const kind = params.get('anim') ?? 'hero';
  const clip = params.get('clip') ?? 'idle';
  const speed = Number(params.get('speed') ?? 5);
  const heading = (Number(params.get('heading') ?? 0) * Math.PI) / 180;
  const cells = Number(params.get('cells') ?? 8);
  // Where the lower row looks from: `yaw=0` is the face, `yaw=180` the back.
  const side = (Number(params.get('yaw') ?? -63) * Math.PI) / 180;
  const world = new World(1, RAIL_HUB, new RoomField(RAIL_HUB));
  const dt = 1 / 60;
  const player = world.player;
  player.x = player.px = player.z = player.pz = 0;
  player.facing = player.pfacing = 0;
  let step: (time: number) => void;
  let length: number;
  let x = 0;
  let z = 0;
  let trail: THREE.Object3D | null = null;
  let faces: { right: Face; left: Face } | null = null;

  if (kind === 'hero') {
    const actor = new HeroActor(library, detail);
    scene.add(actor.group);
    const rarity = RARITIES.find((r) => r === params.get('rarity')) ?? 'uncommon';
    // `level=11` shows pieces from the ice.
    const level = Number(params.get('level') ?? 1);
    const piece = (base: string): Item => ({ id: 1, base: base as BaseId, rarity, level, affixes: [] });
    const weapon = params.get('weapon');
    if (weapon) player.gear.worn.weapon = piece(weapon);
    const wear = params.get('wear');
    for (const slot of ['helmet', 'chest', 'gloves', 'trousers', 'boots'] as const)
      if (wear) player.gear.worn[slot] = wear === 'none' ? null : piece(`${wear}-${slot}`);
    // `uniques=pale-gloves,colossus-plate` puts them on over everything else.
    for (const u of UNIQUES.filter((q) => params.get('uniques')?.split(',').includes(q.id))) {
      const { slot } = baseOf(u.base);
      if (slot !== 'accessory')
        player.gear.worn[slot] = { ...piece(u.base), rarity: 'legendary', unique: u.id };
    }
    player.refresh();
    const attack = [...player.weapon.combo, player.weapon.heavy].find((a) => a.id === clip);
    const walking = params.has('speed') && attack !== undefined;
    const moving = clip === 'run' || clip === 'dash' || walking;
    length = attack
      ? attack.windup + attack.active + attack.recovery
      : clip === 'run'
        ? 0.55
        : clip === 'dash'
          ? 0.2
          : clip === 'dead'
            ? 1.4
            : clip === 'stagger'
              ? 0.3
              : 1.2;
    for (let i = 0; i < 40; i++) actor.update(player, 1, dt);
    const line = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffcc66 }),
    );
    line.frustumCulled = false;
    const points: number[] = [];
    const strikes = { right: new Face(), left: new Face() };
    faces = strikes;
    if (attack) {
      trail = line;
      scene.add(line);
    }
    const advance = (time: number): void => {
      player.px = player.x;
      player.pz = player.z;
      if (moving) {
        const v = clip === 'dash' ? 12.5 : speed * (attack?.walk ?? 1);
        player.vx = Math.sin(heading) * v;
        player.vz = Math.cos(heading) * v;
        player.x += player.vx * dt;
        player.z += player.vz * dt;
      }
      if (attack) {
        player.state = 'attack';
        player.attack = attack;
        if (!walking && time > attack.windup * 0.55 && time < attack.windup + attack.active)
          player.z += (attack.lunge / (attack.windup * 0.45 + attack.active)) * dt;
      } else if (clip === 'dash' || clip === 'dead' || clip === 'stagger') player.state = clip;
      player.pt = Math.max(0, time - dt);
      player.t = time;
      actor.update(player, 1, dt);
      for (let k = 0; k < actor.trailCount; k++)
        for (const s of actor.dual ? [actor.trail[k], actor.offTrail[k]] : [actor.trail[k]])
          points.push(...s.base.toArray(), ...s.tip.toArray());
      line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      if (attack && time >= attack.windup * 0.8 && time < attack.windup + attack.active) {
        const { weapon, offhand } = actor.wardrobe;
        const reach = weapon.geometry.boundingBox?.max.y ?? 1;
        strikes.right.add(weapon.matrix, reach, player, time >= attack.windup);
        strikes.left.add(offhand.matrix, reach, player, actor.dual && time >= attack.windup);
      }
      x = player.x;
      z = player.z;
    };
    if (clip === 'run' || walking) {
      for (let i = 0; i < 50; i++) {
        player.px = player.x;
        player.pz = player.z;
        player.vx = Math.sin(heading) * speed;
        player.vz = Math.cos(heading) * speed;
        player.x += player.vx * dt;
        player.z += player.vz * dt;
        actor.update(player, 1, dt);
      }
    }
    step = advance;
  } else if (kind === 'mole') {
    // `clip` is what it does. `length` and `habit` show what it does out of boredom.
    const actor = new MoleBody(library, createSculptMaterial(detail, 0.25), Number(params.get('habit') ?? 0));
    scene.add(actor.group);
    const mood = MOODS.find((m) => m === clip) ?? 'stands';
    length = Number(params.get('length') ?? 0.8);
    actor.begin(mood);
    for (let i = 0; i < 30; i++) actor.update(mood, 0, dt);
    if (clip === 'cheer') actor.cheer();
    step = () => {
      const v = mood === 'walks' ? speed : 0;
      actor.update(mood, v, dt);
      z += v * dt;
      actor.group.position.set(0, groundHeight(0, z), z);
    };
  } else {
    const known = (Object.keys(ENEMIES) as EnemyKind[]).find((k) => k === kind);
    if (!known) throw new Error(`Unknown enemy "${kind}"`);
    const actor = createEnemyActor(known, library, detail);
    scene.add(actor.group);
    if (actor instanceof WardenActor) actor.bare = params.has('bare');
    // `shape=aloft` or `shape=dark` shows the last boss without the borrowed body.
    if (actor instanceof UnquietActor) actor.shape = SHAPES.find((s) => s === params.get('shape')) ?? 'body';
    const elite = ELITE_MODIFIERS.find((m) => m === params.get('elite'));
    const e = world.spawn(known, 0, 0, elite ? { elite } : {});
    const broken = clip === 'broken' && e.def.guard;
    e.guardBroken = clip === 'broken';
    e.staggerFor = broken ? broken.broken : e.def.staggerTime;
    e.facing = e.pfacing = 0;
    actor.begin(e);
    const attack = e.def.attacks.find((a) => a.id === clip);
    if (params.has('daze')) e.staggerFor = Number(params.get('daze'));
    length = params.has('length')
      ? Number(params.get('length'))
      : attack
        ? attack.windup + attack.active + attack.recovery
        : clip === 'spawn'
          ? e.def.spawnTime
          : clip === 'dead'
            ? CORPSE_TIME
            : clip === 'stagger' || clip === 'broken'
              ? e.staggerFor
              : clip === 'run'
                ? 0.75
                : 1;
    const advance = (time: number): void => {
      e.px = e.x;
      e.pz = e.z;
      e.state = 'approach';
      e.t = time;
      if (attack) {
        e.attack = attack;
        e.windup = attack.windup;
        if (time < attack.windup) e.state = 'windup';
        else if (time < attack.windup + attack.active) {
          e.state = 'attack';
          e.t = time - attack.windup;
          e.z += (attack.lunge / attack.active) * dt;
        } else {
          e.state = 'recover';
          e.t = time - attack.windup - attack.active;
        }
      } else if (clip === 'broken' || clip === 'buried') {
        e.state = 'stagger';
        if (actor instanceof GravediggerActor) actor.below = clip === 'buried';
      }
      // A thornling that pretends to be a bush.
      else if (clip === 'hide') e.state = 'idle';
      else if (
        clip === 'spawn' ||
        clip === 'dead' ||
        clip === 'stagger' ||
        clip === 'idle' ||
        clip === 'alert'
      )
        e.state = clip;
      else if (clip === 'run') {
        const v = Number(params.get('speed') ?? e.def.speed);
        e.vz = Math.cos(heading) * v;
        e.vx = Math.sin(heading) * v;
        e.z += e.vz * dt;
        e.x += e.vx * dt;
      }
      e.pt = Math.max(0, e.t - dt);
      actor.update(e, 1, dt);
      x = e.x;
      z = e.z;
    };
    if (clip !== 'spawn')
      for (let i = 0; i < 40; i++) {
        e.state = 'approach';
        if (clip === 'run') advance(i * dt);
        else actor.update(e, 1, dt);
      }
    step = advance;
  }

  const w = innerWidth / cells;
  const h = innerHeight / 2;
  const camera = new THREE.PerspectiveCamera(22, w / h, 0.1, 80);
  const far = (kind === 'rat' ? 5 : 11) / Number(params.get('zoom') ?? 1);
  renderer.setScissorTest(true);
  let done = 0;
  const frames = Math.round(length / dt);
  for (let f = 0; f <= frames; f++) {
    step(f * dt);
    if (f < Math.round((done / (cells - 1)) * frames)) continue;
    key.position.set(x - 3, 7, z + 4);
    key.target.position.set(x, 0, z);
    floor.position.set(0, groundHeight(x, z), 0);
    const mid = Number(params.get('mid') ?? (kind === 'rat' ? 0.25 : 0.95));
    [1.08, 0.12].forEach((tilt, row) => {
      const yaw = row === 0 ? 0 : side;
      camera.position.set(
        x + Math.sin(yaw) * Math.cos(tilt) * far,
        mid + Math.sin(tilt) * far,
        z + Math.cos(yaw) * Math.cos(tilt) * far,
      );
      camera.lookAt(x, mid, z);
      const y = row === 0 ? h : 0;
      renderer.setViewport(done * w, y, w, h);
      renderer.setScissor(done * w, y, w, h);
      if (trail) trail.visible = row === 0;
      renderer.render(scene, camera);
    });
    done++;
  }
  document.title = faces ? `ready, face ${faces.right.value} ${faces.left.value}` : 'ready';
}
