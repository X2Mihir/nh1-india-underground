import { loadVehicleRig } from '../vehicles/VehicleModelLoader';
import * as THREE from 'three';
import { CAR_BY_ID } from '../../data/cars';
import { createDefaultCustomization } from '../../data/upgrades';
import { buildProceduralCar, type CarRig } from '../vehicles/CarMeshBuilder';
import { getTerrainHeight } from '../world/IndianTerrain';
import { ROAD_DECK_OFFSET, type RoadNetwork, type RoadSample } from '../world/RoadNetwork';

interface TrafficCar {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  ribbonIdx: number;
  sampleIdx: number;
  dir: 1 | -1;
  nearMissed: boolean;
}

export interface AIRacer {
  name: string;
  carId: string;
  rig: CarRig;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  routeIdx: number;
  progress: number;
  finished: boolean;
  laneOffset: number;
}

const TRAFFIC_COLORS = [0xf8fafc, 0xfacc15, 0x38bdf8, 0xf97316, 0x475569, 0xef4444];

export class TrafficAndRacers {
  public readonly root = new THREE.Group();
  private traffic: TrafficCar[] = [];
  public racers: AIRacer[] = [];
  private routePts: THREE.Vector3[] = [];
  private maxTraffic = 12;

  constructor(private roads: RoadNetwork) {}

  public setTrafficDensity(count: number): void {
    this.maxTraffic = count;
    while (this.traffic.length > count) {
      const removed = this.traffic.pop()!;
      this.root.remove(removed.mesh);
    }
    while (this.traffic.length < count) {
      this.spawnTrafficCar();
    }
  }

