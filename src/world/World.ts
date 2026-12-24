import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildSeats, buildVoiceCells, cellHeight, LEVELS, PLINTH_TOP, rng, TOP, type Seat } from './layout';
import { VoiceBus } from './VoiceBus';
import { momentAt, sunDirection } from './light';
import { crowdMaterial, makeShared, paperMaterial, printMaterial, skyMaterial, stoneMaterial, waterShader } from './materials';
import { INITIATIVES, STRANDS, type Strand } from '../data/initiatives';

export type Scene = 'home' | 'speak' | 'circles' | 'partner' | 'community';
type V3 = [number, number, number];
/** x: how far the subject sits right of centre (fraction of width), leaving room for the words. */
interface Shot { p: V3; t: V3; day: number; fill: number; x: number }

/** The climb. The well's slope is about 41 degrees, so the camera path widens as it rises. */
export const CLIMB: Shot[] = [
  { p: [-1.9, 0.75, 5.5], t: [-2.5, 3.2, -4], day: 0.04, fill: -0.06, x: 0.08 },
  { p: [6.6, 4.6, 6.2], t: [-3.4, 2.4, -2], day: 0.2, fill: -0.02, x: 0.15 },
  { p: [12, 11, 6], t: [-7, 5.5, -5], day: 0.42, fill: 0.5, x: -0.2 },
  { p: [16, 20.5, 15], t: [-5, 7.5, -9], day: 0.64, fill: 0.8, x: 0.24 },
  { p: [3, 25.6, 25], t: [1, 31.5, -18], day: 0.8, fill: 0.95, x: 0.12 },
  { p: [0.01, 64, 17], t: [0, 0, 1.5], day: 1, fill: 1.05, x: 0.2 },
];
const SHOTS: Record<Exclude<Scene, 'home'>, Shot> = {
  speak: { p: [0, 10.5, 13.5], t: [0, 2.2, -1], day: 0.1, fill: 1.05, x: 0 },
  circles: { p: [0, 24.5, 21], t: [0, 32, -18], day: 0.72, fill: 1.05, x: 0.19 },
  partner: { p: [-12, 14, 12], t: [7, 7, -8], day: 0.5, fill: 0.3, x: 0.16 },
  community: { p: [15, 24, 19], t: [-7, 9, -9], day: 0.9, fill: 1.05, x: 0.17 },
};
const LOW = new THREE.Color('#00707c'), MID = new THREE.Color('#d8123c'), HIGH = new THREE.Color('#ff9100');
const DYES = ['#f07c00', '#fff1dc', '#0b7f8c', '#d6324a', '#fff1dc', '#f07c00', '#ffb300', '#ece2d2'];

export class World {
  readonly bus = new VoiceBus();
  onKite?: (id: string | null) => void;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
  private shared = makeShared(this.bus.rings);
  private sun = new THREE.DirectionalLight('#fff', 1);
  private sky = skyMaterial();
  private water?: Reflector;
  private speaker?: THREE.Mesh;
  private crowd: { mesh: THREE.InstancedMesh; seats: Seat[] }[] = [];
  private kites: { group: THREE.Group; id: string; strand: Strand; home: THREE.Vector3; seed: number; on: number }[] = [];
  private hit: THREE.Mesh[] = [];
  private print: THREE.InstancedMesh;
  private cells = buildVoiceCells();
  private heights = new Float32Array(this.cells.length);
  private goals = new Float32Array(this.cells.length);
  private seatCount = 1;
  private clock = new THREE.Timer();
  private route: Scene = 'home';
  private climb = 0;
  private headcount: number | null = null;
  private picks: string[] | null = null;
  private hovered: string | null = null;
  private pos = new THREE.Vector3(...CLIMB[0].p);
  private look = new THREE.Vector3(...CLIMB[0].t);
  private shift = CLIMB[0].x;
  private day = CLIMB[0].day;
  private fill = -0.06;
  private pointer = new THREE.Vector2(9, 9);
  private drift = new THREE.Vector2();
  private orbit = 0;
  private aside = false;
  private lastSun = new THREE.Vector3();
  private shadowFill = -1;
  private raf = 0;
  private slow = 0;
  private dpr: number;
  private still: boolean;
  private printVisible = 0;
  private wantPrint = false;
  private dead = false;

