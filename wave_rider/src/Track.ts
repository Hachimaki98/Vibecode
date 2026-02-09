import * as THREE from 'three';
import { Water } from './Water';

// ── Types ──────────────────────────────────────────────────────
export interface BuoyDef {
  position: THREE.Vector3;
  type: 'red' | 'yellow';
  approachDir: THREE.Vector3;  // normalised direction the player approaches FROM (prev→this)
}

export enum PassResult {
  NONE,
  CORRECT,
  WRONG,
}

export interface TrackUpdateResult {
  pass: PassResult;
  lap: number;
  finished: boolean;
}

// ── Course data ────────────────────────────────────────────────
// Each entry: x, z, buoy colour.  The course is a closed loop.
const COURSE: { x: number; z: number; type: 'red' | 'yellow' }[] = [
  { x:   0, z:  20, type: 'red'    },
  { x:  30, z:  55, type: 'yellow' },
  { x:  55, z:  95, type: 'red'    },
  { x:  48, z: 140, type: 'yellow' },
  { x:  25, z: 178, type: 'red'    },
  { x:  -5, z: 200, type: 'yellow' },
  { x: -38, z: 192, type: 'red'    },
  { x: -62, z: 160, type: 'yellow' },
  { x: -68, z: 115, type: 'red'    },
  { x: -55, z:  70, type: 'yellow' },
  { x: -30, z:  35, type: 'red'    },
  { x: -10, z:  10, type: 'yellow' },
];

// ── Internal state per buoy ────────────────────────────────────
interface BuoyState {
  def: BuoyDef;
  mesh: THREE.Group;
  passed: boolean;
}

// ── Track class ────────────────────────────────────────────────
export class Track {
  private buoys: BuoyState[] = [];
  private currentIdx = 0;
  private prevAlong = -999;

  lap = 1;
  readonly totalLaps = 3;
  missCount = 0;
  turboMeter = 0;

  /* Start/finish gate meshes */
  private gatePoles: THREE.Group;

  constructor(private scene: THREE.Scene) {
    this.buildBuoys();
    this.gatePoles = this.buildGate();
    scene.add(this.gatePoles);
  }

  // ── Build buoys ──
  private buildBuoys(): void {
    for (let i = 0; i < COURSE.length; i++) {
      const c  = COURSE[i];
      const cp = COURSE[(i - 1 + COURSE.length) % COURSE.length]; // previous waypoint

      // Approach direction = how the player arrives at this buoy (prev → this)
      const approachDir = new THREE.Vector3(c.x - cp.x, 0, c.z - cp.z).normalize();

      // Perpendicular: which side the player should pass on
      // Red = pass RIGHT of buoy  →  arrow points RIGHT of approach
      // Yellow = pass LEFT of buoy  →  arrow points LEFT of approach
      const passDir =
        c.type === 'red'
          ? new THREE.Vector3(approachDir.z, 0, -approachDir.x)   // right
          : new THREE.Vector3(-approachDir.z, 0, approachDir.x);  // left

      const def: BuoyDef = {
        position: new THREE.Vector3(c.x, 0, c.z),
        type: c.type,
        approachDir,
      };

      const mesh = this.makeBuoyMesh(c.type, passDir);
      mesh.position.set(c.x, 0, c.z);
      this.scene.add(mesh);
      this.buoys.push({ def, mesh, passed: false });
    }
  }

