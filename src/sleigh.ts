// Santa's sleigh: it crosses the sky behind the town now and then, with four reindeer, a sparkle trail and a lantern.
import * as THREE from 'three';
import { dotTexture } from './town';

const std = (color: number, emissive = 0, ei = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.65, emissive, emissiveIntensity: ei });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, rz = 0): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.rotation.z = rz;
  return o;
};
const ball = (r: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m);
  o.position.set(x, y, z);
  return o;
};

export interface Sleigh {
  group: THREE.Group;
  trail: THREE.Points;
  active: boolean;
  summon(): void;
  update(dt: number, t: number): void;
}

export function makeSleigh(): Sleigh {
  const root = new THREE.Group();
  const fly = new THREE.Group();
  root.add(fly);
  const red = std(0xc4202a);
  const gold = std(0xe0b34a, 0x6a4a08, 0.5);
  const white = std(0xf6f2ea);
  const brown = std(0x7b4a2a);
  const skin = std(0xf0c9a5);
  const glowMat = new THREE.SpriteMaterial({ map: dotTexture(0.1), color: 0xffd28a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });

  // The sleigh.
  const sl = new THREE.Group();
  sl.add(box(0.34, 0.08, 0.17, red, 0, 0.11, 0), box(0.04, 0.15, 0.17, red, 0.17, 0.16, 0, -0.3), box(0.04, 0.22, 0.17, red, -0.18, 0.2, 0), box(0.37, 0.016, 0.19, gold, 0, 0.158, 0));
  for (const z of [-0.08, 0.08]) {
    sl.add(box(0.46, 0.014, 0.014, gold, 0, 0.03, z), box(0.12, 0.014, 0.014, gold, 0.27, 0.06, z, 0.55), box(0.014, 0.08, 0.014, gold, 0.1, 0.07, z), box(0.014, 0.08, 0.014, gold, -0.1, 0.07, z));
  }
  const santa = new THREE.Group();
  santa.add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 10), red), ball(0.036, skin, 0, 0.1, 0.004), ball(0.032, white, 0.012, 0.082, 0));
  santa.children[0]!.position.y = 0.04;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 10), red);
  hat.position.set(-0.012, 0.165, 0);
  hat.rotation.z = 0.5;
  const pom = ball(0.014, white, -0.05, 0.185, 0);
  santa.add(hat, pom);
  santa.position.set(-0.03, 0.15, 0);
  sl.add(santa);
  const sack = ball(0.085, brown, -0.2, 0.2, 0);
  sack.scale.set(1, 1.15, 1);
  sl.add(sack, box(0.05, 0.05, 0.05, std(0x2f9a58), -0.2, 0.31, 0.01, 0.4));
  const lantern = new THREE.Sprite(glowMat);
  lantern.scale.setScalar(0.18);
  lantern.position.set(0.19, 0.24, 0.1);
  sl.add(lantern);
  fly.add(sl);

  // The reindeer, the front one with a red nose.
  const legsAll: Array<{ pivot: THREE.Group; ph: number }> = [];
  const team: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Group();
    r.add(box(0.2, 0.085, 0.07, brown, 0, 0.12, 0), box(0.075, 0.11, 0.05, brown, 0.12, 0.17, 0, -0.7), box(0.075, 0.05, 0.045, brown, 0.175, 0.22, 0), box(0.025, 0.03, 0.03, white, -0.105, 0.13, 0, 0.6));
    const lead = i === 3;
    r.add(ball(0.017, lead ? std(0xff2a1a, 0xff1a0a, 1.6) : std(0x2a1a14), 0.218, 0.215, 0));
    if (lead) {
      const g = new THREE.Sprite(glowMat.clone());
      (g.material as THREE.SpriteMaterial).color.setHex(0xff3a2a);
      g.scale.setScalar(0.14);
      g.position.set(0.225, 0.215, 0);
      r.add(g);
    }
    for (const z of [-0.018, 0.018]) {
      r.add(box(0.008, 0.07, 0.008, gold, 0.17, 0.3, z, 0.4 * (z > 0 ? 1 : -1)));
    }
    for (const [x, z] of [
      [0.07, -0.025],
      [0.07, 0.025],
      [-0.07, -0.025],
      [-0.07, 0.025],
    ] as const) {
      const pv = new THREE.Group();
      pv.position.set(x, 0.09, z);
      pv.add(box(0.016, 0.1, 0.016, brown, 0, -0.05, 0));
      r.add(pv);
      legsAll.push({ pivot: pv, ph: i * 1.3 + (x > 0 ? 0 : Math.PI) });
    }
    r.position.set(0.58 + i * 0.36, 0, 0);
    fly.add(r);
    team.push(r);
  }
  for (const z of [-0.02, 0.02]) fly.add(box(1.45, 0.006, 0.006, gold, 0.97, 0.135, z));
  fly.scale.setScalar(0.9);
  fly.position.x = -0.7;
  root.visible = false;

  // Sparkle trail: gold specks that fall and fade out (additive blending, so fading to black is fading away).
  const TN = 70;
  const tp = new Float32Array(TN * 3);
  const tc = new Float32Array(TN * 3);
  const tv = new Float32Array(TN);
  const ta = new Float32Array(TN).fill(1);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ map: dotTexture(), size: 0.07, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.renderOrder = 6;

  const s: Sleigh = {
    group: root,
    trail,
    active: false,
    summon() {
      if (!this.active) wait = Math.min(wait, 0.3);
    },
    update(dt, t) {
      if (!this.active) {
        wait -= dt;
        if (wait <= 0) {
          this.active = true;
          u = 0;
          dir = -dir;
          root.visible = true;
        }
      } else {
        u += dt / 13;
        if (u >= 1) {
          this.active = false;
          root.visible = false;
          wait = 26 + Math.random() * 16;
        }
      }
      if (this.active) {
        const x = dir * (-3.0 + 6.0 * u);
        const y = 0.9 + 0.55 * Math.sin(Math.PI * u) + 0.08 * Math.sin(u * 12);
        const dydu = 0.5 * Math.PI * Math.cos(Math.PI * u) + 0.96 * Math.cos(u * 12);
        root.position.set(x, y, -0.6);
        root.rotation.set(0, dir > 0 ? 0 : Math.PI, Math.atan(dydu / 6));
        const f = Math.min(1, u / 0.07, (1 - u) / 0.07);
        root.scale.setScalar(Math.max(0.01, f));
        team.forEach((r, i) => {
          r.position.y = Math.sin(t * 7 + i * 1.1) * 0.012;
        });
        for (const l of legsAll) l.pivot.rotation.z = Math.sin(t * 8 + l.ph) * 0.55 + 0.35;
        // New sparkles at the tail.
        for (let n = 0; n < 2; n++) {
          const i = head;
          head = (head + 1) % TN;
          tp[i * 3] = x - dir * 0.9 + (Math.random() - 0.5) * 0.2;
          tp[i * 3 + 1] = y + 0.1 + (Math.random() - 0.5) * 0.15;
          tp[i * 3 + 2] = -0.6 + (Math.random() - 0.5) * 0.12;
          tv[i] = 0.05 + Math.random() * 0.12;
          ta[i] = 0;
        }
      }
      for (let i = 0; i < TN; i++) {
        ta[i] = Math.min(1, ta[i]! + dt * 0.9);
        tp[i * 3 + 1] = tp[i * 3 + 1]! - tv[i]! * dt;
        const k = Math.max(0, 1 - ta[i]!);
        tc[i * 3] = 1.0 * k;
        tc[i * 3 + 1] = 0.82 * k;
        tc[i * 3 + 2] = 0.42 * k;
      }
      tg.attributes.position!.needsUpdate = true;
      tg.attributes.color!.needsUpdate = true;
    },
  };
  let wait = new URLSearchParams(location.search).has('sleigh') ? 0.3 : 7;
  let u = 0;
  let dir = -1;
  let head = 0;
  return s;
}