  constructor(private canvas: HTMLCanvasElement, private lite: boolean, reduced: boolean) {
    this.still = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.5);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.fog = new THREE.FogExp2('#fff', 0.003);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.sky);
    dome.frustumCulled = false; dome.renderOrder = -1;
    this.scene.add(dome, this.sun, this.sun.target);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.setScalar(lite ? 1024 : 2048);
    Object.assign(s.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 190 }); s.bias = -0.0006; s.normalBias = 0.05;
    this.print = this.makePrint();
    this.makeKites(); this.makeTown();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.onMove, { passive: true });
    window.addEventListener('click', this.onClick);
    document.addEventListener('visibilitychange', this.onVis);
    this.resize();
  }

  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [stone, figs, light] = await Promise.all([
      loader.loadAsync('./models/stepwell.glb'), loader.loadAsync('./models/figures.glb'),
      new THREE.TextureLoader().loadAsync(this.lite ? './textures/light-1k.webp' : './textures/light.webp'),
    ]);
    if (this.dead) return;
    light.flipY = false; light.anisotropy = 4;
    const mat = stoneMaterial(this.shared, light);
    stone.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = mat; o.castShadow = o.receiveShadow = true; } });
    this.scene.add(stone.scene);
    this.makeWater(); this.makeCrowd(figs.scene);
    this.tick(0.016);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.start();
  }

  // ---- public controls -------------------------------------------------
  setScene(r: Scene) { this.route = r; this.orbit = 0; if (r !== 'speak') this.wantPrint = false; if (r !== 'circles') this.picks = null; }
  setClimb(p: number) { this.climb = Math.min(1, Math.max(0, p)); }
  setHeadcount(n: number | null) { this.headcount = n; }
  setPicks(ids: string[] | null) { this.picks = ids; }
  setHover(id: string | null) { this.hovered = id; }
  setOrbit(a: number) { this.orbit = a; }
  /** Moves the speaking view right of centre while a results panel is open. */
  setAside(on: boolean) { this.aside = on; }
  get voiceCells() { return this.cells.length; }
  clearPrint() { this.goals.fill(0); this.wantPrint = true; }
  hidePrint() { this.wantPrint = false; }
  /** level 0..1 is loudness, tone 0..1 is relative pitch. */
  setCell(i: number, level: number, tone: number) {
    if (i < 0 || i >= this.goals.length) return;
    this.goals[i] = cellHeight(level);
    const c = tone < 0.5 ? LOW.clone().lerp(MID, tone * 2) : MID.clone().lerp(HIGH, tone * 2 - 1);
    this.print.setColorAt(i, c);
    if (this.print.instanceColor) this.print.instanceColor.needsUpdate = true;
  }
  snapshot(w: number, h: number): HTMLCanvasElement {
    const cam = this.camera.clone(); cam.clearViewOffset(); cam.aspect = w / h; cam.fov = 44; cam.updateProjectionMatrix();
    cam.position.set(6.5, 9.5, 11); cam.lookAt(0, 0.4, 0);
    const size = this.renderer.getSize(new THREE.Vector2()), pr = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); this.renderer.render(this.scene, cam);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(this.canvas, 0, 0);
    this.renderer.setPixelRatio(pr); this.renderer.setSize(size.x, size.y, false);
    return c;
  }
  /** Renders one exact frame; used by the walkthrough recorder and visual tests. */
  frame(dt: number) { cancelAnimationFrame(this.raf); this.raf = 0; this.tick(dt); this.renderer.render(this.scene, this.camera); }
  settle() { this.tick(30); }
  get stats() { return { dpr: this.dpr, calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles, people: this.seatCount }; }

  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize); window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('click', this.onClick); document.removeEventListener('visibilitychange', this.onVis);
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose(); } });
    this.water?.dispose(); this.sun.dispose(); this.renderer.dispose();
  }

  // ---- construction ----------------------------------------------------
  private makeWater() {
    const res = this.lite ? 256 : 640;
    this.water = new Reflector(new THREE.PlaneGeometry(12.9, 12.9), { shader: waterShader, textureWidth: res, textureHeight: res, clipBias: 0.003, multisample: 0 });
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = -0.22;
    const u = (this.water.material as THREE.ShaderMaterial).uniforms;
    u.uVoice = this.shared.uVoice; u.uTime = this.shared.uTime; u.uSky = this.shared.uSky;
    // People and kites are left out of the mirror pass: they are tiny there and double the vertex cost.
    const inner = this.water.onBeforeRender;
    this.water.onBeforeRender = (...a) => {
      const hide = [...this.crowd.map((c) => c.mesh), ...this.kites.map((k) => k.group)].filter((o) => o.visible);
      hide.forEach((o) => { o.visible = false; }); inner.apply(this.water!, a); hide.forEach((o) => { o.visible = true; });
    };
    this.scene.add(this.water);
  }

  private makeCrowd(root: THREE.Object3D) {
    const geo = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4 }>();
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (o instanceof THREE.Mesh) geo.set(o.name || o.parent!.name, { g: o.geometry, m: o.matrixWorld.clone() }); });
    const seats = buildSeats(this.lite ? 420 : 950); this.seatCount = seats.length;
    const { mat, depth } = crowdMaterial(this.shared), rand = rng(5);
    const kinds = { sit_a: [] as Seat[], sit_b: [] as Seat[], sit_c: [] as Seat[], stand_a: [] as Seat[], stand_b: [] as Seat[] };
    seats.forEach((s, i) => {
      s.order = (i + 1) / seats.length;
      (s.standing ? (rand() < 0.5 ? kinds.stand_a : kinds.stand_b) : [kinds.sit_a, kinds.sit_b, kinds.sit_c][Math.floor(rand() * 3)]).push(s);
    });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const add = (name: string, list: Seat[], dye?: string, scale = 1) => {
      const src = geo.get(name)!, g = src.g.clone(), n = list.length;
      const d = new Float32Array(n * 3), w = new Float32Array(n * 4);
      // How far each point sits above the hips and above the neck, so bodies bend there and feet stay put.
      const at = g.getAttribute('position'), bend = new Float32Array(at.count * 2), v = new THREE.Vector3(), unit = src.m.getMaxScaleOnAxis(), [hip, neck] = name.startsWith('sit') ? [0.05, 0.72] : [0.8, 1.44];
      for (let i = 0; i < at.count; i++) { const y = v.fromBufferAttribute(at, i).applyMatrix4(src.m).y; bend[i * 2] = Math.max(0, y - hip) / unit; bend[i * 2 + 1] = Math.max(0, y - neck) / unit; }
      g.setAttribute('aBend', new THREE.BufferAttribute(bend, 2));
      const mesh = new THREE.InstancedMesh(g, mat, n);
      list.forEach((s, i) => {
        m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.rot), new THREE.Vector3(scale, scale, scale)).multiply(src.m); mesh.setMatrixAt(i, m);
        col.set(dye ?? DYES[Math.floor(rand() * DYES.length)]).toArray(d, i * 3);
        w.set([s.ring, s.order, s.seed, rand()], i * 4);
      });
      g.setAttribute('aDye', new THREE.InstancedBufferAttribute(d, 3)); g.setAttribute('aWho', new THREE.InstancedBufferAttribute(w, 4));
      mesh.customDepthMaterial = depth; mesh.castShadow = !this.lite; mesh.receiveShadow = true; mesh.frustumCulled = false;
      this.scene.add(mesh); return mesh;
    };
    for (const [k, list] of Object.entries(kinds)) this.crowd.push({ mesh: add(k, list), seats: list });
    this.speaker = add('speaker', [{ x: 0, y: PLINTH_TOP, z: 0, rot: 0.25, ring: -1, order: -1, seed: 0, standing: true }], '#f07c00', 1.12);
    this.speaker.castShadow = true;
  }

  private makePrint() {
    const g = new THREE.BoxGeometry(0.42, 1, 0.42); g.translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(g, printMaterial(), this.cells.length);
    mesh.frustumCulled = false; mesh.visible = false;
    const c = new THREE.Color('#0b7f86'); this.cells.forEach((_, i) => mesh.setColorAt(i, c));
    this.scene.add(mesh); return mesh;
  }

  private makeKites() {
    const rand = rng(3);
    INITIATIVES.forEach((it, i) => {
      const g = new THREE.Group(), main = new THREE.Color(STRANDS[it.strand].hex), alt = new THREE.Color(it.strand === 'care' ? '#d6324a' : '#fff1dc');
      // Paper kite: a bowed diamond pieced from two tones, a spine, a fin and a tail of paper bows.
      const N = 8, v: number[] = [], c: number[] = [];
      const P = (a: number, b: number) => { const x = (a - b) / N, y = (a + b) / N - 1; return [x * 1.15, y * 1.3, -0.24 * x * x]; };
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
        const d = Math.max(Math.abs(a - 3.5), Math.abs(b - 3.5));
        const pat = [d > 2.6 || d < 1, (a < 4) === (b < 4), d < 2, (a + b) % 4 < 2][i % 4];
        const k = pat ? main : alt, [p, q, r, s] = [P(a, b), P(a + 1, b), P(a + 1, b + 1), P(a, b + 1)];
        for (const t of [p, q, r, p, r, s]) { v.push(...t); c.push(k.r, k.g, k.b); }
      }
      const fin = [[-0.32, -1.75, 0], [0.32, -1.75, 0], [0, -1.22, 0]]; for (const t of fin) { v.push(...t); c.push(main.r, main.g, main.b); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.computeVertexNormals();
      const paper = new THREE.Mesh(geo, paperMaterial());
      paper.userData.id = it.id; g.add(paper); this.hit.push(paper);
      const tail = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.26, 4), new THREE.MeshLambertMaterial({ color: alt }), 8); tail.frustumCulled = false; g.add(tail); g.userData.tail = tail;
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3));
      const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#fff1dc', transparent: true, opacity: 0.55 })); line.frustumCulled = false; this.scene.add(line); g.userData.line = line;
      const row = Math.floor(i / 5), n = row === 2 ? 3 : 5, x = ((i % 5) - (n - 1) / 2) * 7.6 + (row % 2) * 2.4;
      const home = new THREE.Vector3(x, 28.5 + row * 4.4 + rand() * 1.6, -14 - rand() * 7 + row * 1.5);
      g.position.copy(home); g.scale.setScalar(1.5); this.scene.add(g);
      this.kites.push({ group: g, id: it.id, strand: it.strand, home, seed: rand(), on: 1 });
    });
  }

  private makeTown() {
    // Low rose-coloured houses beyond the plaza give the well a city to belong to.
    const rand = rng(21), n = 260, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial(), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, d = 62 + rand() ** 1.4 * 130, w = 5 + rand() * 9;
      m.compose(new THREE.Vector3(Math.cos(a) * d, TOP - 0.3, Math.sin(a) * d), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.floor(rand() * 4) * Math.PI / 2 + a * 0.1), new THREE.Vector3(w, 2 + rand() ** 2 * 6, 5 + rand() * 8));
      mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(['#e58a78', '#eba58a', '#dd7468', '#f6d3b4'][Math.floor(rand() * 4)]));
    }
    mesh.frustumCulled = false; this.scene.add(mesh);
    const sq = new THREE.Shape([[-400, -400], [400, -400], [400, 400], [-400, 400]].map(([x, y]) => new THREE.Vector2(x, y)));
    sq.holes.push(new THREE.Path([[-44, -44], [-44, 44], [44, 44], [44, -44]].map(([x, y]) => new THREE.Vector2(x, y))));
    const ground = new THREE.Mesh(new THREE.ShapeGeometry(sq), new THREE.MeshLambertMaterial({ color: '#dd9276' }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = TOP - 0.02; this.scene.add(ground);
    this.scene.add(this.hemi);
  }
  private hemi = new THREE.HemisphereLight('#fff', '#ffffff', 0);

  // ---- loop --------------------------------------------------------------
  private start() { if (!this.raf && !this.dead && !document.hidden) { this.clock.update(); this.raf = requestAnimationFrame(this.loop); } }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    this.clock.update(); const dt = Math.min(this.clock.getDelta(), 0.1);
    this.tick(dt); this.renderer.render(this.scene, this.camera);
    // Frame-rate aware: shed resolution after a sustained slow spell (never on one hiccup).
    this.slow += (dt > 1 / 40 ? 1 : -1.5); this.slow = Math.max(0, this.slow);
    if (this.slow > 45 && this.dpr > 0.7) { this.dpr = Math.max(0.7, this.dpr * 0.82); this.slow = 0; this.resize(); }
  };
  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.fov = w < h ? 66 : 50; this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
  };
  private onVis = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; } else if (this.water) this.start(); };
  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    if (this.route === 'circles') { const id = this.pick(e); document.body.style.cursor = id ? 'pointer' : ''; if (id !== this.hovered) { this.hovered = id; } }
    else document.body.style.cursor = '';
  };
  private onClick = (e: MouseEvent) => { if (this.route === 'circles') { const id = this.pick(e); if (id) this.onKite?.(id); } };
  private ray = new THREE.Raycaster();
  private pick(e: MouseEvent): string | null {
    if (!(e.target instanceof Element) || e.target.closest('[data-ui]')) return null;
    this.ray.setFromCamera(new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2), this.camera);
    return this.ray.intersectObjects(this.hit, false)[0]?.object.userData.id ?? null;
  }

  private shot(): Shot {
    if (this.route === 'speak') {
      // Portrait screens look more steeply down, over the front steps rather than through them.
      if (window.innerWidth < 820) return { ...SHOTS.speak, p: [0, 17.5, 11.5], t: [0, 0, -1.2] };
      return this.aside ? { ...SHOTS.speak, p: [-4, 13, 13], x: 0.18 } : SHOTS.speak;
    }
    if (this.route !== 'home') return SHOTS[this.route];
    const x = this.climb * (CLIMB.length - 1), i = Math.min(CLIMB.length - 2, Math.floor(x)), f = x - i;
    const at = (k: 'p' | 't') => new THREE.CatmullRomCurve3(CLIMB.map((s) => new THREE.Vector3(...s[k])), false, 'catmullrom', 0.35).getPoint(this.climb).toArray() as V3;
    const mix = (a: number, b: number) => a + (b - a) * f;
    return { p: at('p'), t: at('t'), day: mix(CLIMB[i].day, CLIMB[i + 1].day), fill: mix(CLIMB[i].fill, CLIMB[i + 1].fill), x: mix(CLIMB[i].x, CLIMB[i + 1].x) };
  }

  private v = new THREE.Vector3(); private o = new THREE.Object3D();
  private tick(dt: number) {
    const u = this.shared; if (!this.still) u.uTime.value += Math.min(dt, 0.1); else u.uTime.value += this.bus.level > 0.05 ? dt * 0.4 : 0;
    this.bus.tick(dt); const hush = u.uHush, to = this.bus.level > 0.12 ? 1 : 0; hush.value += (to - hush.value) * Math.min(1, dt * (to ? 0.9 : 0.3)); // attention builds and fades slowly
    const s = this.shot(), k = this.still ? 1 : 1 - Math.exp(-dt * (this.route === 'home' ? 4.2 : 2.1));
    this.pos.lerp(this.v.set(...s.p), k); this.look.lerp(this.v.set(...s.t), k);
    this.day += (s.day - this.day) * k;
    const people = this.route === 'partner' && this.headcount != null ? Math.min(1.05, this.headcount / this.seatCount) : s.fill;
    this.fill += (people - this.fill) * Math.min(1, k * 0.8); u.uFill.value = this.fill;

    this.drift.lerp(this.pointer.x > 2 || this.still ? new THREE.Vector2() : this.pointer, 1 - Math.exp(-dt * 2));
    const cam = this.camera; cam.position.copy(this.pos);
    const amt = Math.min(1.1, this.pos.y * 0.09 + 0.25), side = this.v.copy(this.look).sub(this.pos).cross(cam.up).normalize();
    cam.position.addScaledVector(side, this.drift.x * amt); cam.position.y += this.drift.y * amt * 0.5;
    if (this.orbit) cam.position.applyAxisAngle(cam.up, this.orbit);
    if (this.camera.aspect < 0.8) { const back = this.v.copy(cam.position).sub(this.look).setY(0); if (this.pos.y > 9) cam.position.addScaledVector(back, 0.12); }
    cam.lookAt(this.look);
    this.shift += (s.x - this.shift) * k;
    const w = window.innerWidth, h = window.innerHeight, tall = w < 820;
    const start = this.route === 'home' ? Math.max(0, 1 - this.climb * 5) : 0; // 1 at the water, 0 from the second stop up
    const lift = !tall ? 0 : this.route === 'speak' ? 0.12 : this.route === 'home' ? 0.17 + start * 0.1 : 0.24;
    cam.setViewOffset(w, h, (tall ? start * 0.42 : -this.shift) * w, lift * h, w, h);
    for (const c of this.crowd) { let n = 0; while (n < c.seats.length && c.seats[n].order < this.fill + 0.04) n++; c.mesh.count = n; }

    const mo = momentAt(this.day), dir = sunDirection(mo, this.v);
    const su = this.sky.uniforms; su.uTop.value.copy(mo.top); su.uHor.value.copy(mo.horizon); su.uMid.value.copy(mo.mid); su.uSun.value.copy(mo.sun).multiplyScalar(Math.min(1, mo.sunI * 0.5)); su.uDir.value.copy(dir);
    u.uSky.value.copy(mo.sky); u.uSunTint.value.copy(mo.sun); u.uBounce.value = mo.bounce; u.uLamp.value = mo.lamp * (1 + 0.05 * Math.sin(u.uTime.value * 9) * Math.sin(u.uTime.value * 5.3));
    this.sun.color.copy(mo.sun); this.sun.intensity = mo.sunI;
    this.hemi.color.copy(mo.sky); this.hemi.groundColor.copy(mo.horizon); this.hemi.intensity = 1.5;
    const fog = this.scene.fog as THREE.FogExp2; fog.color.copy(mo.horizon); fog.density = mo.fog;
    if (dir.angleTo(this.lastSun) > 0.012 || Math.abs(this.fill - this.shadowFill) > 0.04) {
      this.lastSun.copy(dir); this.shadowFill = this.fill;
      this.sun.target.position.set(0, 12, 0); this.sun.position.copy(dir).multiplyScalar(95).add(this.sun.target.position); this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.speaker) this.speaker.visible = true;
    this.tickKites(dt); this.tickPrint(dt);
  }

  private tickKites(dt: number) {
    const t = this.shared.uTime.value, show = this.route === 'circles' || this.route === 'community' || (this.route === 'home' && this.climb > 0.4);
    for (const kt of this.kites) {
      const { group: g, seed, home } = kt, line = g.userData.line as THREE.Line;
      g.visible = line.visible = show; if (!show) continue;
      const rank = this.picks?.indexOf(kt.id) ?? -1, on = !this.picks || rank >= 0 || this.hovered === kt.id;
      kt.on += ((on ? 1 : 0) - kt.on) * Math.min(1, dt * 3);
      const goal = this.v.copy(home);
      if (rank >= 0) goal.set([-1, 6.5, -8][rank] ?? 0, [34.5, 31.5, 31][rank] ?? 32, [-1, -4, -5][rank] ?? 0);
      else if (this.picks) goal.z -= 14;
      goal.x += Math.sin(t * 0.5 + seed * 20) * 0.7; goal.y += Math.sin(t * 0.8 + seed * 33) * 0.5;
      g.position.lerp(goal, Math.min(1, dt * 1.6));
      const hot = this.hovered === kt.id ? 1.32 : 1; const sc = THREE.MathUtils.lerp(g.scale.x, 1.5 * hot * (0.62 + 0.38 * kt.on), Math.min(1, dt * 7)); g.scale.setScalar(sc);
      g.rotation.set(-0.12 + Math.sin(t * 1.3 + seed * 9) * 0.1, Math.sin(t * 0.6 + seed * 5) * 0.25, (seed - 0.5) * 0.7 + Math.sin(t * 0.9 + seed * 50) * 0.16);
      const tail = g.userData.tail as THREE.InstancedMesh;
      for (let i = 0; i < 8; i++) { this.o.position.set(Math.sin(t * 3 - i * 0.7 + seed * 8) * 0.05 * (i + 1), -1.95 - i * 0.34, Math.cos(t * 2.4 - i * 0.6) * 0.04 * i); this.o.rotation.set(0, i, i % 2 ? Math.PI : 0); this.o.updateMatrix(); tail.setMatrixAt(i, this.o.matrix); }
      tail.instanceMatrix.needsUpdate = true;
      const a = line.geometry.attributes.position as THREE.BufferAttribute, ex = home.x * 0.8, ez = -30.5;
      for (let i = 0; i <= 16; i++) { const f = i / 16; a.setXYZ(i, THREE.MathUtils.lerp(g.position.x, ex, f), THREE.MathUtils.lerp(g.position.y, TOP + 1.4, f) - Math.sin(f * Math.PI) * 1.6, THREE.MathUtils.lerp(g.position.z, ez, f)); }
      a.needsUpdate = true;
    }
  }

  private tickPrint(dt: number) {
    this.printVisible += ((this.wantPrint ? 1 : 0) - this.printVisible) * Math.min(1, dt * 3);
    this.print.visible = this.printVisible > 0.01; if (!this.print.visible) return;
    const k = Math.min(1, dt * 7);
    this.cells.forEach((c, i) => {
      this.heights[i] += (this.goals[i] - this.heights[i]) * k; const h = this.heights[i] * this.printVisible;
      this.o.position.set(c.x, -0.3, c.z); this.o.rotation.set(0, 0, 0); this.o.scale.set(h < 0.02 ? 0 : 1, Math.max(h, 0.001), h < 0.02 ? 0 : 1); this.o.updateMatrix(); this.print.setMatrixAt(i, this.o.matrix);
    });
    this.o.scale.setScalar(1); this.print.instanceMatrix.needsUpdate = true;
  }
}
export { LEVELS };
