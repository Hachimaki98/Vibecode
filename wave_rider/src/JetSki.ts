import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Water } from './Water';
import { InputState } from './InputManager';

// ── Vehicle tuning ─────────────────────────────────────────────
interface VehicleStats {
  maxForce: number;
  maxSpeed: number;
  turnTorque: number;
  mass: number;
  buoyancy: number;
  drag: number;
  lateralDrag: number;
  angularDamping: number;
  verticalDamping: number; // damps vertical oscillation when on water
}

const ALL_ROUNDER: VehicleStats = {
  maxForce: 900,
  maxSpeed: 28,
  turnTorque: 200,
  mass: 80,
  buoyancy: 40,
  drag: 3.5,
  lateralDrag: 18,
  angularDamping: 0.92,
  verticalDamping: 12,
};

// Four hull "float points" for multi-point buoyancy (local space)
const FLOAT_POINTS: CANNON.Vec3[] = [
  new CANNON.Vec3(-0.35, -0.2,  1.0),   // front-left
  new CANNON.Vec3( 0.35, -0.2,  1.0),   // front-right
  new CANNON.Vec3(-0.35, -0.2, -0.8),   // back-left
  new CANNON.Vec3( 0.35, -0.2, -0.8),   // back-right
];

// ── JetSki class ───────────────────────────────────────────────
export class JetSki {
  mesh: THREE.Group;
  body: CANNON.Body;

  private stats: VehicleStats;
  private turboMultiplier = 1;

  /* water-spray particle system */
  private sprayPoints: THREE.Points;
  private sprayGeo: THREE.BufferGeometry;

