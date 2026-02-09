import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Water } from './Water';
import { JetSki } from './JetSki';
import { Track, PassResult } from './Track';
import { HUD } from './HUD';
import { InputManager, InputState } from './InputManager';

type GameState = 'menu' | 'countdown' | 'racing' | 'finished';

// ── Start position & orientation ───────────────────────────────
const START_POS = new THREE.Vector3(0, 2, -5);
const START_ANGLE = 0; // facing +Z

export class Game {
  /* Three.js core */
  private scene:    THREE.Scene;
  private camera:   THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private clock:    THREE.Clock;

  /* Cannon-es physics */
  private world: CANNON.World;

  /* Game objects */
  private water:  Water;
  private jetSki: JetSki;
  private track:  Track;
  private hud:    HUD;
  private input:  InputManager;

  /* Next-buoy directional arrow */
  private arrow: THREE.Mesh;

  /* State */
  private state: GameState = 'menu';
  private countdownStart = 0;
  private raceStart      = 0;

  /* Camera smoothing */
  private camPos    = new THREE.Vector3(0, 8, -15);
  private camTarget = new THREE.Vector3(0, 0, 10);

  // ────────────────────────────────────────────────────────────
  constructor() {
    // ── Renderer ──
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    document.body.prepend(this.renderer.domElement);

    // ── Scene ──
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7ec8e3);
    this.scene.fog = new THREE.FogExp2(0x7ec8e3, 0.0025);

    // ── Camera ──
    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    this.camera.position.set(0, 8, -15);

    this.clock = new THREE.Clock();

