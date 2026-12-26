import * as THREE from 'three';
import { LOCATION_BY_ID, ROAD_LOOPS, WORLD_HALF_SIZE } from '../../data/locations';
import { getBaseTerrainHeight, registerRoadHeightSampler } from './IndianTerrain';
import { createRoadPBRTextures } from './ProceduralTextures';

export interface RoadSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  width: number;
  lanes: number;
  roadId: string;
}

export interface RoadRibbon {
  id: string;
  width: number;
  lanes: number;
  closed: boolean;
  curve: THREE.CatmullRomCurve3;
  samples: RoadSample[];
}

export interface NearestRoadHit {
  dist: number;
  sample: RoadSample;
  roadY: number;
  halfWidth: number;
}

export const ROAD_DECK_OFFSET = 0.65;

const GRID_CELL = 80;
const GRID_DIM = Math.ceil((WORLD_HALF_SIZE * 2) / GRID_CELL);

export class RoadNetwork {
  public readonly ribbons: RoadRibbon[] = [];
  public readonly roadMaterial: THREE.MeshStandardMaterial;
  private readonly grid: RoadSample[][] = [];

  constructor() {
    for (let i = 0; i < GRID_DIM * GRID_DIM; i++) {
      this.grid.push([]);
    }

    const pbr = createRoadPBRTextures();
    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: pbr.roughnessMap,
      roughness: 0.72,
      metalness: 0.14,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    for (const loop of ROAD_LOOPS) {
      const pts = loop.nodes.map((id) => {
        const loc = LOCATION_BY_ID[id];
        const y = Math.max(4.5, getBaseTerrainHeight(loc.x, loc.z) + 1.0);
        return new THREE.Vector3(loc.x, y, loc.z);
      });

      const curve = new THREE.CatmullRomCurve3(pts, loop.closed, 'catmullrom', 0.45);
      const totalLen = curve.getLength();
      const stepCount = Math.max(56, Math.floor(totalLen / 16));

      const rawYs: number[] = [];
      for (let i = 0; i <= stepCount; i++) {
        const p = curve.getPointAt(i / stepCount);
        rawYs.push(Math.max(4.8, getBaseTerrainHeight(p.x, p.z) + 1.0));
      }
      let ys = rawYs;
      for (let pass = 0; pass < 3; pass++) {
        const next = [...ys];
        for (let i = 1; i < ys.length - 1; i++) {
          next[i] = ys[i - 1] * 0.25 + ys[i] * 0.5 + ys[i + 1] * 0.25;
        }
        ys = next;
      }

      const smoothedPts: THREE.Vector3[] = [];
      for (let i = 0; i <= stepCount; i++) {
        const p = curve.getPointAt(i / stepCount);
        smoothedPts.push(new THREE.Vector3(p.x, ys[i], p.z));
      }
      const smoothCurve = new THREE.CatmullRomCurve3(
        loop.closed ? smoothedPts.slice(0, -1) : smoothedPts,
        loop.closed,
        'catmullrom',
        0.5
      );

      const samples: RoadSample[] = [];
      for (let i = 0; i <= stepCount; i++) {
        const u = i / stepCount;
        const p = smoothCurve.getPointAt(u);
        const t = smoothCurve.getTangentAt(u);
        const lenXZ = Math.hypot(t.x, t.z) || 1;
        const sample: RoadSample = {
          x: p.x,
          y: p.y,
          z: p.z,
          tx: t.x / lenXZ,
          tz: t.z / lenXZ,
          width: loop.width,
          lanes: loop.lanes,
          roadId: loop.id,
        };
        samples.push(sample);
        this.insertGrid(sample);
      }

      this.ribbons.push({
        id: loop.id,
        width: loop.width,
        lanes: loop.lanes,
        closed: loop.closed,
        curve: smoothCurve,
        samples,
      });
    }

    registerRoadHeightSampler((x, z) => {
      const hit = this.nearestRoadPoint(x, z, 65);
      if (!hit) return null;
      return { dist: hit.dist, roadY: hit.roadY, halfWidth: hit.halfWidth };
    });
  }