  constructor(world: CANNON.World) {
    this.stats = { ...ALL_ROUNDER };

    // ── Physics body ──
    const shape = new CANNON.Box(new CANNON.Vec3(0.5, 0.22, 1.2));
    this.body = new CANNON.Body({
      mass: this.stats.mass,
      shape,
      linearDamping: 0.08,
      angularDamping: this.stats.angularDamping,
    });
    this.body.position.set(0, 2, 0);
    world.addBody(this.body);

    // ── Visual mesh ──
    this.mesh = this.buildMesh();

    // ── Spray particles ──
    const count = 60;
    const pos = new Float32Array(count * 3);
    this.sprayGeo = new THREE.BufferGeometry();
    this.sprayGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sprayPoints = new THREE.Points(
      this.sprayGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.35,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
  }

  // ── Build jet-ski visual from primitives ──
  private buildMesh(): THREE.Group {
    const g = new THREE.Group();

    // Hull outline (Shape → ExtrudeGeometry → rotate flat)
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, 1.4);        // back centre
    hullShape.lineTo(0.5, 1.0);
    hullShape.lineTo(0.55, 0);
    hullShape.lineTo(0.5, -0.8);
    hullShape.lineTo(0.3, -1.35);
    hullShape.lineTo(0, -1.55);      // nose tip
    hullShape.lineTo(-0.3, -1.35);
    hullShape.lineTo(-0.5, -0.8);
    hullShape.lineTo(-0.55, 0);
    hullShape.lineTo(-0.5, 1.0);
    hullShape.closePath();

    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.35,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    // Lay flat: extrude Z → Y height;  shape Y → -Z (forward = +Z)
    hullGeo.rotateX(-Math.PI / 2);
    hullGeo.translate(0, -0.08, 0);

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x1565c0,
      metalness: 0.3,
      roughness: 0.5,
    });
    g.add(new THREE.Mesh(hullGeo, hullMat));

    // Deck
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.18, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.6 }),
    );
    deck.position.set(0, 0.22, -0.1);
    g.add(deck);

    // Seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.14, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x212121 }),
    );
    seat.position.set(0, 0.38, -0.2);
    g.add(seat);

    // Handlebar post + bar
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x9e9e9e,
      metalness: 0.8,
      roughness: 0.2,
    });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 8), metalMat);
    post.position.set(0, 0.48, 0.55);
    g.add(post);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), metalMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.67, 0.55);
    g.add(bar);

    // Grips
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    for (const xOff of [-0.35, 0.35]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), gripMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(xOff, 0.67, 0.55);
      g.add(grip);
    }

    // Racing stripe
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.02, 2.4),
      new THREE.MeshStandardMaterial({
        color: 0xff6f00,
        emissive: 0xff6f00,
        emissiveIntensity: 0.4,
      }),
    );
    stripe.position.set(0, 0.28, 0.05);
    g.add(stripe);

    return g;
  }

  getSpray(): THREE.Points {
    return this.sprayPoints;
  }

  setTurbo(mult: number): void {
    this.turboMultiplier = mult;
  }

  // ── Physics tick ─────────────────────────────────────────────
  update(dt: number, time: number, input: InputState, water: Water): void {
    // ── Buoyancy ──
    // Sample 4 hull corners for submersion depth, but apply the TOTAL
    // buoyancy as a single force at the centre of mass.  This avoids the
    // asymmetric torques that caused continuous flipping.
    let totalBuoyancy = 0;
    let submergedCount = 0;
    for (const lp of FLOAT_POINTS) {
      const wp = this.body.pointToWorldFrame(lp);
      const wh = water.getHeight(wp.x, wp.z, time);
      const depth = wh - wp.y;
      if (depth > 0) {
        submergedCount++;
        totalBuoyancy += Math.min(depth, 2.0) * this.stats.buoyancy * this.stats.mass;
      }
    }
    if (totalBuoyancy > 0) {
      // Apply at centre of mass (no second arg) → zero torque
      this.body.applyForce(new CANNON.Vec3(0, totalBuoyancy, 0));
    }

    const inWater = submergedCount >= 1;

    if (inWater) {
      // ── Vertical damping — reduce bobbing ──
      this.body.applyForce(
        new CANNON.Vec3(
          0,
          -this.body.velocity.y * this.stats.verticalDamping * this.stats.mass,
          0,
        ),
      );

      // ── Propulsion ──
      if (input.throttle > 0) {
        const fwd = this.body.quaternion.vmult(new CANNON.Vec3(0, 0, 1));
        const spd = this.body.velocity.length();
        const factor = Math.max(0.15, 1 - spd / this.stats.maxSpeed);
        const f = fwd.scale(
          this.stats.maxForce * input.throttle * factor * this.turboMultiplier,
        );
        this.body.applyForce(f);
      }

      // ── Braking ──
      if (input.brake > 0) {
        const vel = this.body.velocity;
        const len = vel.length();
        if (len > 0.5) {
          const brk = vel.scale((-this.stats.maxForce * 0.35 * input.brake) / len);
          this.body.applyForce(brk);
        }
      }

      // ── Steering (world-Y torque) ──
      if (input.steer !== 0) {
        const speedFactor = Math.min(1, Math.max(0.15, this.body.velocity.length() / 3));
        this.body.applyTorque(
          new CANNON.Vec3(0, -input.steer * this.stats.turnTorque * speedFactor, 0),
        );
      }

      // ── Lateral drag ──
      const localVel = this.body.quaternion.conjugate().vmult(this.body.velocity);
      const latF = this.body.quaternion.vmult(
        new CANNON.Vec3(-localVel.x * this.stats.lateralDrag, 0, 0),
      );
      this.body.applyForce(latF);

      // ── General drag ──
      this.body.applyForce(this.body.velocity.scale(-this.stats.drag));

      // ── Lean forward (Shift) — GDD: reduce bounce, increase drag ──
      if (input.leanForward) {
        this.body.applyForce(
          new CANNON.Vec3(0, -this.stats.mass * 12, 0),
        );
        this.body.applyForce(
          new CANNON.Vec3(0, -this.body.velocity.y * this.stats.mass * 2, 0),
        );
        this.body.applyForce(
          this.body.velocity.scale(-this.stats.drag * 1.5),
        );
      }
    } else {
      // Airborne — extra gravity pull
      this.body.applyForce(
        new CANNON.Vec3(0, -this.stats.mass * 2.5, 0),
      );
    }

    // ── ORIENTATION CORRECTION ──
    // Instead of force-based righting (which overshoots and oscillates),
    // directly slerp the quaternion toward an upright target each frame.
    // This guarantees the craft never flips while still feeling physical.
    if (inWater) {
      // Current yaw from the forward vector projected onto XZ
      const fwd = this.body.quaternion.vmult(new CANNON.Vec3(0, 0, 1));
      const yaw = Math.atan2(fwd.x, fwd.z);

      // Upright quaternion preserving current yaw
      const uprightQ = new CANNON.Quaternion();
      uprightQ.setFromEuler(0, yaw, 0);

      // Gentle wave-surface tilt so the craft visually follows the water
      const n = water.getNormal(this.body.position.x, this.body.position.z, time);
      const wavePitch = Math.atan2(-n.z, n.y) * 0.25;
      const waveRoll  = Math.atan2(n.x, n.y) * 0.25;

      // Lean-forward pitch when Shift held (visible nose-down)
      const leanPitch = input.leanForward ? -0.18 : 0;

      // Lean into turns
      const speed = this.body.velocity.length();
      const turnBank = input.steer * Math.min(speed / 15, 1) * 0.14;

      const tiltQ = new CANNON.Quaternion();
      tiltQ.setFromEuler(wavePitch + leanPitch, 0, waveRoll + turnBank);

      const targetQ = new CANNON.Quaternion();
      uprightQ.mult(tiltQ, targetQ);

      // Slerp toward target (0.15 = strong but smooth correction)
      const corrected = new CANNON.Quaternion();
      this.body.quaternion.slerp(targetQ, 0.15, corrected);
      this.body.quaternion.copy(corrected);

      // Suppress residual pitch/roll angular velocity
      this.body.angularVelocity.x *= 0.8;
      this.body.angularVelocity.z *= 0.8;
    }

    // ── Sync visual mesh ← physics body ──
    this.mesh.position.set(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z,
    );
    this.mesh.quaternion.set(
      this.body.quaternion.x,
      this.body.quaternion.y,
      this.body.quaternion.z,
      this.body.quaternion.w,
    );

    this.updateSpray(time, inWater, input.throttle);
  }

  // ── Spray particles ──────────────────────────────────────────
  private updateSpray(time: number, inWater: boolean, throttle: number): void {
    const arr = this.sprayGeo.attributes.position.array as Float32Array;
    const speed = this.body.velocity.length();

    for (let i = 0; i < arr.length / 3; i++) {
      if (inWater && speed > 2 && throttle > 0) {
        const life = ((time * 8 + i * 0.4) % 1);
        const back = -1.4 - life * 3;
        const side = Math.sin(time * 6 + i * 1.7) * (0.6 + life);
        const up   = Math.sin(life * Math.PI) * Math.min(speed * 0.12, 1.8);

        const wp = this.body.pointToWorldFrame(new CANNON.Vec3(side, up, back));
        arr[i * 3]     = wp.x;
        arr[i * 3 + 1] = wp.y;
        arr[i * 3 + 2] = wp.z;
      } else {
        arr[i * 3 + 1] = -100; // hide below water
      }
    }
    this.sprayGeo.attributes.position.needsUpdate = true;
  }

  // ── Helpers ──────────────────────────────────────────────────
  getPosition(): THREE.Vector3 {
    const p = this.body.position;
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  getSpeed(): number {
    return this.body.velocity.length();
  }

  getForward(): THREE.Vector3 {
    const f = this.body.quaternion.vmult(new CANNON.Vec3(0, 0, 1));
    return new THREE.Vector3(f.x, f.y, f.z);
  }

  reset(pos: THREE.Vector3, yAngle: number): void {
    this.body.position.set(pos.x, pos.y, pos.z);
    this.body.velocity.setZero();
    this.body.angularVelocity.setZero();
    this.body.quaternion.setFromEuler(0, yAngle, 0);
    this.turboMultiplier = 1;
  }
}
