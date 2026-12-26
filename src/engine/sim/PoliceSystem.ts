import * as THREE from 'three';
import { CAR_BY_ID } from '../../data/cars';
import { getNearestLocation } from '../../data/locations';
import { createDefaultCustomization } from '../../data/upgrades';
import { buildProceduralCar, type CarRig } from '../vehicles/CarMeshBuilder';
import { getTerrainHeight } from '../world/IndianTerrain';
import { ROAD_DECK_OFFSET, type RoadNetwork } from '../world/RoadNetwork';

export type PursuitState = 'patrol' | 'pursuit' | 'cooldown' | 'busted';

export interface PoliceUnit {
  id: number;
  rig: CarRig;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  disabledTimer: number;
  tier: number;
}

export interface SpikeStrip {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  life: number;
}

const HEAT_CARS: Record<number, string> = {
  1: 'skorpion-n',
  2: 'fortunr-legenda',
  3: 'octaviya-vrs',
  4: 'mustango-gt',
  5: 'nissann-gtr',
};

/**
 * Classic NFS 5-Heat Indian Police Escalation System:
 * Heat 1: Skorpion-N patrol SUVs + flashing red/blue beacons
 * Heat 2: Fortunr / Octaviya highway interceptors
 * Heat 3: Tactical SUVs + glowing deployable Spike Strips
 * Heat 4: Exotic Mustango / GT-R interceptors
 * Heat 5: Full Task Force + 3D Police Helicopter with volumetric spotlight!
 */
export class PoliceSystem {
  public readonly root = new THREE.Group();
  public state: PursuitState = 'patrol';
  public heatLevel = 0;
  public bountyCP = 0;
  public cooldownTimer = 0;
  public bustedTimer = 0;
  public spikeAlert = false;
  public units: PoliceUnit[] = [];
  public spikes: SpikeStrip[] = [];

  private chopperGroup: THREE.Group;
  private rotorMesh: THREE.Mesh;
  private spotLightCone: THREE.Mesh;
  private pursuitTime = 0;
  private spikeCooldown = 14;
  private beaconTimer = 0;
  private unitIdSeq = 1;

