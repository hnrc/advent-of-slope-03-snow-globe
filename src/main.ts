import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildTown, dotTexture, G, R, rng } from './town';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const look = new THREE.Vector3(0, -0.15, 0);

const globe = new THREE.Group();
const stand = new THREE.Group();
scene.add(stand);
scene.add(globe);
const BASE_Y = G - 1.18;

// ---- Light: a low winter sun behind the town, cold sky fill, warm lamps.
const hemi = new THREE.HemisphereLight(0xaec4ff, 0x6f7aa8, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc48a, 3.2);
sun.position.set(-4, 2.4, -3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -3.4;
sun.shadow.camera.right = sun.shadow.camera.top = 3.4;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 14;
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.02;
globe.add(sun);
const fill = new THREE.DirectionalLight(0xbcd0ff, 1.5);
fill.position.set(2.5, 3, 7);
globe.add(fill);

// ---- Sky dome inside the glass, painted like the last picture: sun on the horizon, spruce forest below it.
function skyTexture(night: boolean): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  const horizon = H / 2;
  const g = x.createLinearGradient(0, 0, 0, horizon + 12);
  const stops = night
    ? ['#04061a', '#0a1236', '#17285a', '#2a4274', '#3d5a88']
    : ['#2c3f7a', '#6f84c4', '#d9a7b0', '#ffc67a', '#ffe2a0'];
  [0, 0.45, 0.78, 0.93, 1].forEach((o, i) => g.addColorStop(o, stops[i]!));
  x.fillStyle = g;
  x.fillRect(0, 0, W, horizon + 12);
  const sx = W * 0.8976;
  const sy = horizon - 24;
  const sx2 = night ? W * 0.18 : sx;
  const sy2 = night ? horizon - 330 : sy;
  for (const [rad, a] of night ? ([[260, 0.18], [90, 0.4]] as const) : ([[420, 0.28], [190, 0.45], [70, 0.9]] as const)) {
    const rg = x.createRadialGradient(sx2, sy2, 0, sx2, sy2, rad);
    rg.addColorStop(0, night ? `rgba(190,215,255,${a})` : `rgba(255,236,170,${a})`);
    rg.addColorStop(1, night ? 'rgba(150,180,255,0)' : 'rgba(255,200,120,0)');
    x.fillStyle = rg;
    x.fillRect(sx2 - rad, sy2 - rad, rad * 2, rad * 2);
  }
  x.fillStyle = night ? '#eef3ff' : '#fff6d6';
  x.beginPath();
  x.arc(sx2, sy2, night ? 26 : 15, 0, 7);
  x.fill();
  if (night) {
    x.fillStyle = '#17285a';
    x.beginPath();
    x.arc(sx2 + 14, sy2 - 6, 24, 0, 7);
    x.fill();
    const rs2 = rng(31);
    for (let i = 0; i < 520; i++) {
      x.fillStyle = `rgba(255,255,255,${0.25 + rs2() * 0.75})`;
      const sz = rs2() < 0.1 ? 2.6 : 1.4;
      x.fillRect(rs2() * W, rs2() * (horizon - 30), sz, sz);
    }
  }
  // Streaks of cloud.
  const r = rng(4);
  for (let i = 0; i < 26; i++) {
    const cx = r() * W;
    const cy = 120 + r() * 300;
    const w = 160 + r() * 380;
    const cg = x.createRadialGradient(cx, cy, 0, cx, cy, w);
    cg.addColorStop(0, i % 3 ? 'rgba(255,200,180,0.17)' : 'rgba(120,140,200,0.18)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    x.save();
    x.translate(cx, cy);
    x.scale(1, 0.1);
    x.translate(-cx, -cy);
    x.fillStyle = cg;
    x.fillRect(cx - w, cy - w, w * 2, w * 2);
    x.restore();
  }
  // The Höga Kusten: blue hills on the horizon.
  const hr = rng(8);
  for (let layer = 0; layer < 2; layer++) {
    x.fillStyle = night ? (layer ? '#1a2a4c' : '#222f55') : layer ? '#7c8fb3' : '#9aa9c8';
    x.beginPath();
    x.moveTo(0, horizon + 10);
    const ph1 = hr() * 6;
    const ph2 = hr() * 6;
    for (let px = 0; px <= W; px += 8) {
      const hh = (layer ? 34 : 56) + 24 * Math.sin(px * 0.004 + ph1) + 14 * Math.sin(px * 0.011 + ph2) + (layer ? 0 : 18 * Math.sin(px * 0.0021));
      x.lineTo(px, horizon - hh);
    }
    x.lineTo(W, horizon + 10);
    x.fill();
  }
  // Far forest.
  const fg = x.createLinearGradient(0, horizon - 30, 0, H * 0.68);
  fg.addColorStop(0, night ? '#1b2a4a' : '#4a5f86');
  fg.addColorStop(0.35, night ? '#46608d' : '#c4d4ec');
  fg.addColorStop(1, night ? '#5a74a0' : '#eaf1ff');
  x.fillStyle = fg;
  x.fillRect(0, horizon - 4, W, H);
  for (let layer = 0; layer < 2; layer++) {
    x.fillStyle = night ? (layer ? '#0c1b26' : '#14263a') : layer ? '#1f3a40' : '#3b536b';
    const base = horizon + 8 + layer * 14;
    for (let px = -20; px < W + 20; px += 7 + r() * 5) {
      const h = (layer ? 20 : 26) + r() * 28;
      const w = 7 + r() * 6;
      x.beginPath();
      x.moveTo(px - w, base);
      x.lineTo(px, base - h);
      x.lineTo(px + w, base);
      x.fill();
    }
    x.fillRect(0, base - 2, W, 30);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const CUT = Math.acos(G / R);
const domeGeo = new THREE.SphereGeometry(R - 0.04, 64, 48, 0, Math.PI * 2, 0, CUT);
const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ map: skyTexture(false), side: THREE.BackSide, toneMapped: false }));
const nightMat = new THREE.MeshBasicMaterial({ map: skyTexture(true), side: THREE.BackSide, toneMapped: false, transparent: true, opacity: 0, depthWrite: false });
const nightDome = new THREE.Mesh(domeGeo, nightMat);
nightDome.renderOrder = 1;
const auroraMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.BackSide,
  uniforms: { t: { value: 0 }, k: { value: 0 } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    varying vec3 p; uniform float t; uniform float k;
    void main(){
      float a = atan(p.z, p.x);
      float h = p.y / ${(R - 0.04).toFixed(2)};
      float band = sin(a * 3.0 + t * 0.35 + sin(a * 7.0 + t * 0.6) * 0.6) * 0.5 + 0.5;
      float curtain = smoothstep(0.12, 0.34, h) * (1.0 - smoothstep(0.34, 0.95, h));
      float rays = 0.55 + 0.45 * sin(a * 46.0 + t * 1.3 + sin(a * 13.0 - t) * 2.0);
      float v = band * curtain * rays * k;
      vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.65, 0.3, 0.95), smoothstep(0.2, 0.7, h + 0.15 * sin(a * 5.0 + t * 0.4)));
      gl_FragColor = vec4(c * v * 0.85, v);
    }`,
});
const aurora = new THREE.Mesh(domeGeo, auroraMat);
aurora.renderOrder = 2;
globe.add(dome, nightDome, aurora);

// ---- The town.
const town = buildTown();
const turntable = new THREE.Group();
turntable.rotation.y = Number(new URLSearchParams(location.search).get('rot') ?? 0);
turntable.add(town.group);
globe.add(turntable);

// ---- The glass, the wooden base and the plaque.
const pmrem = new THREE.PMREMGenerator(renderer);
const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const nightBtn = document.querySelector<HTMLButtonElement>('#night');
const startNight = new URLSearchParams(location.search).has('night');
let night = startNight ? 1 : 0;
let nightTarget = night;
if (nightBtn && startNight) nightBtn.textContent = 'Day';
nightBtn?.addEventListener('click', () => {
  nightTarget = nightTarget ? 0 : 1;
  nightBtn.textContent = nightTarget ? 'Day' : 'Night';
});
const glass = new THREE.Mesh(
  new THREE.SphereGeometry(R, 96, 64, 0, Math.PI * 2, 0, CUT),
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.09,
    roughness: 0.02,
    metalness: 0,
    envMap: env,
    envMapIntensity: 1.6,
    clearcoat: 1,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);
glass.renderOrder = 10;
globe.add(glass);
const rimRing = new THREE.Mesh(
  new THREE.TorusGeometry(Math.sqrt(R * R - G * G), 0.035, 12, 96).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xd9b46a, metalness: 0.9, roughness: 0.3, envMap: env }),
);
rimRing.position.y = G;
stand.add(rimRing);

const woodTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#4a2a1a';
  x.fillRect(0, 0, 512, 256);
  const r = rng(12);
  for (let i = 0; i < 160; i++) {
    x.fillStyle = r() > 0.5 ? 'rgba(20,8,0,0.22)' : 'rgba(210,140,80,0.12)';
    x.fillRect(0, r() * 256, 512, 1 + r() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const profile = [
  [0, BASE_Y],
  [3.38, BASE_Y],
  [3.42, BASE_Y + 0.08],
  [3.36, BASE_Y + 0.3],
  [3.34, BASE_Y + 0.7],
  [3.1, BASE_Y + 0.92],
  [2.95, BASE_Y + 1.0],
  [2.74, G + 0.0],
  [2.0, G + 0.0],
].map(([a, b]) => new THREE.Vector2(a, b));
const base = new THREE.Mesh(
  new THREE.LatheGeometry(profile, 96),
  new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45, metalness: 0.05, envMap: env, envMapIntensity: 0.5 }),
);
base.castShadow = false;
stand.add(base);

function plaqueTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#f2d58c');
  g.addColorStop(0.5, '#c9a04f');
  g.addColorStop(1, '#9b7630');
  x.fillStyle = g;
  x.fillRect(0, 0, 768, 160);
  x.strokeStyle = 'rgba(70,40,5,0.7)';
  x.lineWidth = 5;
  x.strokeRect(10, 10, 748, 140);
  x.fillStyle = '#3b2408';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '700 72px Georgia, serif';
  x.fillText('ÖRNSKÖLDSVIK', 384, 70);
  x.font = '400 italic 30px Georgia, serif';
  x.fillText('Norrland · 63°17′N', 384, 125);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const plaque = new THREE.Mesh(
  new THREE.BoxGeometry(1.9, 0.4, 0.05),
  [0x8a6a2c, 0x8a6a2c, 0x8a6a2c, 0x8a6a2c, new THREE.MeshStandardMaterial({ map: plaqueTexture(), metalness: 0.6, roughness: 0.35, envMap: env }), 0x8a6a2c].map((m) =>
    m instanceof THREE.Material ? m : new THREE.MeshStandardMaterial({ color: m, metalness: 0.7, roughness: 0.4 }),
  ),
);
plaque.position.set(0, BASE_Y + 0.4, 3.34 - 0.0);
plaque.rotation.x = -0.06;
stand.add(plaque);

const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: dotTexture(), color: 0x050818, transparent: true, opacity: 0.55, depthWrite: false }),
);
shadow.scale.set(11, 1, 7);
shadow.position.set(0, BASE_Y - 0.01, 0.2);
scene.add(shadow);

// ---- Snow: flakes live in the globe, with a little physics.
const N = 2400;
const pos = new Float32Array(N * 3);
const vel = new Float32Array(N * 3);
const seed = new Float32Array(N);
const resting = new Uint8Array(N);
const rf = rng(77);
const FLOOR = G + 0.035;
for (let i = 0; i < N; i++) {
  let x: number, y: number, z: number;
  do {
    x = (rf() * 2 - 1) * R;
    y = FLOOR + rf() * (R - FLOOR);
    z = (rf() * 2 - 1) * R;
  } while (x * x + y * y + z * z > (R - 0.15) ** 2);
  pos.set([x, y, z], i * 3);
  seed[i] = rf() * 100;
}
const flakeGeo = new THREE.BufferGeometry();
flakeGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
flakeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R);
const flakeMap = dotTexture();
const flakes = new THREE.Points(
  flakeGeo,
  new THREE.PointsMaterial({ map: flakeMap, color: 0xffffff, size: 0.075, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true }),
);
flakes.renderOrder = 5;
globe.add(flakes);

let energy = 1.3; // how shaken the water is
const wobble = { x: 0, y: 0, vx: 0, vy: 0 };
let spin = 0.25;
let interacted = false;

function shake(amount: number): void {
  energy = Math.min(1.6, energy + amount);
  wobble.vx += (Math.random() - 0.5) * amount * 2.2;
  wobble.vy += (Math.random() - 0.5) * amount * 2.2;
}

function stepFlakes(t: number, dt: number): void {
  const e = energy;
  const lim = (R - 0.1) ** 2;
  const damp = Math.exp(-(0.9 + e * 0.6) * dt);
  for (let i = 0; i < N; i++) {
    const k = i * 3;
    let x = pos[k]!;
    let y = pos[k + 1]!;
    let z = pos[k + 2]!;
    let vx = vel[k]!;
    let vy = vel[k + 1]!;
    let vz = vel[k + 2]!;
    const s = seed[i]!;
    if (resting[i]) {
      if (e > 0.12 && Math.random() < e * dt * 3) resting[i] = 0;
      else continue;
    }
    // Slow sinking plus a lazy drift, and a whirlpool while the globe is shaken.
    const sink = -0.22 - (s % 1) * 0.12;
    vy += (sink - vy) * Math.min(1, 2.2 * dt);
    vx += Math.sin(t * 0.9 + s * 3 + y * 2) * 0.1 * dt;
    vz += Math.cos(t * 0.8 + s * 5 + x * 2) * 0.1 * dt;
    if (e > 0.02) {
      const f = e * 7 * dt;
      vx += (-z * 0.9 + Math.sin(t * 3.1 + s * 7 + y * 4) * 1.6) * f;
      vz += (x * 0.9 + Math.cos(t * 2.7 + s * 5 + x * 4) * 1.6) * f;
      vy += (Math.sin(t * 2.3 + s * 11 + z * 3) * 1.8 + (y < G + 0.6 ? 2.5 : 0) * Math.sin(s * 9) ** 2) * f;
    }
    vx *= damp;
    vz *= damp;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;
    if (y < FLOOR) {
      y = FLOOR;
      vx = vy = vz = 0;
      resting[i] = e > 0.25 ? 0 : 1;
      if (e > 0.25) vy = 0.3;
    }
    const d2 = x * x + y * y + z * z;
    if (d2 > lim) {
      const d = Math.sqrt(d2);
      const sc = (R - 0.1) / d;
      x *= sc;
      y *= sc;
      z *= sc;
      vx *= -0.3;
      vy *= -0.3;
      vz *= -0.3;
    }
    pos[k] = x;
    pos[k + 1] = y;
    pos[k + 2] = z;
    vel[k] = vx;
    vel[k + 1] = vy;
    vel[k + 2] = vz;
  }
  flakeGeo.attributes.position!.needsUpdate = true;
}

// ---- Input: drag to turn the town and shake the globe; the button, the space bar and the phone's motion work too.
let dragging = false;
let lastX = 0;
let lastY = 0;
let lastT = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  interacted = true;
  lastX = e.clientX;
  lastY = e.clientY;
  lastT = performance.now();
  renderer.domElement.setPointerCapture(e.pointerId);
  renderer.domElement.style.cursor = 'grabbing';
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  const now = performance.now();
  const dtm = Math.max(8, now - lastT);
  lastX = e.clientX;
  lastY = e.clientY;
  lastT = now;
  spin = (dx * 0.006) / (dtm / 1000) / 60;
  turntable.rotation.y += dx * 0.006;
  const speed = Math.hypot(dx, dy) / dtm; // px per ms
  if (speed > 0.6) {
    shake(Math.min(0.12, speed * 0.04));
    if (speed > 1.6) town.jump();
  }
  wobble.vx += dx * 0.0012;
  wobble.vy += dy * 0.0012;
});
const endDrag = (): void => {
  dragging = false;
  renderer.domElement.style.cursor = 'grab';
};
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.style.cursor = 'grab';

const button = document.querySelector<HTMLButtonElement>('#shake');
let motionOn = false;
async function enableMotion(): Promise<void> {
  if (motionOn) return;
  const DME = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
  try {
    if (typeof DME.requestPermission === 'function' && (await DME.requestPermission()) !== 'granted') return;
  } catch {
    return;
  }
  motionOn = true;
  let last = 0;
  addEventListener('devicemotion', (ev) => {
    const a = ev.accelerationIncludingGravity;
    if (!a) return;
    const m = Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0);
    const dm = Math.abs(m - last);
    last = m;
    if (dm > 9) shake(Math.min(0.25, dm * 0.01));
  });
}
button?.addEventListener('click', () => {
  interacted = true;
  shake(1.1);
  town.jump();
  void enableMotion();
});
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    shake(1.1);
    town.jump();
  }
});

// ---- Layout.
function resize(): void {
  const w = app!.clientWidth;
  const h = app!.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
  const needH = 7.6; // globe and base
  const needW = 7.4;
  const dH = needH / 2 / Math.tan(vf);
  const dW = needW / 2 / (Math.tan(vf) * camera.aspect);
  const d = Math.max(dH, dW);
  camera.position.set(0, look.y + 0.35 * d, d);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- Loop.
const clock = new THREE.Clock();
let time = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  time += dt;
  energy *= Math.exp(-0.42 * dt);
  if (energy < 0.004) energy = 0;
  if (!dragging) {
    turntable.rotation.y += spin * dt * 60 * 0.016;
    spin += ((interacted ? 0 : 0.05) - spin) * Math.min(1, 1.3 * dt);
  }
  // The globe sways on its base like a springy toy.
  wobble.vx += (-wobble.x * 60 - wobble.vx * 5) * dt;
  wobble.vy += (-wobble.y * 60 - wobble.vy * 5) * dt;
  wobble.x += wobble.vx * dt;
  wobble.y += wobble.vy * dt;
  globe.position.set(0, 0, 0);
  globe.rotation.z = THREE.MathUtils.clamp(-wobble.x, -0.05, 0.05);
  globe.rotation.x = THREE.MathUtils.clamp(wobble.y, -0.05, 0.05);
  night += (nightTarget - night) * Math.min(1, 1.6 * dt);
  nightMat.opacity = night;
  auroraMat.uniforms.t!.value = time;
  auroraMat.uniforms.k!.value = night;
  sun.intensity = 3.2 - 2.5 * night;
  sun.color.setHex(night > 0.5 ? 0x8fa8ff : 0xffc48a);
  hemi.intensity = 1.25 - 0.7 * night;
  fill.intensity = 1.5 - 0.9 * night;
  town.setNight(night);
  town.update(time, dt);
  stepFlakes(time, dt);
  renderer.render(scene, camera);
});