  private makeBuoyMesh(type: 'red' | 'yellow', passDir: THREE.Vector3): THREE.Group {
    const g = new THREE.Group();
    const col   = type === 'red' ? 0xe53935 : 0xfdd835;
    const emCol = type === 'red' ? 0x8b0000 : 0x8b8000;

    // Floating barrel
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.75, 1.5, 12),
      new THREE.MeshStandardMaterial({ color: col, emissive: emCol, emissiveIntensity: 0.3, roughness: 0.7 }),
    );
    barrel.position.y = 0.75;
    g.add(barrel);

    // White stripe
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.63, 0.72, 0.25, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff }),
    );
    stripe.position.y = 0.75;
    g.add(stripe);

    // Top sphere beacon
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 8),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 }),
    );
    beacon.position.y = 1.8;
    g.add(beacon);

    // ── Directional arrow floating above the buoy ──
    const arrowMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.7,
    });

    const arrowGroup = new THREE.Group();

    // Shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.18), arrowMat);
    arrowGroup.add(shaft);

    // Arrowhead (cone pointing in +X)
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 6), arrowMat);
    head.rotation.z = -Math.PI / 2;
    head.position.x = 1.03;
    arrowGroup.add(head);

    // Position above buoy, offset slightly toward the pass side
    arrowGroup.position.set(passDir.x * 0.6, 3.0, passDir.z * 0.6);

    // Rotate so the arrow's +X axis aligns with passDir
    const angle = Math.atan2(passDir.x, passDir.z);
    arrowGroup.rotation.y = angle - Math.PI / 2;

    g.add(arrowGroup);

    return g;
  }

  // ── Start / finish gate ──
  private buildGate(): THREE.Group {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee });
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0x000000,
      emissive: 0x222222,
      side: THREE.DoubleSide,
    });

    for (const xOff of [-4, 4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 8), poleMat);
      pole.position.set(xOff, 3, 0);
      g.add(pole);
    }

    // Chequered banner (simple box)
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(8, 1, 0.05),
      flagMat,
    );
    banner.position.set(0, 5.5, 0);
    g.add(banner);

    // Small "START" text → white stripe on the banner
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3 });
    const s = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 0.06), stripeMat);
    s.position.set(0, 5.5, 0.03);
    g.add(s);

    g.position.set(0, 0, -2);
    return g;
  }

  // ── Per-frame update ─────────────────────────────────────────
  update(playerPos: THREE.Vector3, playerVel: THREE.Vector3, time: number, water: Water): TrackUpdateResult {
    let pass = PassResult.NONE;
    let finished = false;

    // Animate buoys on water surface
    for (let i = 0; i < this.buoys.length; i++) {
      const b = this.buoys[i];
      const wh = water.getHeight(b.def.position.x, b.def.position.z, time);
      b.mesh.position.y = wh;
      b.mesh.rotation.x = Math.sin(time * 1.6 + b.def.position.x * 0.3) * 0.08;
      b.mesh.rotation.z = Math.cos(time * 1.3 + b.def.position.z * 0.3) * 0.06;

      // Pulse the current-target buoy
      const isTarget = i === this.currentIdx;
      b.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const m = child.material as THREE.MeshStandardMaterial;
          if (m.emissiveIntensity !== undefined) {
            m.emissiveIntensity = isTarget
              ? 0.5 + Math.sin(time * 6) * 0.35
              : 0.3;
          }
        }
      });
    }

    // Animate gate on water
    const gateWh = water.getHeight(0, -2, time);
    this.gatePoles.position.y = gateWh;

    // ── Buoy pass detection ──
    if (this.currentIdx < this.buoys.length) {
      const buoy = this.buoys[this.currentIdx];
      const rel = new THREE.Vector3().subVectors(playerPos, buoy.def.position);
      rel.y = 0;
      const dist = rel.length();

      // Gate: use the approach direction (prev→this buoy) to detect
      // when the player crosses from "approaching" to "past" the buoy
      const along = rel.dot(buoy.def.approachDir);

      // Crossed the buoy plane (behind → ahead) while close enough
      if (this.prevAlong <= 0 && along > 0 && dist < 16) {
        // ── Side check using player's VELOCITY direction ──
        // This makes left/right intuitive from the player's perspective
        // regardless of track geometry.
        const vel = playerVel.clone();
        vel.y = 0;
        const speed = vel.length();

        if (speed > 0.5) {
          vel.divideScalar(speed); // normalise

          // Vector from player TO buoy
          const toBuoy = new THREE.Vector3().subVectors(buoy.def.position, playerPos);
          toBuoy.y = 0;

          // 2-D cross (velDir × toBuoy):
          //   positive → buoy is to the LEFT  → player passed RIGHT of buoy
          //   negative → buoy is to the RIGHT → player passed LEFT  of buoy
          const cross = vel.x * toBuoy.z - vel.z * toBuoy.x;

          const correct =
            (buoy.def.type === 'red'    && cross > 0) ||   // red:    pass RIGHT
            (buoy.def.type === 'yellow' && cross < 0);      // yellow: pass LEFT

          if (correct) {
            this.turboMeter = Math.min(this.turboMeter + 0.22, 1.0);
            pass = PassResult.CORRECT;
          } else {
            this.missCount++;
            this.turboMeter = 0;
            pass = PassResult.WRONG;
          }
        } else {
          // Too slow to determine side → treat as miss
          this.missCount++;
          this.turboMeter = 0;
          pass = PassResult.WRONG;
        }

        buoy.passed = true;
        this.advance();
      }
      // Auto-miss if player went way past without triggering
      else if (along > 30) {
        this.missCount++;
        this.turboMeter = 0;
        pass = PassResult.WRONG;
        buoy.passed = true;
        this.advance();
      }

      this.prevAlong = along;
    }

    // Turbo decay
    this.turboMeter = Math.max(0, this.turboMeter - 0.003);

    // Check lap wrap
    if (this.lap > this.totalLaps) {
      finished = true;
      this.lap = this.totalLaps; // clamp display
    }

    return { pass, lap: Math.min(this.lap, this.totalLaps), finished };
  }

  private advance(): void {
    this.currentIdx++;
    this.prevAlong = -999;

    if (this.currentIdx >= this.buoys.length) {
      this.lap++;
      this.currentIdx = 0;
      for (const b of this.buoys) b.passed = false;
    }
  }

  // ── Queries ──────────────────────────────────────────────────
  getCurrentBuoyPosition(): THREE.Vector3 | null {
    if (this.currentIdx < this.buoys.length) {
      return this.buoys[this.currentIdx].def.position.clone();
    }
    return this.buoys.length > 0 ? this.buoys[0].def.position.clone() : null;
  }

  getCurrentBuoyType(): 'red' | 'yellow' | null {
    if (this.currentIdx < this.buoys.length) {
      return this.buoys[this.currentIdx].def.type;
    }
    return null;
  }

  isDisqualified(): boolean {
    return this.missCount >= 5;
  }

  reset(): void {
    this.currentIdx = 0;
    this.prevAlong = -999;
    this.lap = 1;
    this.missCount = 0;
    this.turboMeter = 0;
    for (const b of this.buoys) b.passed = false;
  }
}