  private gridIndex(x: number, z: number): number {
    const gx = Math.max(0, Math.min(GRID_DIM - 1, Math.floor((x + WORLD_HALF_SIZE) / GRID_CELL)));
    const gz = Math.max(0, Math.min(GRID_DIM - 1, Math.floor((z + WORLD_HALF_SIZE) / GRID_CELL)));
    return gz * GRID_DIM + gx;
  }

  private insertGrid(s: RoadSample): void {
    this.grid[this.gridIndex(s.x, s.z)].push(s);
  }

  public nearestRoadPoint(x: number, z: number, maxRadius = 140): NearestRoadHit | null {
    const cellRadius = Math.max(1, Math.ceil(maxRadius / GRID_CELL));
    const cx = Math.floor((x + WORLD_HALF_SIZE) / GRID_CELL);
    const cz = Math.floor((z + WORLD_HALF_SIZE) / GRID_CELL);

    let bestDist2 = maxRadius * maxRadius;
    let best: RoadSample | null = null;

    for (let dz = -cellRadius; dz <= cellRadius; dz++) {
      const gz = cz + dz;
      if (gz < 0 || gz >= GRID_DIM) continue;
      for (let dx = -cellRadius; dx <= cellRadius; dx++) {
        const gx = cx + dx;
        if (gx < 0 || gx >= GRID_DIM) continue;
        const bucket = this.grid[gz * GRID_DIM + gx];
        for (let i = 0; i < bucket.length; i++) {
          const s = bucket[i];
          const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
          if (d2 < bestDist2) {
            bestDist2 = d2;
            best = s;
          }
        }
      }
    }

    if (!best) return null;
    return {
      dist: Math.sqrt(bestDist2),
      sample: best,
      roadY: best.y,
      halfWidth: best.width / 2,
    };
  }