  constructor(private roads: RoadNetwork) {
    // Build Heat 5 3D Police Helicopter!
    this.chopperGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 });
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 7.2), bodyMat);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 6.2), bodyMat);
    tail.position.set(0, 0.3, -5.8);
    const cockpit = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.8 })
    );
    cockpit.position.set(0, 0.1, 3.0);
    this.rotorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(15, 0.14, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
    );
    this.rotorMesh.position.y = 1.6;
    // Volumetric searchlight cone pointing down
    this.spotLightCone = new THREE.Mesh(
      new THREE.ConeGeometry(16, 46, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.spotLightCone.position.set(0, -23, 0);
    this.chopperGroup.add(fuselage, tail, cockpit, this.rotorMesh, this.spotLightCone);
    this.chopperGroup.visible = false;
    this.root.add(this.chopperGroup);
  }

  public triggerPursuit(startHeat = 1, playerX = 0, playerZ = 0): void {
    this.state = 'pursuit';
    this.heatLevel = Math.max(this.heatLevel, Math.min(5, startHeat));
    this.bustedTimer = 0;
    this.cooldownTimer = 0;
    this.syncUnitCount(playerX, playerZ);
  }

  public resetAll(): void {
    this.state = 'patrol';
    this.heatLevel = 0;
    this.bountyCP = 0;
    this.pursuitTime = 0;
    this.cooldownTimer = 0;
    this.bustedTimer = 0;
    this.spikeAlert = false;
    this.chopperGroup.visible = false;
    for (const u of this.units) this.root.remove(u.rig.root);
    this.units = [];
    for (const sp of this.spikes) this.root.remove(sp.mesh);
    this.spikes = [];
  }

  public takedownNearest(x: number, z: number, radius = 32): number {
    let count = 0;
    for (const u of this.units) {
      if (u.disabledTimer > 0) continue;
      if (Math.hypot(u.x - x, u.z - z) < radius) {
        u.disabledTimer = 18;
        u.speed = 0;
        u.rig.root.rotation.z = 0.22;
        count++;
        this.bountyCP += 2500 * Math.max(1, this.heatLevel);
      }
    }
    return count;
  }

  private syncUnitCount(playerX: number, playerZ: number): void {
    const desired = Math.min(5, Math.max(2, this.heatLevel + 1));
    while (this.units.length < desired) {
      const carId = HEAT_CARS[Math.min(5, Math.max(1, this.heatLevel))] ?? 'skorpion-n';
      const spec = CAR_BY_ID[carId];
      const nearLoc = getNearestLocation(playerX, playerZ);
      const policeLabel = `${nearLoc.id === 'delhi' ? 'DELHI' : nearLoc.id === 'mumbai' ? 'MUMBAI' : nearLoc.id === 'goa' ? 'GOA' : nearLoc.id === 'punjab' ? 'PUNJAB' : nearLoc.id === 'ladakh' ? 'LADAKH' : 'INDIA'} POLICE`;
      const rig = buildProceduralCar(spec, createDefaultCustomization(spec), {
        isPolice: true,
        policeLabel,
      });
      const ang = Math.random() * Math.PI * 2;
      const hit = this.roads.nearestRoadPoint(
        playerX + Math.cos(ang) * 105,
        playerZ + Math.sin(ang) * 105,
        140
      );
      const ux = hit ? hit.sample.x : playerX + Math.cos(ang) * 90;
      const uy = hit ? hit.sample.y + ROAD_DECK_OFFSET : Math.max(1, getTerrainHeight(ux, playerZ + Math.sin(ang) * 90));
      const uz = hit ? hit.sample.z : playerZ + Math.sin(ang) * 90;
      rig.root.position.set(ux, uy, uz);
      this.root.add(rig.root);
      this.units.push({
        id: this.unitIdSeq++,
        rig,
        x: ux,
        y: uy,
        z: uz,
        heading: 0,
        speed: 18,
        disabledTimer: 0,
        tier: this.heatLevel,
      });
    }
  }

  private deploySpikeStrip(playerX: number, playerZ: number, playerHeading: number): void {
    const sx = playerX + Math.sin(playerHeading) * 110;
    const sz = playerZ + Math.cos(playerHeading) * 110;
    const hit = this.roads.nearestRoadPoint(sx, sz, 90);
    if (!hit) return;

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(hit.sample.width * 0.72, 0.22, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    mesh.position.set(hit.sample.x, hit.sample.y + 0.14, hit.sample.z);
    mesh.rotation.y = Math.atan2(hit.sample.tx, hit.sample.tz);
    this.root.add(mesh);
    this.spikes.push({
      mesh,
      x: hit.sample.x,
      y: hit.sample.y,
      z: hit.sample.z,
      life: 24,
    });
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerHeading: number,
    playerSpeedKmh: number
  ): { evadedCP: number; busted: boolean; hitSpike: boolean; copCollision: boolean } {
    let evadedCP = 0;
    let busted = false;
    let hitSpike = false;
    let copCollision = false;

    this.beaconTimer += dt * 10;
    const flashRed = Math.sin(this.beaconTimer) > 0;

    // Auto-start pursuit when blasting insanely fast past 205 km/h (occasional highway patrol)
    if (this.state === 'patrol' && playerSpeedKmh > 205) {
      this.pursuitTime += dt;
      if (this.pursuitTime > 6.5) {
        this.pursuitTime = 0;
        this.triggerPursuit(1, playerX, playerZ);
      }
    }

    if (this.state === 'patrol') return { evadedCP, busted, hitSpike, copCollision };

    this.pursuitTime += dt;
    this.bountyCP += dt * (120 * Math.max(1, this.heatLevel));

    // Escalate Heat 1 -> 5 smoothly over time
    const nextHeat = Math.min(5, 1 + Math.floor(this.pursuitTime / 28));
    if (nextHeat > this.heatLevel) {
      this.heatLevel = nextHeat;
      this.syncUnitCount(playerX, playerZ);
    }

    // Heat 3+ Spike Strip deployment
    if (this.heatLevel >= 3) {
      this.spikeCooldown -= dt;
      if (this.spikeCooldown <= 0 && this.spikes.length < 2) {
        this.deploySpikeStrip(playerX, playerZ, playerHeading);
        this.spikeCooldown = 16;
      }
    }

    this.spikeAlert = false;
    for (let i = this.spikes.length - 1; i >= 0; i--) {
      const sp = this.spikes[i];
      sp.life -= dt;
      const d = Math.hypot(playerX - sp.x, playerZ - sp.z);
      if (d < 65) this.spikeAlert = true;
      if (d < 6.2) {
        hitSpike = true;
        this.root.remove(sp.mesh);
        this.spikes.splice(i, 1);
      } else if (sp.life <= 0) {
        this.root.remove(sp.mesh);
        this.spikes.splice(i, 1);
      }
    }

    // Update active police units with solid separation so cops flank/chase cleanly (never overlap!)
    let closestDist = Infinity;
    const MIN_PLAYER_SEP = 6.2;
    const MIN_COP_SEP = 5.2;
    for (let ui = 0; ui < this.units.length; ui++) {
      const u = this.units[ui];
      if (u.rig.beaconRedMat && u.rig.beaconBlueMat) {
        u.rig.beaconRedMat.color.setHex(flashRed ? 0xff1e1e : 0x450a0a);
        u.rig.beaconBlueMat.color.setHex(flashRed ? 0x0c1b4d : 0x2563eb);
      }

      if (u.disabledTimer > 0) {
        u.disabledTimer -= dt;
        if (u.disabledTimer <= 0) u.rig.root.rotation.z = 0;
        continue;
      }

      // Target a menacing flanking/pursuit spot slightly behind player (offset per unit)
      const flankSide = ui % 2 === 0 ? -1 : 1;
      const flankOffset = ui < 2 ? 0 : 3.8 * flankSide;
      const backOffset = 7.5 + (ui % 3) * 3.2;
      const tx = playerX - Math.sin(playerHeading) * backOffset + Math.cos(playerHeading) * flankOffset;
      const tz = playerZ - Math.cos(playerHeading) * backOffset - Math.sin(playerHeading) * flankOffset;

      const tdx = tx - u.x;
      const tdz = tz - u.z;
      const tDist = Math.hypot(tdx, tdz);

      const pdx = playerX - u.x;
      const pdz = playerZ - u.z;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < closestDist) closestDist = pDist;

      // Pursuit speed scales cleanly with Heat & catches up smoothly without teleporting into player
      const targetMs = Math.min(78, 22 + this.heatLevel * 8 + (tDist > 45 ? 16 : 0));
      u.speed += (targetMs - u.speed) * Math.min(1, dt * 1.8);
      if (tDist > 1.2) {
        const step = Math.min(tDist, u.speed * dt);
        u.x += (tdx / tDist) * step;
        u.z += (tdz / tDist) * step;
        u.heading = Math.atan2(tdx, tdz);
      }

      // Hard separation from player (NEVER overlap or climb onto player roof!)
      const ndx = u.x - playerX;
      const ndz = u.z - playerZ;
      const nd = Math.hypot(ndx, ndz) || 0.01;
      if (nd < MIN_PLAYER_SEP) {
        u.x = playerX + (ndx / nd) * MIN_PLAYER_SEP;
        u.z = playerZ + (ndz / nd) * MIN_PLAYER_SEP;
        copCollision = true;
        if (playerSpeedKmh > 135) {
          u.disabledTimer = 14;
          u.rig.root.rotation.z = 0.18;
          this.bountyCP += 2000 * this.heatLevel;
        }
      }

      // Hard separation between sibling police cruisers
      for (let oj = 0; oj < ui; oj++) {
        const o = this.units[oj];
        const sdx = u.x - o.x;
        const sdz = u.z - o.z;
        const sd = Math.hypot(sdx, sdz) || 0.01;
        if (sd < MIN_COP_SEP) {
          const push = (MIN_COP_SEP - sd) * 0.5;
          u.x += (sdx / sd) * push;
          u.z += (sdz / sd) * push;
          o.x -= (sdx / sd) * push;
          o.z -= (sdz / sd) * push;
        }
      }

      const rh = this.roads.nearestRoadPoint(u.x, u.z, 40);
      const targetY = rh ? rh.sample.y + ROAD_DECK_OFFSET : Math.max(0.5, getTerrainHeight(u.x, u.z));
      u.y = Math.abs(u.y - targetY) > 3.5 ? targetY : u.y + (targetY - u.y) * Math.min(1, dt * 14);

      u.rig.root.position.set(u.x, u.y, u.z);
      u.rig.root.rotation.y = u.heading;
    }

    // Heat 5 Police Helicopter tracking overhead!
    if (this.heatLevel >= 5 && this.state !== 'cooldown') {
      this.chopperGroup.visible = true;
      this.chopperGroup.position.set(
        playerX + Math.sin(this.pursuitTime * 0.45) * 18,
        playerY + 46,
        playerZ + Math.cos(this.pursuitTime * 0.45) * 18
      );
      this.chopperGroup.rotation.y = Math.atan2(
        playerX - this.chopperGroup.position.x,
        playerZ - this.chopperGroup.position.z
      );
      this.rotorMesh.rotation.y += dt * 32;
    } else {
      this.chopperGroup.visible = false;
    }

    // Cooldown / Escape vs Busted State Machine
    if (closestDist > 125) {
      this.state = 'cooldown';
      this.bustedTimer = 0;
      this.cooldownTimer += dt;
      if (this.cooldownTimer >= 8.5) {
        evadedCP = Math.round(this.bountyCP * this.heatLevel);
        this.resetAll();
      }
    } else {
      this.state = 'pursuit';
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt * 1.5);
      if (closestDist < 14 && playerSpeedKmh < 18) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 4.5) {
          busted = true;
          this.resetAll();
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.8);
      }
    }

    return { evadedCP, busted, hitSpike, copCollision };
  }
}
