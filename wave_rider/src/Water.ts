import * as THREE from 'three';

export interface WaveParams {
  amplitude: number;
  wavelength: number;
  steepness: number;
  direction: [number, number];
  speed: number;
}

const DEFAULT_WAVES: WaveParams[] = [
  { amplitude: 0.55, wavelength: 28, steepness: 0.28, direction: [1, 0.5], speed: 1.4 },
  { amplitude: 0.35, wavelength: 18, steepness: 0.22, direction: [0.5, 1.0], speed: 1.1 },
  { amplitude: 0.2,  wavelength: 11, steepness: 0.18, direction: [-0.3, 0.8], speed: 1.9 },
  { amplitude: 0.08, wavelength: 5,  steepness: 0.12, direction: [0.6, -0.5], speed: 2.6 },
];

// ── Vertex Shader ──────────────────────────────────────────────
const VERTEX_SHADER = /* glsl */ `
precision highp float;

uniform float u_time;
uniform vec4  u_wave[4];    // (amplitude, wavelength, steepness, speed)
uniform vec2  u_waveDir[4]; // normalised direction

varying vec3  v_worldPos;
varying vec3  v_normal;
varying float v_height;

vec3 gerstner(vec3 p) {
  vec3 r = p;
  for (int i = 0; i < 4; i++) {
    float A   = u_wave[i].x;
    float L   = u_wave[i].y;
    float S   = u_wave[i].z;
    float spd = u_wave[i].w;
    vec2  D   = u_waveDir[i];

    float k     = 6.28318530718 / L;
    float Q     = S / (k * A * 4.0);
    float phase = k * (D.x * p.x + D.y * p.z) - spd * u_time;

    r.x -= Q * A * D.x * sin(phase);
    r.y += A * cos(phase);
    r.z -= Q * A * D.y * sin(phase);
  }
  return r;
}

void main() {
  vec3 displaced = gerstner(position);

  // finite-difference normal
  float e  = 0.5;
  vec3  dR = gerstner(position + vec3(e, 0.0, 0.0));
  vec3  dF = gerstner(position + vec3(0.0, 0.0, e));
  vec3  tX = normalize(dR - displaced);
  vec3  tZ = normalize(dF - displaced);
  v_normal = normalize(cross(tZ, tX));

  v_worldPos = (modelMatrix * vec4(displaced, 1.0)).xyz;
  v_height   = displaced.y;

  gl_Position = projectionMatrix * viewMatrix * vec4(v_worldPos, 1.0);
}
`;

// ── Fragment Shader ────────────────────────────────────────────
const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform vec3 u_deepColor;
uniform vec3 u_shallowColor;
uniform vec3 u_sunDir;
uniform vec3 u_sunColor;
uniform vec3 u_cameraPos;

varying vec3  v_worldPos;
varying vec3  v_normal;
varying float v_height;

void main() {
  vec3 N = normalize(v_normal);
  vec3 V = normalize(u_cameraPos - v_worldPos);
  vec3 L = normalize(u_sunDir);

  // Fresnel
  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

  // Base colour – blend shallow / deep by fresnel
  vec3 water = mix(u_shallowColor, u_deepColor, 0.3 + fresnel * 0.7);

  // Specular sun highlight
  vec3  H    = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 256.0);
  vec3  specular = u_sunColor * spec;

  // Foam on crests
  float foam = smoothstep(0.35, 0.9, v_height) * 0.55;
  water = mix(water, vec3(1.0), foam);

  // Lighting
  float diff = max(dot(N, L), 0.0) * 0.35 + 0.65;
  vec3 colour = water * diff + specular;

  // Subsurface-scattering tint
  float sss = pow(max(dot(V, -L + N * 0.5), 0.0), 4.0) * 0.25;
  colour += u_shallowColor * sss;

  gl_FragColor = vec4(colour, 0.88 + fresnel * 0.12);
}
`;

// ── Water class ────────────────────────────────────────────────
export class Water {
  mesh: THREE.Mesh;
  private waves: WaveParams[];
  private material: THREE.ShaderMaterial;
  private normalizedDirs: [number, number][];

  constructor(size = 600, segments = 200, waves?: WaveParams[]) {
    this.waves = waves || DEFAULT_WAVES;

    this.normalizedDirs = this.waves.map((w) => {
      const len = Math.hypot(w.direction[0], w.direction[1]);
      return [w.direction[0] / len, w.direction[1] / len] as [number, number];
    });

    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        u_time: { value: 0 },
        u_wave: {
          value: this.waves.map(
            (w) => new THREE.Vector4(w.amplitude, w.wavelength, w.steepness, w.speed),
          ),
        },
        u_waveDir: {
          value: this.normalizedDirs.map((d) => new THREE.Vector2(d[0], d[1])),
        },
        u_deepColor:    { value: new THREE.Color(0x004e7c) },
        u_shallowColor: { value: new THREE.Color(0x00b4d8) },
        u_sunDir:       { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() },
        u_sunColor:     { value: new THREE.Color(0xfff8e1) },
        u_cameraPos:    { value: new THREE.Vector3() },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
  }

  /** Call every frame */
  update(time: number, cameraPos: THREE.Vector3): void {
    this.material.uniforms.u_time.value = time;
    this.material.uniforms.u_cameraPos.value.copy(cameraPos);
  }

  /** CPU-side wave height evaluation (must match the GPU shader) */
  getHeight(x: number, z: number, time: number): number {
    let y = 0;
    for (let i = 0; i < this.waves.length; i++) {
      const w = this.waves[i];
      const [dx, dz] = this.normalizedDirs[i];
      const k = (2 * Math.PI) / w.wavelength;
      const phase = k * (dx * x + dz * z) - w.speed * time;
      y += w.amplitude * Math.cos(phase);
    }
    return y;
  }

  /** Approximate surface normal via finite differences */
  getNormal(x: number, z: number, time: number): THREE.Vector3 {
    const e = 0.3;
    const hc = this.getHeight(x, z, time);
    const hx = this.getHeight(x + e, z, time);
    const hz = this.getHeight(x, z + e, time);
    return new THREE.Vector3((hc - hx) / e, 1, (hc - hz) / e).normalize();
  }
}