  public buildMeshes(): THREE.Group {
    const group = new THREE.Group();
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.62,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    const embankMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.92,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    const amberStuds: THREE.Matrix4[] = [];
    const whiteStuds: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (const r of this.ribbons) {
      const n = r.samples.length;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const railL: number[] = [];
      const railR: number[] = [];
      const skirtL: number[] = [];
      const skirtR: number[] = [];
      const hw = r.width / 2;
      let distAcc = 0;

      for (let i = 0; i < n; i++) {
        const s = r.samples[i];
        if (i > 0) {
          const p = r.samples[i - 1];
          distAcc += Math.hypot(s.x - p.x, s.z - p.z);
        }
        const rx = -s.tz;
        const rz = s.tx;
        const y = s.y + ROAD_DECK_OFFSET;

        positions.push(s.x - rx * hw, y, s.z - rz * hw, s.x + rx * hw, y, s.z + rz * hw);
        uvs.push(0, distAcc / 22, 1, distAcc / 22);

        if (i < n - 1) {
          const vi = i * 2;
          // Upward (0, +1, 0) normal winding!
          indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
        }

        // Steel highway guardrails
        railL.push(
          s.x - rx * (hw + 0.52), y + 0.04, s.z - rz * (hw + 0.52),
          s.x - rx * (hw + 0.52), y + 0.72, s.z - rz * (hw + 0.52)
        );
        railR.push(
          s.x + rx * (hw + 0.52), y + 0.04, s.z + rz * (hw + 0.52),
          s.x + rx * (hw + 0.52), y + 0.72, s.z + rz * (hw + 0.52)
        );

        // Sloped concrete/gravel embankment skirts preventing floating road edges!
        skirtL.push(
          s.x - rx * hw, y - 0.02, s.z - rz * hw,
          s.x - rx * (hw + 7.5), y - 5.2, s.z - rz * (hw + 7.5)
        );
        skirtR.push(
          s.x + rx * hw, y - 0.02, s.z + rz * hw,
          s.x + rx * (hw + 7.5), y - 5.2, s.z + rz * (hw + 7.5)
        );

        // Highway cat's-eye reflector studs every 2 samples (gorgeous glow with Bloom!)
        if (i % 2 === 0) {
          dummy.position.set(s.x, y + 0.06, s.z);
          dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          amberStuds.push(dummy.matrix.clone());

          for (const side of [-1, 1]) {
            dummy.position.set(s.x + rx * side * (hw - 0.65), y + 0.06, s.z + rz * side * (hw - 0.65));
            dummy.updateMatrix();
            whiteStuds.push(dummy.matrix.clone());
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, this.roadMaterial);
      mesh.receiveShadow = true;
      mesh.renderOrder = 2;
      group.add(mesh);

      const isInsideOtherRoad = (px: number, pz: number, selfId: string): boolean => {
        for (const other of this.ribbons) {
          if (other.id === selfId) continue;
          const ohw = other.width / 2 + 1.5;
          for (let j = 0; j < other.samples.length; j += 2) {
            const os = other.samples[j];
            if ((px - os.x) ** 2 + (pz - os.z) ** 2 < ohw * ohw) return true;
          }
        }
        return false;
      };

      const addRail = (verts: number[]) => {
        const idx: number[] = [];
        for (let i = 0; i < n - 1; i++) {
          const px = (verts[i * 6] + verts[(i + 1) * 6]) * 0.5;
          const pz = (verts[i * 6 + 2] + verts[(i + 1) * 6 + 2]) * 0.5;
          if (isInsideOtherRoad(px, pz, r.id)) continue; // keep highway intersections open!
          const vi = i * 2;
          idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
        }
        if (idx.length === 0) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        group.add(new THREE.Mesh(g, shoulderMat));
      };

      const addStrip = (verts: number[], mat: THREE.Material) => {
        const idx: number[] = [];
        for (let i = 0; i < n - 1; i++) {
          const vi = i * 2;
          idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        group.add(new THREE.Mesh(g, mat));
      };

      addRail(railL);
      addRail(railR);
      addStrip(skirtL, embankMat);
      addStrip(skirtR, embankMat);
    }

    // Instanced Cat's-Eye Glowing Studs
    const studGeo = new THREE.BoxGeometry(0.24, 0.07, 0.34);
    if (amberStuds.length > 0) {
      const am = new THREE.InstancedMesh(studGeo, new THREE.MeshBasicMaterial({ color: 0xfbbf24 }), amberStuds.length);
      amberStuds.forEach((m, i) => am.setMatrixAt(i, m));
      am.instanceMatrix.needsUpdate = true;
      group.add(am);
    }
    if (whiteStuds.length > 0) {
      const wm = new THREE.InstancedMesh(studGeo, new THREE.MeshBasicMaterial({ color: 0xe0f2fe }), whiteStuds.length);
      whiteStuds.forEach((m, i) => wm.setMatrixAt(i, m));
      wm.instanceMatrix.needsUpdate = true;
      group.add(wm);
    }

    return group;
  }

  public getRoutePoints(fromLocId: string, toLocId: string): THREE.Vector3[] {
    const from = LOCATION_BY_ID[fromLocId] ?? LOCATION_BY_ID.delhi;
    const to = LOCATION_BY_ID[toLocId] ?? LOCATION_BY_ID.gurgaon;
    const startHit = this.nearestRoadPoint(from.x, from.z, 300);
    const endHit = this.nearestRoadPoint(to.x, to.z, 300);
    const sPt = startHit ? startHit.sample : { x: from.x, y: 6, z: from.z };
    const ePt = endHit ? endHit.sample : { x: to.x, y: 6, z: to.z };

    const pts: THREE.Vector3[] = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const rawX = sPt.x + (ePt.x - sPt.x) * t;
      const rawZ = sPt.z + (ePt.z - sPt.z) * t;
      const snap = this.nearestRoadPoint(rawX, rawZ, 180);
      if (snap) {
        pts.push(new THREE.Vector3(snap.sample.x, snap.sample.y + ROAD_DECK_OFFSET, snap.sample.z));
      } else {
        pts.push(new THREE.Vector3(rawX, Math.max(5, getBaseTerrainHeight(rawX, rawZ) + 1), rawZ));
      }
    }
    return pts;
  }
}