    // ── Physics ──
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });

    // ── Lighting ──
    this.addLighting();

    // ── Environment dressing ──
    this.addEnvironment();

    // ── Water ──
    this.water = new Water();
    this.scene.add(this.water.mesh);

    // ── Jet Ski ──
    this.jetSki = new JetSki(this.world);
    this.scene.add(this.jetSki.mesh);
    this.scene.add(this.jetSki.getSpray());

    // ── Track + Buoys ──
    this.track = new Track(this.scene);

    // ── HUD ──
    this.hud = new HUD();

    // ── Input ──
    this.input = new InputManager();

    // ── Next-buoy arrow indicator ──
    const arrowGeo = new THREE.ConeGeometry(0.35, 1.2, 6);
    arrowGeo.rotateX(Math.PI / 2);
    this.arrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0xe53935, transparent: true, opacity: 0.85 }),
    );
    this.arrow.visible = false;
    this.scene.add(this.arrow);

    // ── Reset jet ski to start ──
    this.jetSki.reset(START_POS, START_ANGLE);
    this.camPos.set(0, 8, -15);
    this.camTarget.set(0, 0, 10);

    // ── Resize handler ──
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // ── Lighting ─────────────────────────────────────────────────
  private addLighting(): void {
    const sun = new THREE.DirectionalLight(0xfff5e1, 1.6);
    sun.position.set(60, 90, 40);
    this.scene.add(sun);

    this.scene.add(new THREE.HemisphereLight(0x87ceeb, 0x006994, 0.55));
    this.scene.add(new THREE.AmbientLight(0x404060, 0.25));
  }

  // ── Environment ──────────────────────────────────────────────
  private addEnvironment(): void {
    this.addIsland(85, 105, 16);
    this.addIsland(-105, 155, 22);
    this.addIsland(125, -45, 13);
    this.addIsland(-30, 260, 18);

    this.addPalmTree(82, 102);
    this.addPalmTree(88, 108);
    this.addPalmTree(-100, 150);
    this.addPalmTree(-108, 160);
    this.addPalmTree(122, -42);
    this.addPalmTree(-28, 256);
    this.addPalmTree(-35, 262);
  }

  private addIsland(x: number, z: number, r: number): void {
    // Sandy cone
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r, 5, 16),
      new THREE.MeshStandardMaterial({ color: 0xf4e0b3, roughness: 0.9 }),
    );
    cone.position.set(x, 1.5, z);
    this.scene.add(cone);

    // Green top
    const top = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.65, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 }),
    );
    top.position.set(x, 4.5, z);
    top.scale.y = 0.35;
    this.scene.add(top);
  }

  private addPalmTree(x: number, z: number): void {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.45, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x8d6e63 }),
    );
    trunk.position.set(x, 7, z);
    this.scene.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x33691e, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(2.5, 3.5, 4), leafMat);
      leaf.position.set(
        x + Math.cos(a) * 1.2,
        11.5,
        z + Math.sin(a) * 1.2,
      );
      leaf.rotation.x = Math.cos(a) * 0.6;
      leaf.rotation.z = Math.sin(a) * 0.6;
      this.scene.add(leaf);
    }
  }

  // ── Public entry ─────────────────────────────────────────────
  start(): void {
    this.hud.showMenu();
    this.hud.hideRaceHUD();
    this.animate();
  }

  // ── Main loop ────────────────────────────────────────────────
  private animate = (): void => {
    requestAnimationFrame(this.animate);

    const dt      = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    const inp     = this.input.getState();

    switch (this.state) {
      case 'menu':      this.tickMenu(dt, elapsed, inp);      break;
      case 'countdown': this.tickCountdown(dt, elapsed);      break;
      case 'racing':    this.tickRacing(dt, elapsed, inp);    break;
      case 'finished':  this.tickFinished(dt, elapsed, inp);  break;
    }

    this.water.update(elapsed, this.camera.position);
    this.renderer.render(this.scene, this.camera);
  };

  // ── State ticks ──────────────────────────────────────────────

  private tickMenu(dt: number, t: number, inp: InputState): void {
    // Gentle camera orbit
    this.camera.position.set(
      Math.sin(t * 0.15) * 14,
      7 + Math.sin(t * 0.25) * 1.5,
      -12 + Math.cos(t * 0.12) * 8,
    );
    this.camera.lookAt(0, 0, 60);

    // Float the idle jet ski
    this.world.step(1 / 60, dt, 3);
    this.jetSki.update(dt, t, noInput(), this.water);

    if (inp.enter) {
      this.hud.hideMenu();
      this.hud.showRaceHUD();
      this.state = 'countdown';
      this.countdownStart = t;
      this.jetSki.reset(START_POS, START_ANGLE);
      this.track.reset();
      this.hud.updateMissCount(0);
      this.hud.updateTurbo(0);
      this.hud.updateLap(1, 3);
    }
  }

  private tickCountdown(dt: number, t: number): void {
    this.world.step(1 / 60, dt, 3);
    this.jetSki.update(dt, t, noInput(), this.water);
    this.updateCamera(dt);

    const diff = t - this.countdownStart;
    if (diff < 1)       this.hud.showCountdown('3');
    else if (diff < 2)  this.hud.showCountdown('2');
    else if (diff < 3)  this.hud.showCountdown('1');
    else if (diff < 3.7) this.hud.showCountdown('GO!');
    else {
      this.hud.hideCountdown();
      this.state = 'racing';
      this.raceStart = t;
    }
  }

  private tickRacing(dt: number, t: number, inp: InputState): void {
    // Physics
    this.world.step(1 / 60, dt, 3);

    // Turbo boost
    const turbo = this.track.turboMeter >= 0.95 ? 1.5 : 1.0;
    this.jetSki.setTurbo(turbo);

    this.jetSki.update(dt, t, inp, this.water);

    // Track / buoy logic
    const vel = new THREE.Vector3(
      this.jetSki.body.velocity.x,
      this.jetSki.body.velocity.y,
      this.jetSki.body.velocity.z,
    );
    const res = this.track.update(this.jetSki.getPosition(), vel, t, this.water);

    if (res.pass === PassResult.CORRECT) {
      this.hud.showFeedback('NICE!', '#4caf50');
    } else if (res.pass === PassResult.WRONG) {
      this.hud.showFeedback('MISS!', '#f44336');
    }

    // HUD
    this.hud.updateSpeed(this.jetSki.getSpeed());
    this.hud.updateTurbo(this.track.turboMeter);
    this.hud.updateLap(res.lap, this.track.totalLaps);
    this.hud.updateMissCount(this.track.missCount);
    this.hud.updateBuoyHint(this.track.getCurrentBuoyType());

    // Arrow indicator pointing to next buoy
    this.updateArrow(t);

    // End conditions
    if (res.finished) {
      this.state = 'finished';
      this.arrow.visible = false;
      this.hud.showFinish((t - this.raceStart) * 1000);
    }
    if (this.track.isDisqualified()) {
      this.state = 'finished';
      this.arrow.visible = false;
      this.hud.showDisqualified();
    }

    this.updateCamera(dt);
  }

  private tickFinished(dt: number, t: number, inp: InputState): void {
    this.world.step(1 / 60, dt, 3);
    this.jetSki.update(dt, t, noInput(), this.water);
    this.updateCamera(dt);

    if (inp.enter) {
      this.hud.hideFinish();
      this.state = 'countdown';
      this.countdownStart = t;
      this.jetSki.reset(START_POS, START_ANGLE);
      this.track.reset();
      this.hud.updateMissCount(0);
      this.hud.updateTurbo(0);
    }
  }

  // ── Arrow indicator ──────────────────────────────────────────
  private updateArrow(t: number): void {
    const nextPos = this.track.getCurrentBuoyPosition();
    if (!nextPos) { this.arrow.visible = false; return; }

    const skPos = this.jetSki.getPosition();
    const above = skPos.clone();
    above.y += 3.5;

    this.arrow.position.copy(above);

    // Point arrow toward next buoy
    const dir = new THREE.Vector3().subVectors(nextPos, above);
    dir.y = 0;
    dir.normalize();
    const angle = Math.atan2(dir.x, dir.z);
    this.arrow.rotation.set(0, angle, 0);

    // Colour matches buoy type
    const buoyType = this.track.getCurrentBuoyType();
    const col = buoyType === 'red' ? 0xe53935 : 0xfdd835;
    (this.arrow.material as THREE.MeshBasicMaterial).color.set(col);

    // Gentle bob
    this.arrow.position.y += Math.sin(t * 4) * 0.2;
    this.arrow.visible = true;
  }

  // ── Chase camera ─────────────────────────────────────────────
  private updateCamera(dt: number): void {
    const pos = this.jetSki.getPosition();
    const fwd = this.jetSki.getForward();

    const idealPos = pos.clone().add(
      new THREE.Vector3(-fwd.x * 13, 6.5, -fwd.z * 13),
    );
    const idealTarget = pos.clone().add(
      new THREE.Vector3(fwd.x * 8, 1, fwd.z * 8),
    );

    const t = 1 - Math.exp(-3.5 * dt);
    this.camPos.lerp(idealPos, t);
    this.camTarget.lerp(idealTarget, t);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }
}

// ── Helper ─────────────────────────────────────────────────────
function noInput(): InputState {
  return { throttle: 0, brake: 0, steer: 0, leanForward: false, enter: false };
}
