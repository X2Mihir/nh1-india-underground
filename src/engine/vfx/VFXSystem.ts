import * as THREE from 'three';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

/**
 * Lightweight pooled GPU Points VFX system for tire drift smoke & glowing collision sparks.
 */
export class VFXSystem {
  public readonly root = new THREE.Group();
  private smokePool: Particle[] = [];
  private sparkPool: Particle[] = [];
  private smokeGeo: THREE.BufferGeometry;
  private sparkGeo: THREE.BufferGeometry;
  private smokeIdx = 0;
  private sparkIdx = 0;

  constructor(maxSmoke = 120, maxSparks = 80) {
    for (let i = 0; i < maxSmoke; i++) {
      this.smokePool.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }
    for (let i = 0; i < maxSparks; i++) {
      this.sparkPool.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4 });
    }

    // Soft radial sprite texture so smoke puffs & sparks NEVER look like flat squares!
    const makeDotTex = (inner: string) => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, inner);
      g.addColorStop(0.5, inner.replace('1)', '0.45)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    };

    this.smokeGeo = new THREE.BufferGeometry();
    this.smokeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSmoke * 3), 3));
    const smokePts = new THREE.Points(
      this.smokeGeo,
      new THREE.PointsMaterial({
        map: makeDotTex('rgba(226,232,240,1)'),
        size: 2.2,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    smokePts.frustumCulled = false;

    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSparks * 3), 3));
    const sparkPts = new THREE.Points(
      this.sparkGeo,
      new THREE.PointsMaterial({
        map: makeDotTex('rgba(255,214,64,1)'),
        size: 0.72,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sparkPts.frustumCulled = false;

    this.root.add(smokePts, sparkPts);
  }

  public emitSmoke(x: number, y: number, z: number): void {
    const p = this.smokePool[this.smokeIdx];
    this.smokeIdx = (this.smokeIdx + 1) % this.smokePool.length;
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.6;
    p.y = y + 0.15;
    p.z = z + (Math.random() - 0.5) * 0.6;
    p.vx = (Math.random() - 0.5) * 1.4;
    p.vy = 0.9 + Math.random() * 1.1;
    p.vz = (Math.random() - 0.5) * 1.4;
    p.life = 0;
    p.maxLife = 0.85 + Math.random() * 0.5;
  }

  public emitSparks(x: number, y: number, z: number, count = 12): void {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkIdx];
      this.sparkIdx = (this.sparkIdx + 1) % this.sparkPool.length;
      p.active = true;
      p.x = x;
      p.y = y + 0.4;
      p.z = z;
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = 2.5 + Math.random() * 6.5;
      p.vz = (Math.random() - 0.5) * 14;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.26;
    }
  }

  public update(dt: number): void {
    const sAttr = this.smokeGeo.getAttribute('position') as THREE.BufferAttribute;
    const sArr = sAttr.array as Float32Array;
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (!p.active) {
        sArr[i * 3 + 1] = -999;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        sArr[i * 3 + 1] = -999;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      sArr[i * 3] = p.x;
      sArr[i * 3 + 1] = p.y;
      sArr[i * 3 + 2] = p.z;
    }
    sAttr.needsUpdate = true;

    const kAttr = this.sparkGeo.getAttribute('position') as THREE.BufferAttribute;
    const kArr = kAttr.array as Float32Array;
    for (let i = 0; i < this.sparkPool.length; i++) {
      const p = this.sparkPool[i];
      if (!p.active) {
        kArr[i * 3 + 1] = -999;
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        kArr[i * 3 + 1] = -999;
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      kArr[i * 3] = p.x;
      kArr[i * 3 + 1] = p.y;
      kArr[i * 3 + 2] = p.z;
    }
    kAttr.needsUpdate = true;
  }
}
