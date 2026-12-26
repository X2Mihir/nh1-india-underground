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

export interface RoadSegment {
  a: RoadSample;
  b: RoadSample;
  dx: number;
  dz: number;
  len2: number;
  roadId: string;
  halfWidth: number;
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
  /** Signed lateral offset from road centerline along right vector (-left .. +right) */
  signedOffset: number;
  /** Closest point on the continuous centerline segment */
  centerX: number;
  centerZ: number;
  /** Road right unit vector (-tz, tx) */
  rx: number;
  rz: number;
  /** Forward slope angle (radians, positive = climbing uphill) */
  slopePitch: number;
  /** True when two or more roads overlap near this point (open junction) */
  isIntersection: boolean;
}

export const ROAD_DECK_OFFSET = 0.65;

const GRID_CELL = 80;
const GRID_DIM = Math.ceil((WORLD_HALF_SIZE * 2) / GRID_CELL);

export class RoadNetwork {
  public readonly ribbons: RoadRibbon[] = [];
  public readonly roadMaterial: THREE.MeshStandardMaterial;
  private readonly segGrid: RoadSegment[][] = [];

  constructor() {
    for (let i = 0; i < GRID_DIM * GRID_DIM; i++) {
      this.segGrid.push([]);
    }

    const pbr = createRoadPBRTextures();
    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: pbr.roughnessMap,
      roughness: 0.74,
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
      const stepCount = Math.max(64, Math.floor(totalLen / 14));

      const rawYs: number[] = [];
      for (let i = 0; i <= stepCount; i++) {
        const p = curve.getPointAt(i / stepCount);
        rawYs.push(Math.max(4.8, getBaseTerrainHeight(p.x, p.z) + 1.0));
      }
      let ys = rawYs;
      for (let pass = 0; pass < 4; pass++) {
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
        samples.push({
          x: p.x,
          y: p.y,
          z: p.z,
          tx: t.x / lenXZ,
          tz: t.z / lenXZ,
          width: loop.width,
          lanes: loop.lanes,
          roadId: loop.id,
        });
      }

      // Register every continuous segment into all overlapping spatial grid cells
      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const seg: RoadSegment = {
          a,
          b,
          dx,
          dz,
          len2: Math.max(1e-4, dx * dx + dz * dz),
          roadId: loop.id,
          halfWidth: loop.width * 0.5,
        };
        this.insertSegment(seg);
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

  private clampCell(v: number): number {
    return Math.max(0, Math.min(GRID_DIM - 1, Math.floor((v + WORLD_HALF_SIZE) / GRID_CELL)));
  }

  private insertSegment(seg: RoadSegment): void {
    const pad = seg.halfWidth + 4;
    const minX = this.clampCell(Math.min(seg.a.x, seg.b.x) - pad);
    const maxX = this.clampCell(Math.max(seg.a.x, seg.b.x) + pad);
    const minZ = this.clampCell(Math.min(seg.a.z, seg.b.z) - pad);
    const maxZ = this.clampCell(Math.max(seg.a.z, seg.b.z) + pad);
    for (let gz = minZ; gz <= maxZ; gz++) {
      for (let gx = minX; gx <= maxX; gx++) {
        this.segGrid[gz * GRID_DIM + gx].push(seg);
      }
    }
  }

  private projectPointToSegment(x: number, z: number, seg: RoadSegment): {
    t: number;
    px: number;
    pz: number;
    py: number;
    dist2: number;
  } {
    let t = ((x - seg.a.x) * seg.dx + (z - seg.a.z) * seg.dz) / seg.len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const px = seg.a.x + seg.dx * t;
    const pz = seg.a.z + seg.dz * t;
    const py = seg.a.y + (seg.b.y - seg.a.y) * t;
    const dist2 = (x - px) ** 2 + (z - pz) ** 2;
    return { t, px, pz, py, dist2 };
  }

  /**
   * True continuous point-to-segment distance check against ALL other roads.
   * Used both to keep highway intersections visually open (no guardrails across junctions!)
   * and to keep barrier collisions open at intersections.
   */
  public isPointInOtherRoad(x: number, z: number, selfId: string, margin = 4.6): boolean {
    const cellR = 1;
    const cx = this.clampCell(x);
    const cz = this.clampCell(z);
    for (let dz = -cellR; dz <= cellR; dz++) {
      const gz = cz + dz;
      if (gz < 0 || gz >= GRID_DIM) continue;
      for (let dx = -cellR; dx <= cellR; dx++) {
        const gx = cx + dx;
        if (gx < 0 || gx >= GRID_DIM) continue;
        const bucket = this.segGrid[gz * GRID_DIM + gx];
        for (let i = 0; i < bucket.length; i++) {
          const seg = bucket[i];
          if (seg.roadId === selfId) continue;
          const proj = this.projectPointToSegment(x, z, seg);
          const limit = seg.halfWidth + margin;
          if (proj.dist2 < limit * limit) return true;
        }
      }
    }
    return false;
  }

  /**
   * Continuous spline-segment projection — eliminates discrete sample-point height pops,
   * road-sinking glitches, and junction elevation snapping!
   * When multiple roads overlap at an intersection, always returns the HIGHEST road deck.
   */
  public nearestRoadPoint(x: number, z: number, maxRadius = 140): NearestRoadHit | null {
    const cellRadius = Math.max(1, Math.ceil(maxRadius / GRID_CELL));
    const cx = this.clampCell(x);
    const cz = this.clampCell(z);

    let bestDist2 = maxRadius * maxRadius;
    let bestSeg: RoadSegment | null = null;
    let bestT = 0;
    let bestPx = 0;
    let bestPz = 0;
    let bestPy = -Infinity;

    // Also track overlapping roads so junctions pick the highest deck seamlessly
    let onRoadBestY = -Infinity;
    let onRoadBestSeg: RoadSegment | null = null;
    let onRoadBestT = 0;
    let onRoadBestPx = 0;
    let onRoadBestPz = 0;
    let onRoadBestDist2 = 0;
    let roadIdA: string | null = null;
    let isIntersection = false;

    for (let dz = -cellRadius; dz <= cellRadius; dz++) {
      const gz = cz + dz;
      if (gz < 0 || gz >= GRID_DIM) continue;
      for (let dx = -cellRadius; dx <= cellRadius; dx++) {
        const gx = cx + dx;
        if (gx < 0 || gx >= GRID_DIM) continue;
        const bucket = this.segGrid[gz * GRID_DIM + gx];
        for (let i = 0; i < bucket.length; i++) {
          const seg = bucket[i];
          const proj = this.projectPointToSegment(x, z, seg);
          if (proj.dist2 > maxRadius * maxRadius) continue;

          if (proj.dist2 < bestDist2) {
            bestDist2 = proj.dist2;
            bestSeg = seg;
            bestT = proj.t;
            bestPx = proj.px;
            bestPz = proj.pz;
            bestPy = proj.py;
          }

          const onLimit = seg.halfWidth + 2.2;
          if (proj.dist2 <= onLimit * onLimit) {
            if (roadIdA === null) roadIdA = seg.roadId;
            else if (roadIdA !== seg.roadId) isIntersection = true;

            if (proj.py > onRoadBestY) {
              onRoadBestY = proj.py;
              onRoadBestSeg = seg;
              onRoadBestT = proj.t;
              onRoadBestPx = proj.px;
              onRoadBestPz = proj.pz;
              onRoadBestDist2 = proj.dist2;
            }
          }
        }
      }
    }

    const useSeg = onRoadBestSeg ?? bestSeg;
    if (!useSeg) return null;

    const uT = onRoadBestSeg ? onRoadBestT : bestT;
    const uPx = onRoadBestSeg ? onRoadBestPx : bestPx;
    const uPz = onRoadBestSeg ? onRoadBestPz : bestPz;
    const uPy = onRoadBestSeg ? onRoadBestY : bestPy;
    const uDist2 = onRoadBestSeg ? onRoadBestDist2 : bestDist2;

    const txRaw = useSeg.a.tx + (useSeg.b.tx - useSeg.a.tx) * uT;
    const tzRaw = useSeg.a.tz + (useSeg.b.tz - useSeg.a.tz) * uT;
    const tLen = Math.hypot(txRaw, tzRaw) || 1;
    const tx = txRaw / tLen;
    const tz = tzRaw / tLen;
    const rx = -tz;
    const rz = tx;
    const signedOffset = (x - uPx) * rx + (z - uPz) * rz;

    const segLenXZ = Math.sqrt(useSeg.len2) || 1;
    const slopePitch = Math.atan2(useSeg.b.y - useSeg.a.y, segLenXZ);

    const interpSample: RoadSample = {
      x: uPx,
      y: uPy,
      z: uPz,
      tx,
      tz,
      width: useSeg.halfWidth * 2,
      lanes: useSeg.a.lanes,
      roadId: useSeg.roadId,
    };

    return {
      dist: Math.sqrt(uDist2),
      sample: interpSample,
      roadY: uPy,
      halfWidth: useSeg.halfWidth,
      signedOffset,
      centerX: uPx,
      centerZ: uPz,
      rx,
      rz,
      slopePitch,
      isIntersection,
    };
  }

  public buildMeshes(): THREE.Group {
    const group = new THREE.Group();
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.48,
      metalness: 0.65,
      side: THREE.DoubleSide,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.72,
    });
    const embankMat = new THREE.MeshStandardMaterial({
      color: 0x3f4756,
      roughness: 0.94,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const amberStuds: THREE.Matrix4[] = [];
    const whiteStuds: THREE.Matrix4[] = [];
    const railPosts: THREE.Matrix4[] = [];
    const hazardChevrons: THREE.Matrix4[] = [];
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
        uvs.push(0, distAcc / 18, 1, distAcc / 18);

        if (i < n - 1) {
          const vi = i * 2;
          indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
        }

        // Steel W-beam highway guardrails slightly outside road shoulder
        const railOff = hw + 0.50;
        railL.push(
          s.x - rx * railOff, y + 0.24, s.z - rz * railOff,
          s.x - rx * railOff, y + 0.88, s.z - rz * railOff
        );
        railR.push(
          s.x + rx * railOff, y + 0.24, s.z + rz * railOff,
          s.x + rx * railOff, y + 0.88, s.z + rz * railOff
        );

        // Sloped concrete/gravel embankment skirts preventing floating road edges
        skirtL.push(
          s.x - rx * (hw - 0.1), y - 0.04, s.z - rz * (hw - 0.1),
          s.x - rx * (hw + 9.0), y - 6.8, s.z - rz * (hw + 9.0)
        );
        skirtR.push(
          s.x + rx * (hw - 0.1), y - 0.04, s.z + rz * (hw - 0.1),
          s.x + rx * (hw + 9.0), y - 6.8, s.z + rz * (hw + 9.0)
        );

        // Guardrail posts + reflective yellow/red chevrons every sample
        const yaw = Math.atan2(s.tx, s.tz);
        for (const side of [-1, 1]) {
          const gx = s.x + rx * side * railOff;
          const gz = s.z + rz * side * railOff;
          if (!this.isPointInOtherRoad(gx, gz, r.id, 4.8)) {
            dummy.position.set(gx, y + 0.48, gz);
            dummy.rotation.set(0, yaw, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            railPosts.push(dummy.matrix.clone());

            if (i % 3 === 0) {
              dummy.position.set(s.x + rx * side * (railOff - 0.08 * side), y + 0.62, s.z + rz * side * (railOff - 0.08 * side));
              dummy.updateMatrix();
              hazardChevrons.push(dummy.matrix.clone());
            }
          }
        }

        // Highway cat's-eye reflector studs
        if (i % 2 === 0) {
          dummy.position.set(s.x, y + 0.055, s.z);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          amberStuds.push(dummy.matrix.clone());

          for (const side of [-1, 1]) {
            dummy.position.set(s.x + rx * side * (hw - 0.65), y + 0.055, s.z + rz * side * (hw - 0.65));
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

      const addRail = (verts: number[]) => {
        const idx: number[] = [];
        for (let i = 0; i < n - 1; i++) {
          // Check BOTH ends AND midpoint against ALL other road segments so zero rail spans a junction!
          const ax = verts[i * 6];
          const az = verts[i * 6 + 2];
          const bx = verts[(i + 1) * 6];
          const bz = verts[(i + 1) * 6 + 2];
          const mx = (ax + bx) * 0.5;
          const mz = (az + bz) * 0.5;
          if (
            this.isPointInOtherRoad(ax, az, r.id, 4.8) ||
            this.isPointInOtherRoad(bx, bz, r.id, 4.8) ||
            this.isPointInOtherRoad(mx, mz, r.id, 4.8)
          ) {
            continue;
          }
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

    if (railPosts.length > 0) {
      const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.96, 0.16), postMat, railPosts.length);
      railPosts.forEach((m, i) => postMesh.setMatrixAt(i, m));
      postMesh.instanceMatrix.needsUpdate = true;
      group.add(postMesh);
    }

    if (hazardChevrons.length > 0) {
      const chevMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.08, 0.24, 0.52),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        hazardChevrons.length
      );
      hazardChevrons.forEach((m, i) => chevMesh.setMatrixAt(i, m));
      chevMesh.instanceMatrix.needsUpdate = true;
      group.add(chevMesh);
    }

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