  private spawnTrafficCar(): void {
    const ribbonIdx = Math.floor(Math.random() * this.roads.ribbons.length);
    const ribbon = this.roads.ribbons[ribbonIdx];
    const sampleIdx = Math.floor(Math.random() * ribbon.samples.length);
    const s = ribbon.samples[sampleIdx];
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const isTruck = Math.random() < 0.22;

    const g = new THREE.Group();
    const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });

    if (isTruck) {
      // Classic Indian colorful highway truck silhouette
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 2.2), bodyMat);
      cab.position.set(0, 1.5, 2.6);
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.7, 5.2),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 })
      );
      cargo.position.set(0, 1.85, -1.2);
      g.add(cab, cargo);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 3.85), bodyMat);
      body.position.y = 0.68;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.58, 1.9), glassMat);
      cabin.position.set(0, 1.24, -0.2);
      g.add(body, cabin);
    }
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.08), tailMat);
    tail.position.set(0, 0.72, isTruck ? -3.82 : -1.94);
    g.add(tail);

    const tc: TrafficCar = {
      mesh: g,
      x: s.x,
      y: s.y + ROAD_DECK_OFFSET,
      z: s.z,
      heading: Math.atan2(s.tx * dir, s.tz * dir),
      speed: isTruck ? 12 + Math.random() * 5 : 17 + Math.random() * 9,
      ribbonIdx,
      sampleIdx,
      dir,
      nearMissed: false,
    };
    g.position.set(tc.x, tc.y, tc.z);
    g.rotation.y = tc.heading;
    this.root.add(g);
    this.traffic.push(tc);
  }

  public startRace(route: THREE.Vector3[], aiCarIds: string[], bossName?: string): void {
    this.clearRacers();
    this.routePts = route;
    const start = route[0];
    const next = route[1] ?? start;
    const fwdX = next.x - start.x;
    const fwdZ = next.z - start.z;
    const startHeading = Math.atan2(fwdX, fwdZ);
    const rightX = Math.cos(startHeading);
    const rightZ = -Math.sin(startHeading);

    aiCarIds.forEach((cid, i) => {
      const spec = CAR_BY_ID[cid] ?? CAR_BY_ID['bavaria-m340i'];
      const cust = createDefaultCustomization(spec);
      const rig = buildProceduralCar(spec, cust);
      const offset = (i % 2 === 0 ? -1 : 1) * (3.6 + Math.floor(i / 2) * 1.4);
      const sx = start.x + rightX * offset;
      const sz = start.z + rightZ * offset;
      rig.root.position.set(sx, start.y, sz);
      rig.root.rotation.y = startHeading;
      this.root.add(rig.root);

      const rival: AIRacer = {
        name: bossName ?? `Rival ${i + 1}`,
        carId: spec.id,
        rig,
        x: sx,
        y: start.y,
        z: sz,
        heading: startHeading,
        speed: 0,
        routeIdx: 1,
        progress: 0,
        finished: false,
        laneOffset: offset,
      };
      this.racers.push(rival);
      // Use a lightweight stand-in while the rival's model arrives.
      void loadVehicleRig(spec, cust).then((vehicle) => {
        if (!this.racers.includes(rival)) {
          vehicle.dispose?.();
          return;
        }
        vehicle.root.position.copy(rig.root.position);
        vehicle.root.rotation.copy(rig.root.rotation);
        this.root.remove(rig.root);
        rival.rig = vehicle;
        this.root.add(vehicle.root);
      });
    });
  }

  public clearRacers(): void {
    for (const r of this.racers) {
      this.root.remove(r.rig.root);
      r.rig.dispose?.();
    }
    this.racers = [];
    this.routePts = [];
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerSpeedKmh: number
  ): { nearMiss: boolean; hitTraffic: boolean } {
    let nearMiss = false;
    let hitTraffic = false;

    for (const tc of this.traffic) {
      const ribbon = this.roads.ribbons[tc.ribbonIdx];
      const nextIdx = (tc.sampleIdx + tc.dir + ribbon.samples.length) % ribbon.samples.length;
      const target: RoadSample = ribbon.samples[nextIdx];
      const rx = -target.tz * tc.dir;
      const rz = target.tx * tc.dir;
      const laneX = target.x + rx * 3.8;
      const laneZ = target.z + rz * 3.8;

      const dx = laneX - tc.x;
      const dz = laneZ - tc.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 6) {
        tc.sampleIdx = nextIdx;
      } else {
        const move = Math.min(dist, tc.speed * dt);
        tc.x += (dx / dist) * move;
        tc.z += (dz / dist) * move;
        const tY = target.y + ROAD_DECK_OFFSET;
        tc.y = Math.abs(tc.y - tY) > 3 ? tY : tc.y + (tY - tc.y) * Math.min(1, dt * 12);
        tc.heading = Math.atan2(dx, dz);
      }

      // Recycle far traffic cleanly onto a nearby road sample (matching ribbonIdx & exact elevation!)
      const pDist = Math.hypot(playerX - tc.x, playerZ - tc.z);
      if (pDist > 520) {
        const nearHit = this.roads.nearestRoadPoint(
          playerX + (Math.random() - 0.5) * 380,
          playerZ + (Math.random() - 0.5) * 380,
          180
        );
        if (nearHit) {
          const rIdx = this.roads.ribbons.findIndex((rb) => rb.id === nearHit.sample.roadId);
          if (rIdx >= 0) {
            const rb = this.roads.ribbons[rIdx];
            const sIdx = rb.samples.indexOf(nearHit.sample);
            tc.ribbonIdx = rIdx;
            tc.sampleIdx = sIdx >= 0 ? sIdx : 0;
          }
          tc.x = nearHit.sample.x;
          tc.y = nearHit.sample.y + ROAD_DECK_OFFSET;
          tc.z = nearHit.sample.z;
          tc.nearMissed = false;
        }
      }

      // Near-miss & solid collision separation
      if (pDist < 3.4 && playerSpeedKmh > 25) {
        hitTraffic = true;
      } else if (pDist < 6.4 && playerSpeedKmh > 100 && !tc.nearMissed) {
        tc.nearMissed = true;
        nearMiss = true;
      } else if (pDist > 16) {
        tc.nearMissed = false;
      }

      tc.mesh.position.set(tc.x, tc.y, tc.z);
      tc.mesh.rotation.y = tc.heading;
    }

    // Update AI Racers
    for (const r of this.racers) {
      if (r.finished || this.routePts.length < 2) continue;
      const target = this.routePts[Math.min(this.routePts.length - 1, r.routeIdx)];
      const dx = target.x - r.x;
      const dz = target.z - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 28) {
        r.routeIdx++;
        if (r.routeIdx >= this.routePts.length) {
          r.finished = true;
          continue;
        }
      }

      const spec = CAR_BY_ID[r.carId];
      const baseMs = ((spec?.topSpeedKmh ?? 240) / 3.6) * 0.80;
      const pDistToTarget = Math.hypot(target.x - playerX, target.z - playerZ);
      const rubber = dist > pDistToTarget + 80 ? 1.18 : dist < pDistToTarget - 90 ? 0.78 : 1.0;
      r.speed += (baseMs * rubber - r.speed) * Math.min(1, dt * 1.4);

      const move = Math.min(dist, r.speed * dt);
      if (dist > 0.1) {
        r.x += (dx / dist) * move;
        r.z += (dz / dist) * move;
        r.heading = Math.atan2(dx, dz);
      }
      const rTargetY = target.y;
      r.y += (rTargetY - r.y) * Math.min(1, dt * 10);
      r.progress = r.routeIdx + (1 - Math.min(1, dist / 200));

      r.rig.root.position.set(r.x, r.y, r.z);
      r.rig.root.rotation.y = r.heading;
      for (let w = 0; w < 4; w++) {
        r.rig.wheelMeshes[w].rotation.x += (r.speed / 0.34) * dt;
      }
    }

    return { nearMiss, hitTraffic };
  }
}
