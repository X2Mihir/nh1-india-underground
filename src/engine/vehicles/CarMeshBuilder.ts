import * as THREE from 'three';
import type { CarArchetype, CarSpec } from '../../data/cars';
import { WINDOW_TINTS, type CarCustomization } from '../../data/upgrades';

export interface CarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Group[]; // [FL, FR, RL, RR] steering pivot groups
  wheelMeshes: THREE.Group[]; // spinning sub-groups
  headlightMeshes: THREE.Mesh[];
  headlightBeams: THREE.Mesh[];
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  underglowMesh: THREE.Mesh;
  steeringWheelMesh?: THREE.Group;
  beaconGroup?: THREE.Group;
  beaconRedMat?: THREE.MeshBasicMaterial;
  beaconBlueMat?: THREE.MeshBasicMaterial;
  cockpitAnchor: THREE.Vector3;
  hoodAnchor: THREE.Vector3;
  baseWheelRadius: number;
  baseRideHeight: number;
  dispose?: () => void;
}

/**
 * Station cross-section for true automotive lofted body sculpting.
 * zNorm ∈ [-1 (rear), +1 (front)]
 */
interface BodyStation {
  z: number; // normalized -1..+1
  yBot: number; // height above rideHeight
  yBelt: number; // beltline / shoulder height (0..1 of bodyH)
  yTop: number; // roof / hood / deck height (0..1 of bodyH)
  wBot: number; // lower rocker half-width ratio (0..1 of halfW)
  wBelt: number; // widest shoulder/arch half-width ratio
  wTop: number; // upper roof/hood tumblehome half-width ratio (smaller = sleeker!)
  crown?: number; // roof / hood center arch bonus
}

function getLoftStations(arch: CarArchetype): BodyStation[] {
  switch (arch) {
    case 'tallboy-hatch':
      // Unmistakable Maruti Suzuki Wagon-R tallboy silhouette with subtle inward tumblehome
      return [
        { z: -1.0, yBot: 0.14, yBelt: 0.44, yTop: 0.56, wBot: 0.84, wBelt: 0.90, wTop: 0.80 },
        { z: -0.94, yBot: 0.08, yBelt: 0.50, yTop: 0.92, wBot: 0.90, wBelt: 0.96, wTop: 0.80, crown: 0.03 },
        { z: -0.72, yBot: 0.05, yBelt: 0.51, yTop: 0.98, wBot: 0.95, wBelt: 1.00, wTop: 0.81, crown: 0.04 },
        { z: -0.45, yBot: 0.04, yBelt: 0.51, yTop: 1.00, wBot: 0.94, wBelt: 0.98, wTop: 0.81, crown: 0.04 },
        { z: -0.10, yBot: 0.04, yBelt: 0.50, yTop: 1.00, wBot: 0.94, wBelt: 0.98, wTop: 0.80, crown: 0.04 },
        { z: 0.25, yBot: 0.04, yBelt: 0.49, yTop: 0.98, wBot: 0.94, wBelt: 0.98, wTop: 0.79, crown: 0.03 },
        { z: 0.52, yBot: 0.05, yBelt: 0.47, yTop: 0.52, wBot: 0.95, wBelt: 1.00, wTop: 0.86, crown: 0.03 },
        { z: 0.82, yBot: 0.07, yBelt: 0.42, yTop: 0.46, wBot: 0.90, wBelt: 0.96, wTop: 0.84, crown: 0.02 },
        { z: 0.98, yBot: 0.12, yBelt: 0.34, yTop: 0.38, wBot: 0.78, wBelt: 0.84, wTop: 0.74 },
        { z: 1.0, yBot: 0.16, yBelt: 0.28, yTop: 0.31, wBot: 0.66, wBelt: 0.70, wTop: 0.62 },
      ];
    case 'offroad-box-suv':
      // Iconic Mercedes-AMG G-Wagon 63 & Mahindra Thar 4x4 sculpted boxy fenders + flat roof
      return [
        { z: -1.0, yBot: 0.12, yBelt: 0.52, yTop: 0.56, wBot: 0.88, wBelt: 0.94, wTop: 0.88 },
        { z: -0.94, yBot: 0.08, yBelt: 0.55, yTop: 0.96, wBot: 0.94, wBelt: 0.98, wTop: 0.84, crown: 0.02 },
        { z: -0.68, yBot: 0.06, yBelt: 0.56, yTop: 0.99, wBot: 0.97, wBelt: 1.02, wTop: 0.85, crown: 0.02 },
        { z: -0.25, yBot: 0.06, yBelt: 0.56, yTop: 1.00, wBot: 0.95, wBelt: 0.98, wTop: 0.84, crown: 0.02 },
        { z: 0.16, yBot: 0.06, yBelt: 0.55, yTop: 0.99, wBot: 0.95, wBelt: 0.99, wTop: 0.83, crown: 0.02 },
        { z: 0.36, yBot: 0.06, yBelt: 0.54, yTop: 0.56, wBot: 0.96, wBelt: 1.01, wTop: 0.88, crown: 0.04 },
        { z: 0.72, yBot: 0.06, yBelt: 0.53, yTop: 0.55, wBot: 0.96, wBelt: 1.02, wTop: 0.87, crown: 0.03 },
        { z: 0.95, yBot: 0.10, yBelt: 0.50, yTop: 0.52, wBot: 0.88, wBelt: 0.92, wTop: 0.84 },
        { z: 1.0, yBot: 0.16, yBelt: 0.42, yTop: 0.44, wBot: 0.78, wBelt: 0.82, wTop: 0.76 },
      ];
    case 'modern-suv':
      return [
        { z: -1.0, yBot: 0.14, yBelt: 0.48, yTop: 0.54, wBot: 0.82, wBelt: 0.90, wTop: 0.78 },
        { z: -0.88, yBot: 0.08, yBelt: 0.54, yTop: 0.90, wBot: 0.92, wBelt: 0.98, wTop: 0.76, crown: 0.04 },
        { z: -0.60, yBot: 0.05, yBelt: 0.55, yTop: 0.98, wBot: 0.96, wBelt: 1.02, wTop: 0.77, crown: 0.05 },
        { z: -0.10, yBot: 0.04, yBelt: 0.54, yTop: 1.00, wBot: 0.94, wBelt: 0.98, wTop: 0.76, crown: 0.05 },
        { z: 0.22, yBot: 0.04, yBelt: 0.53, yTop: 0.92, wBot: 0.95, wBelt: 1.00, wTop: 0.75, crown: 0.04 },
        { z: 0.48, yBot: 0.05, yBelt: 0.51, yTop: 0.54, wBot: 0.96, wBelt: 1.02, wTop: 0.86, crown: 0.05 },
        { z: 0.82, yBot: 0.07, yBelt: 0.46, yTop: 0.49, wBot: 0.90, wBelt: 0.96, wTop: 0.82, crown: 0.03 },
        { z: 1.0, yBot: 0.16, yBelt: 0.34, yTop: 0.38, wBot: 0.70, wBelt: 0.76, wTop: 0.66 },
      ];
    case 'coupe-suv':
      return [
        { z: -1.0, yBot: 0.14, yBelt: 0.48, yTop: 0.54, wBot: 0.82, wBelt: 0.92, wTop: 0.76 },
        { z: -0.84, yBot: 0.08, yBelt: 0.56, yTop: 0.76, wBot: 0.93, wBelt: 1.02, wTop: 0.74, crown: 0.05 },
        { z: -0.45, yBot: 0.05, yBelt: 0.56, yTop: 0.95, wBot: 0.97, wBelt: 1.04, wTop: 0.72, crown: 0.06 },
        { z: -0.05, yBot: 0.04, yBelt: 0.54, yTop: 1.00, wBot: 0.94, wBelt: 0.98, wTop: 0.71, crown: 0.06 },
        { z: 0.30, yBot: 0.05, yBelt: 0.52, yTop: 0.66, wBot: 0.95, wBelt: 1.01, wTop: 0.79, crown: 0.05 },
        { z: 0.56, yBot: 0.05, yBelt: 0.50, yTop: 0.53, wBot: 0.96, wBelt: 1.03, wTop: 0.85, crown: 0.04 },
        { z: 0.86, yBot: 0.07, yBelt: 0.42, yTop: 0.45, wBot: 0.88, wBelt: 0.94, wTop: 0.78, crown: 0.02 },
        { z: 1.0, yBot: 0.14, yBelt: 0.30, yTop: 0.34, wBot: 0.68, wBelt: 0.74, wTop: 0.62 },
      ];
    case 'hatchback':
      // Sporty Maruti Swift Sport / Polo GT / i20 N-Line with wide rear hips & sculpted roofline
      return [
        { z: -1.0, yBot: 0.14, yBelt: 0.44, yTop: 0.52, wBot: 0.82, wBelt: 0.92, wTop: 0.76 },
        { z: -0.88, yBot: 0.07, yBelt: 0.52, yTop: 0.82, wBot: 0.94, wBelt: 1.02, wTop: 0.74, crown: 0.05 },
        { z: -0.62, yBot: 0.04, yBelt: 0.53, yTop: 0.96, wBot: 0.97, wBelt: 1.03, wTop: 0.74, crown: 0.06 },
        { z: -0.22, yBot: 0.04, yBelt: 0.52, yTop: 1.00, wBot: 0.93, wBelt: 0.97, wTop: 0.74, crown: 0.06 },
        { z: 0.16, yBot: 0.04, yBelt: 0.50, yTop: 0.94, wBot: 0.94, wBelt: 0.99, wTop: 0.74, crown: 0.05 },
        { z: 0.46, yBot: 0.04, yBelt: 0.47, yTop: 0.52, wBot: 0.95, wBelt: 1.01, wTop: 0.84, crown: 0.04 },
        { z: 0.78, yBot: 0.06, yBelt: 0.41, yTop: 0.44, wBot: 0.90, wBelt: 0.96, wTop: 0.80, crown: 0.03 },
        { z: 0.96, yBot: 0.10, yBelt: 0.30, yTop: 0.33, wBot: 0.76, wBelt: 0.82, wTop: 0.68 },
        { z: 1.0, yBot: 0.14, yBelt: 0.24, yTop: 0.27, wBot: 0.62, wBelt: 0.68, wTop: 0.56 },
      ];
    case 'sports-sedan':
      return [
        { z: -1.0, yBot: 0.12, yBelt: 0.46, yTop: 0.50, wBot: 0.82, wBelt: 0.92, wTop: 0.76 },
        { z: -0.84, yBot: 0.06, yBelt: 0.52, yTop: 0.57, wBot: 0.94, wBelt: 1.02, wTop: 0.82, crown: 0.03 },
        { z: -0.58, yBot: 0.04, yBelt: 0.53, yTop: 0.88, wBot: 0.96, wBelt: 1.02, wTop: 0.71, crown: 0.06 },
        { z: -0.18, yBot: 0.03, yBelt: 0.52, yTop: 1.00, wBot: 0.92, wBelt: 0.96, wTop: 0.70, crown: 0.06 },
        { z: 0.18, yBot: 0.03, yBelt: 0.49, yTop: 0.92, wBot: 0.93, wBelt: 0.98, wTop: 0.70, crown: 0.05 },
        { z: 0.46, yBot: 0.04, yBelt: 0.47, yTop: 0.52, wBot: 0.95, wBelt: 1.02, wTop: 0.84, crown: 0.05 },
        { z: 0.80, yBot: 0.05, yBelt: 0.38, yTop: 0.42, wBot: 0.90, wBelt: 0.96, wTop: 0.78, crown: 0.03 },
        { z: 1.0, yBot: 0.11, yBelt: 0.25, yTop: 0.28, wBot: 0.64, wBelt: 0.70, wTop: 0.56 },
      ];
    case 'muscle-coupe':
      return [
        { z: -1.0, yBot: 0.12, yBelt: 0.48, yTop: 0.54, wBot: 0.86, wBelt: 0.95, wTop: 0.80 },
        { z: -0.82, yBot: 0.06, yBelt: 0.55, yTop: 0.62, wBot: 0.96, wBelt: 1.05, wTop: 0.80, crown: 0.04 },
        { z: -0.52, yBot: 0.04, yBelt: 0.55, yTop: 0.92, wBot: 0.97, wBelt: 1.04, wTop: 0.69, crown: 0.06 },
        { z: -0.14, yBot: 0.03, yBelt: 0.53, yTop: 1.00, wBot: 0.92, wBelt: 0.97, wTop: 0.68, crown: 0.06 },
        { z: 0.20, yBot: 0.04, yBelt: 0.50, yTop: 0.56, wBot: 0.95, wBelt: 1.02, wTop: 0.85, crown: 0.06 },
        { z: 0.68, yBot: 0.04, yBelt: 0.46, yTop: 0.49, wBot: 0.95, wBelt: 1.02, wTop: 0.82, crown: 0.05 },
        { z: 0.96, yBot: 0.08, yBelt: 0.34, yTop: 0.36, wBot: 0.82, wBelt: 0.88, wTop: 0.72 },
        { z: 1.0, yBot: 0.11, yBelt: 0.26, yTop: 0.29, wBot: 0.70, wBelt: 0.75, wTop: 0.60 },
      ];
    case 'gt-coupe':
      return [
        { z: -1.0, yBot: 0.10, yBelt: 0.44, yTop: 0.48, wBot: 0.84, wBelt: 0.95, wTop: 0.76 },
        { z: -0.78, yBot: 0.05, yBelt: 0.54, yTop: 0.66, wBot: 0.96, wBelt: 1.06, wTop: 0.74, crown: 0.05 },
        { z: -0.44, yBot: 0.03, yBelt: 0.53, yTop: 0.95, wBot: 0.96, wBelt: 1.03, wTop: 0.66, crown: 0.07 },
        { z: -0.06, yBot: 0.03, yBelt: 0.50, yTop: 1.00, wBot: 0.91, wBelt: 0.95, wTop: 0.66, crown: 0.06 },
        { z: 0.26, yBot: 0.03, yBelt: 0.47, yTop: 0.54, wBot: 0.94, wBelt: 1.01, wTop: 0.82, crown: 0.05 },
        { z: 0.68, yBot: 0.04, yBelt: 0.40, yTop: 0.43, wBot: 0.94, wBelt: 1.01, wTop: 0.78, crown: 0.03 },
        { z: 1.0, yBot: 0.09, yBelt: 0.22, yTop: 0.24, wBot: 0.62, wBelt: 0.68, wTop: 0.54 },
      ];
    case 'mid-supercar':
      return [
        { z: -1.0, yBot: 0.10, yBelt: 0.42, yTop: 0.46, wBot: 0.86, wBelt: 0.96, wTop: 0.78 },
        { z: -0.74, yBot: 0.04, yBelt: 0.54, yTop: 0.62, wBot: 0.98, wBelt: 1.08, wTop: 0.74, crown: 0.04 },
        { z: -0.34, yBot: 0.03, yBelt: 0.50, yTop: 0.92, wBot: 0.93, wBelt: 0.99, wTop: 0.62, crown: 0.06 },
        { z: 0.06, yBot: 0.02, yBelt: 0.48, yTop: 1.00, wBot: 0.90, wBelt: 0.95, wTop: 0.62, crown: 0.07 },
        { z: 0.38, yBot: 0.02, yBelt: 0.44, yTop: 0.50, wBot: 0.95, wBelt: 1.03, wTop: 0.80, crown: 0.04 },
        { z: 0.76, yBot: 0.03, yBelt: 0.34, yTop: 0.36, wBot: 0.92, wBelt: 0.98, wTop: 0.74, crown: 0.02 },
        { z: 1.0, yBot: 0.07, yBelt: 0.18, yTop: 0.20, wBot: 0.60, wBelt: 0.65, wTop: 0.50 },
      ];
    case 'wedge-hypercar':
      // Razor-sharp Lamborghini Huracán / Aventador / Revuelto / Jesko wedge!
      return [
        { z: -1.0, yBot: 0.10, yBelt: 0.44, yTop: 0.48, wBot: 0.90, wBelt: 1.00, wTop: 0.80 },
        { z: -0.72, yBot: 0.04, yBelt: 0.55, yTop: 0.62, wBot: 1.00, wBelt: 1.10, wTop: 0.76, crown: 0.03 },
        { z: -0.32, yBot: 0.02, yBelt: 0.48, yTop: 0.90, wBot: 0.94, wBelt: 1.00, wTop: 0.58, crown: 0.05 },
        { z: 0.10, yBot: 0.02, yBelt: 0.44, yTop: 1.00, wBot: 0.90, wBelt: 0.95, wTop: 0.58, crown: 0.06 },
        { z: 0.44, yBot: 0.02, yBelt: 0.38, yTop: 0.42, wBot: 0.95, wBelt: 1.02, wTop: 0.78, crown: 0.03 },
        { z: 0.80, yBot: 0.02, yBelt: 0.26, yTop: 0.28, wBot: 0.90, wBelt: 0.96, wTop: 0.72, crown: 0.01 },
        { z: 1.0, yBot: 0.05, yBelt: 0.13, yTop: 0.15, wBot: 0.58, wBelt: 0.62, wTop: 0.48 },
      ];
    case 'teardrop-hypercar':
    default:
      // Sculpted Bugatti Chiron / McLaren 720S / P1 / Pagani teardrop canopy!
      return [
        { z: -1.0, yBot: 0.10, yBelt: 0.44, yTop: 0.48, wBot: 0.84, wBelt: 0.95, wTop: 0.74 },
        { z: -0.74, yBot: 0.04, yBelt: 0.54, yTop: 0.64, wBot: 0.98, wBelt: 1.08, wTop: 0.70, crown: 0.05 },
        { z: -0.30, yBot: 0.02, yBelt: 0.52, yTop: 0.92, wBot: 0.92, wBelt: 0.99, wTop: 0.58, crown: 0.08 },
        { z: 0.12, yBot: 0.02, yBelt: 0.48, yTop: 1.00, wBot: 0.90, wBelt: 0.96, wTop: 0.58, crown: 0.08 },
        { z: 0.46, yBot: 0.02, yBelt: 0.42, yTop: 0.47, wBot: 0.94, wBelt: 1.02, wTop: 0.78, crown: 0.04 },
        { z: 0.82, yBot: 0.03, yBelt: 0.32, yTop: 0.35, wBot: 0.88, wBelt: 0.94, wTop: 0.70, crown: 0.03 },
        { z: 1.0, yBot: 0.06, yBelt: 0.17, yTop: 0.19, wBot: 0.56, wBelt: 0.60, wTop: 0.46 },
      ];
  }
}

/**
 * Generates a closed, smooth, symmetric 10-point cross-section lofted BufferGeometry.
 * Produces real curved automotive bodywork with inward cabin tumblehome, wide hips,
 * arched roof crown, and crisp smooth shading!
 */
function buildLoftedHull(
  stations: BodyStation[],
  length: number,
  width: number,
  bodyH: number,
  arch: CarArchetype
): THREE.BufferGeometry {
  const halfL = length / 2;
  const halfW = width / 2;
  const ringVerts = 12; // vertices around each cross-section loop

  const positions: number[] = [];
  const uvs: number[] = [];
  const paintIndices: number[] = [];
  const glassIndices: number[] = [];

  const getRingPoints = (st: BodyStation): [number, number, number][] => {
    const z = st.z * halfL;
    const yb = st.yBot * bodyH;
    const ym = st.yBelt * bodyH;
    const yt = st.yTop * bodyH;
    const cr = (st.crown ?? 0.03) * bodyH;
    const wb = st.wBot * halfW;
    const wm = st.wBelt * halfW;
    const wt = st.wTop * halfW;
    const yMidLow = yb + (ym - yb) * 0.48;
    const yUpper = ym + (yt - ym) * 0.55;
    const wUpper = wm + (wt - wm) * 0.62;

    return [
      [0, yb, z],                       // 0 bottom center
      [wb * 0.85, yb + 0.01, z],        // 1 bottom right
      [wb, yMidLow, z],                 // 2 lower rocker right
      [wm, ym, z],                      // 3 shoulder / belt right
      [wUpper, yUpper, z],              // 4 upper pillar / greenhouse right
      [wt, yt, z],                      // 5 roof rail right
      [0, yt + cr, z],                  // 6 roof crown center
      [-wt, yt, z],                     // 7 roof rail left
      [-wUpper, yUpper, z],             // 8 upper pillar / greenhouse left
      [-wm, ym, z],                     // 9 shoulder / belt left
      [-wb, yMidLow, z],                // 10 lower rocker left
      [-wb * 0.85, yb + 0.01, z],       // 11 bottom left
    ];
  };

  for (let s = 0; s < stations.length; s++) {
    const pts = getRingPoints(stations[s]);
    const v = s / (stations.length - 1);
    for (let r = 0; r < ringVerts; r++) {
      positions.push(pts[r][0], pts[r][1], pts[r][2]);
      uvs.push(r / ringVerts, v);
    }
  }

  // Classify each quad face directly on the hull as paint (0) or glass (1) — ZERO clipping or z-fighting!
  const isBoxyArch = arch === 'tallboy-hatch' || arch === 'offroad-box-suv';
  for (let s = 0; s < stations.length - 1; s++) {
    const a = s * ringVerts;
    const b = (s + 1) * ringVerts;
    const zMid = (stations[s].z + stations[s + 1].z) * 0.5;
    const slopeDelta = stations[s + 1].yTop - stations[s].yTop;

    const isFrontGlassSeg = slopeDelta < -0.14 && zMid > 0.08 && zMid < 0.62;
    const isRearGlassSeg = slopeDelta > 0.14 && zMid < -0.22;
    const isSideGlassSeg = isBoxyArch
      ? zMid > -0.88 && zMid < 0.30
      : zMid > -0.62 && zMid < 0.24;

    for (let r = 0; r < ringVerts; r++) {
      const rn = (r + 1) % ringVerts;
      const isSideFace = r === 3 || r === 4 || r === 7 || r === 8;
      const isTopFace = r === 5 || r === 6;
      const isGlass =
        (isFrontGlassSeg && (isSideFace || isTopFace)) ||
        (isRearGlassSeg && (isSideFace || isTopFace)) ||
        (isSideGlassSeg && isSideFace && !isFrontGlassSeg && !isRearGlassSeg);
      const bucket = isGlass ? glassIndices : paintIndices;
      bucket.push(a + r, a + rn, b + r);
      bucket.push(a + rn, b + rn, b + r);
    }
  }

  // Cap rear (s = 0) and front (s = last) cleanly as paint
  const rearCenterIdx = positions.length / 3;
  const r0 = stations[0];
  positions.push(0, ((r0.yBot + r0.yTop) / 2) * bodyH, r0.z * halfL);
  uvs.push(0.5, 0);
  for (let r = 0; r < ringVerts; r++) {
    const rn = (r + 1) % ringVerts;
    paintIndices.push(rearCenterIdx, rn, r);
  }

  const frontCenterIdx = positions.length / 3;
  const rf = stations[stations.length - 1];
  positions.push(0, ((rf.yBot + rf.yTop) / 2) * bodyH, rf.z * halfL);
  uvs.push(0.5, 1);
  const fOff = (stations.length - 1) * ringVerts;
  for (let r = 0; r < ringVerts; r++) {
    const rn = (r + 1) % ringVerts;
    paintIndices.push(frontCenterIdx, fOff + r, fOff + rn);
  }

  const allIndices = [...paintIndices, ...glassIndices];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(allIndices);
  geo.addGroup(0, paintIndices.length, 0); // Group 0: satin paint
  geo.addGroup(paintIndices.length, glassIndices.length, 1); // Group 1: flush automotive glass (FrontSide!)
  geo.computeVertexNormals();
  return geo;
}

function makePlateTexture(stateCode: string, numberStr: string, isPolice = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isPolice ? '#1e3a8a' : '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = isPolice ? '#ef4444' : '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = isPolice ? '#dc2626' : '#1d4ed8';
  ctx.fillRect(8, 8, 56, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isPolice ? 'POL' : 'IND', 36, 86);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(36, 40, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isPolice ? '#ffffff' : '#0f172a';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${stateCode} ${numberStr}`, 286, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeContactAOTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 256, 20, 128, 256, 210);
  g.addColorStop(0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.scale(1, 2);
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

function makeHeadlightBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(64, 256, 64, 0);
  g.addColorStop(0, 'rgba(224,242,254,0.65)');
  g.addColorStop(0.45, 'rgba(224,242,254,0.22)');
  g.addColorStop(1, 'rgba(224,242,254,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(82, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

const sharedAOTex = (() => (typeof document !== 'undefined' ? makeContactAOTexture() : null))();
const sharedBeamTex = (() => (typeof document !== 'undefined' ? makeHeadlightBeamTexture() : null))();

/**
 * Curved LatheGeometry automotive tire + deep concave multi-spoke alloy rim +
 * drilled steel brake disc + painted caliper!
 */
function buildWheel(radius: number, rimStyle: number, caliperColor: string): THREE.Group {
  const wheelGroup = new THREE.Group();
  const tireW = Math.max(0.24, radius * 0.78);
  const hw = tireW / 2;
  const rimR = radius * 0.69;

  // Curved tire sidewall profile via LatheGeometry
  const pts = [
    new THREE.Vector2(rimR, -hw),
    new THREE.Vector2(radius * 0.88, -hw - 0.015),
    new THREE.Vector2(radius, -hw * 0.76),
    new THREE.Vector2(radius, hw * 0.76),
    new THREE.Vector2(radius * 0.88, hw + 0.015),
    new THREE.Vector2(rimR, hw),
    new THREE.Vector2(rimR * 0.94, hw * 0.86),
    new THREE.Vector2(rimR * 0.94, -hw * 0.86),
    new THREE.Vector2(rimR, -hw),
  ];
  const tireGeo = new THREE.LatheGeometry(pts, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f1116,
    roughness: 0.82,
    metalness: 0.12,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Machined concave rim lip
  const rimColor = rimStyle === 5 ? 0x1e293b : rimStyle === 4 ? 0xd4af37 : 0xe2e8f0;
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: rimStyle === 5 ? 0.28 : 0.14,
    metalness: 0.94,
  });
  const lipGeo = new THREE.TorusGeometry(rimR * 0.96, radius * 0.05, 10, 26);
  lipGeo.rotateY(Math.PI / 2);
  const lipOuter = new THREE.Mesh(lipGeo, rimMat);
  lipOuter.position.x = hw * 0.86;
  wheelGroup.add(lipOuter);

  // Dark inner drum
  const drumGeo = new THREE.CylinderGeometry(rimR * 0.92, rimR * 0.92, tireW * 0.88, 20);
  drumGeo.rotateZ(Math.PI / 2);
  const drum = new THREE.Mesh(
    drumGeo,
    new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.65, metalness: 0.55 })
  );
  wheelGroup.add(drum);

  // Ventilated brake rotor
  const discGeo = new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, 0.045, 22);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(
    discGeo,
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25 })
  );
  disc.position.x = hw * 0.22;
  wheelGroup.add(disc);

  // Painted multi-piston brake caliper
  const cal = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, rimR * 0.44, rimR * 0.30),
    new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.24, metalness: 0.45 })
  );
  cal.position.set(hw * 0.26, rimR * 0.22, -rimR * 0.36);
  wheelGroup.add(cal);

  // Deep concave sculpted spokes
  const spokeCount = [5, 5, 10, 12, 6, 7][rimStyle % 6];
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, rimR * 0.90, rimStyle === 3 ? 0.026 : 0.052),
      rimMat
    );
    sp.position.set(hw * 0.68, Math.cos(angle) * rimR * 0.46, Math.sin(angle) * rimR * 0.46);
    sp.rotation.x = angle;
    sp.rotation.z = 0.16; // concave dish angle!
    wheelGroup.add(sp);
  }

  // Machined hub cap
  const capGeo = new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.24, 0.08, 16);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(
    capGeo,
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.18 })
  );
  cap.position.x = hw * 0.72;
  wheelGroup.add(cap);

  return wheelGroup;
}

function buildSpoiler(style: number, width: number, deckY: number, rearZ: number, bodyMat: THREE.Material): THREE.Group | null {
  if (style === 0) return null;
  const g = new THREE.Group();
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0d1117, roughness: 0.24, metalness: 0.72 });

  if (style === 1) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.80, 0.055, 0.16), carbonMat);
    lip.position.set(0, deckY + 0.03, rearZ + 0.14);
    lip.rotation.x = -0.28;
    g.add(lip);
  } else if (style === 2) {
    const duck = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.12, 0.26), bodyMat);
    duck.position.set(0, deckY + 0.08, rearZ + 0.14);
    duck.rotation.x = -0.46;
    g.add(duck);
  } else if (style === 3) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.048, 0.28), bodyMat);
    blade.position.set(0, deckY + 0.24, rearZ + 0.14);
    blade.rotation.x = -0.10;
    g.add(blade);
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.26, 0.14), carbonMat);
      strut.position.set(sx * width * 0.30, deckY + 0.12, rearZ + 0.14);
      g.add(strut);
    }
  } else if (style === 4) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(width * 1.02, 0.048, 0.34), carbonMat);
    blade.position.set(0, deckY + 0.38, rearZ + 0.06);
    blade.rotation.x = -0.12;
    g.add(blade);
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.40, 0.16), carbonMat);
      strut.position.set(sx * width * 0.27, deckY + 0.19, rearZ + 0.12);
      g.add(strut);
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.20, 0.38), bodyMat);
      endplate.position.set(sx * width * 0.51, deckY + 0.38, rearZ + 0.06);
      g.add(endplate);
    }
  } else {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(width * 1.10, 0.055, 0.40), carbonMat);
    blade.position.set(0, deckY + 0.48, rearZ + 0.02);
    blade.rotation.x = -0.14;
    g.add(blade);
    for (const sx of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.50, 0.18), carbonMat);
      pylon.position.set(sx * width * 0.22, deckY + 0.25, rearZ + 0.12);
      pylon.rotation.x = 0.25;
      g.add(pylon);
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.44), carbonMat);
      endplate.position.set(sx * width * 0.55, deckY + 0.47, rearZ + 0.02);
      g.add(endplate);
    }
  }
  return g;
}

export interface BuildCarOptions {
  isPolice?: boolean;
  policeLabel?: string;
}

export function carPaint(custom: CarCustomization, police = false): THREE.MeshStandardMaterial {
  // Keep highlights broad enough that they don't sparkle in motion at phone resolutions.
  const finish = {
    satin: { roughness: 0.52, metalness: 0.26 },
    matte: { roughness: 0.71, metalness: 0.14 },
    metallic: { roughness: 0.40, metalness: 0.49 },
    pearl: { roughness: 0.34, metalness: 0.36 },
    chrome: { roughness: 0.20, metalness: 0.90 },
  }[custom.paintFinish];
  return new THREE.MeshStandardMaterial({
    color: police ? 0xf8fafc : custom.paintColor,
    envMapIntensity: 0.78,
    ...finish,
  });
}

function attachBeams(root: THREE.Group, halfL: number) {
  const headlightBeams: THREE.Mesh[] = [];
  if (sharedBeamTex) {
    const beamMat = new THREE.MeshBasicMaterial({
      map: sharedBeamTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 11.5), beamMat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(sx * 0.62, 0.08, halfL + 5.6);
      beam.visible = false;
      root.add(beam);
      headlightBeams.push(beam);
    }
  }
  return headlightBeams;
}

function attachRoadLighting(
  root: THREE.Group, W: number, L: number, custom: CarCustomization, isPolice: boolean
) {
  if (sharedAOTex) {
    const ao = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.24, L * 1.18),
      new THREE.MeshBasicMaterial({
        map: sharedAOTex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.035;
    root.add(ao);
  }

  // Optional Neon Underglow
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext('2d')!;
  const grad = gctx.createRadialGradient(64, 128, 12, 64, 128, 118);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 256);
  const underglowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 1.54, L * 1.28),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(glowCanvas),
      color: custom.underglow || '#00e5ff',
      transparent: true,
      opacity: custom.underglow && !isPolice ? 0.72 : 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.055;
  underglowMesh.visible = !!custom.underglow && !isPolice;
  root.add(underglowMesh);
  return underglowMesh;
}

// The GLB already contains its chassis, cabin and rims. Build only the dynamic game
// effects and pivots, instead of building and discarding an entire procedural vehicle.
export function createImportedRig(car: CarSpec, custom: CarCustomization): CarRig {
  const { length: L, width: W, height: H, rideHeight, wheelRadius } = car.visual;
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = rideHeight;
  root.add(chassisGroup);
  const nitroFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff, opacity: 0.92, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const exhaust = car.visual.exhaustLayout;
  const offsets = exhaust === 'center' ? [-0.12, 0.12] : [-0.46, 0.46];
  if (exhaust !== 'side') {
    for (const x of offsets) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 1.05, 8), flameMat);
      cone.position.set(x, 0.20, -L / 2 - 0.52);
      cone.rotation.x = -Math.PI / 2;
      cone.visible = false;
      nitroFlames.push(cone);
    }
  }
  return {
    root, chassisGroup, nitroFlames, wheels: [], wheelMeshes: [], headlightMeshes: [],
    headlightBeams: attachBeams(root, L / 2),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xb4c3d0, emissive: 0xd9ebff, emissiveIntensity: 0.4, roughness: 0.35,
    }),
    brakeLightMat: new THREE.MeshStandardMaterial({
      color: 0x90151b, emissive: 0xea1720, emissiveIntensity: 0.8, roughness: 0.42,
    }),
    underglowMesh: attachRoadLighting(root, W, L, custom, false),
    cockpitAnchor: new THREE.Vector3(-0.34, H * 0.72, -0.06),
    hoodAnchor: new THREE.Vector3(0, H * 0.60, L * 0.22),
    baseWheelRadius: wheelRadius, baseRideHeight: rideHeight,
  };
}

export function buildProceduralCar(
  car: CarSpec,
  custom: CarCustomization,
  options: BuildCarOptions = {}
): CarRig {
  const { length: L, width: W, height: H, wheelbase, rideHeight, wheelRadius } = car.visual;
  const bodyH = H - rideHeight;
  const halfL = L / 2;
  const halfW = W / 2;
  const isPolice = !!options.isPolice;
  const arch = car.visual.archetype;
  const isBoxy = arch === 'offroad-box-suv' || arch === 'tallboy-hatch';

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = rideHeight;
  root.add(chassisGroup);

  const bodyMat = carPaint(custom, isPolice);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.34,
    metalness: 0.62,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.12,
    metalness: 0.96,
  });

  const tintOpacity = WINDOW_TINTS[custom.windowTint ?? 1]?.opacity ?? 0.66;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x060b14,
    roughness: 0.05,
    metalness: 0.45,
    transparent: true,
    opacity: Math.max(0.76, tintOpacity),
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  });

  // 1. MULTI-CROSS-SECTION LOFTED AUTOMOTIVE BODY (with true flush glass material groups!)
  const stations = getLoftStations(arch);
  const loftGeo = buildLoftedHull(stations, L, W, bodyH, arch);
  const bodyMesh = new THREE.Mesh(loftGeo, [bodyMat, glassMat]);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisGroup.add(bodyMesh);

  // Dark recessed wheel-well arch inserts so tires look deep inside sculpted fenders
  const archMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.95 });
  const frontZ = wheelbase * 0.50;
  const rearZ = -wheelbase * 0.50;
  for (const sx of [-1, 1]) {
    for (const wz of [frontZ, rearZ]) {
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelRadius * 1.12, wheelRadius * 1.12, 0.34, 18),
        archMat
      );
      well.rotation.z = Math.PI / 2;
      well.position.set(sx * (halfW - 0.16), wheelRadius - rideHeight + 0.02, wz);
      chassisGroup.add(well);
    }
  }

  // Authentic Indian Police PCR Side Door Livery CanvasTexture (Delhi Police / Highway Patrol)
  if (isPolice) {
    const labelText = options.policeLabel || 'DELHI POLICE';
    const dCanvas = document.createElement('canvas');
    dCanvas.width = 512;
    dCanvas.height = 192;
    const dctx = dCanvas.getContext('2d')!;
    // White factory door base
    dctx.fillStyle = '#f8fafc';
    dctx.fillRect(0, 0, 512, 192);
    // Bold deep-navy lower stripe & crimson emergency upper stripe
    dctx.fillStyle = '#0f2557';
    dctx.fillRect(0, 108, 512, 54);
    dctx.fillStyle = '#dc2626';
    dctx.fillRect(0, 86, 512, 22);
    dctx.fillStyle = '#facc15';
    dctx.fillRect(0, 162, 512, 8);
    // Circular gold/navy Indian Police Crest Emblem
    dctx.beginPath();
    dctx.arc(82, 92, 42, 0, Math.PI * 2);
    dctx.fillStyle = '#0f2557';
    dctx.fill();
    dctx.lineWidth = 5;
    dctx.strokeStyle = '#facc15';
    dctx.stroke();
    dctx.fillStyle = '#facc15';
    dctx.font = '900 18px sans-serif';
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    dctx.fillText('PCR', 82, 84);
    dctx.fillStyle = '#dc2626';
    dctx.font = '900 12px sans-serif';
    dctx.fillText('112', 82, 106);
    // Bold department title
    dctx.fillStyle = '#0f2557';
    dctx.font = '900 40px sans-serif';
    dctx.textAlign = 'left';
    dctx.fillText(labelText, 140, 58);
    dctx.fillStyle = '#ffffff';
    dctx.font = '900 28px sans-serif';
    dctx.fillText('PCR · DIAL 112', 142, 136);
    // Crisp door seam line
    dctx.strokeStyle = 'rgba(15,23,42,0.22)';
    dctx.lineWidth = 3;
    dctx.beginPath();
    dctx.moveTo(265, 16);
    dctx.lineTo(265, 180);
    dctx.stroke();

    const decalTex = new THREE.CanvasTexture(dCanvas);
    decalTex.colorSpace = THREE.SRGBColorSpace;
    decalTex.anisotropy = 4;
    const decalMat = new THREE.MeshStandardMaterial({
      map: decalTex,
      roughness: 0.25,
      metalness: 0.18,
    });
    for (const sx of [-1, 1]) {
      const doorPanel = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.56, bodyH * 0.38), decalMat);
      doorPanel.position.set(sx * (halfW + 0.015), bodyH * 0.33, -0.04);
      doorPanel.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      chassisGroup.add(doorPanel);
    }

    // Rear Red/Yellow Reflective Hazard Chevron Bumper Strip
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 256;
    cCanvas.height = 48;
    const cctx = cCanvas.getContext('2d')!;
    cctx.fillStyle = '#facc15';
    cctx.fillRect(0, 0, 256, 48);
    cctx.fillStyle = '#dc2626';
    for (let x = -48; x < 304; x += 36) {
      cctx.beginPath();
      cctx.moveTo(x, 48);
      cctx.lineTo(x + 18, 0);
      cctx.lineTo(x + 36, 0);
      cctx.lineTo(x + 18, 48);
      cctx.closePath();
      cctx.fill();
    }
    const chevTex = new THREE.CanvasTexture(cCanvas);
    chevTex.colorSpace = THREE.SRGBColorSpace;
    const chevStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.88, 0.16),
      new THREE.MeshStandardMaterial({
        map: chevTex,
        emissive: 0xffffff,
        emissiveMap: chevTex,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    chevStrip.rotation.y = Math.PI;
    chevStrip.position.set(0, bodyH * 0.18, -halfL - 0.028);
    chassisGroup.add(chevStrip);

    // Heavy-Duty Matte-Black Steel Front Push Bumper / Bullbar (iconic Indian PCR!)
    const bullMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.42, metalness: 0.78 });
    for (const sx of [-0.46, 0.46]) {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.085, bodyH * 0.34, 0.12), bullMat);
      upright.position.set(sx, bodyH * 0.24, halfL + 0.12);
      chassisGroup.add(upright);
    }
    for (const by of [bodyH * 0.17, bodyH * 0.31, bodyH * 0.39]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, W * 0.82, 10), bullMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, by, halfL + 0.16);
      chassisGroup.add(rail);
    }

    // Tall Whip VHF Radio Antenna on Rear Quarter Panel
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.016, 1.38, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 })
    );
    ant.position.set(halfW * 0.68, bodyH * 0.92 + 0.66, -halfL * 0.70);
    ant.rotation.x = -0.14;
    chassisGroup.add(ant);
  }

  // Side skirts + stalk-mounted wing mirrors + door crease strips
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, wheelbase * 0.80), trimMat);
    skirt.position.set(sx * (halfW - 0.08), 0.06, 0);
    chassisGroup.add(skirt);

    // G-Wagon & Thar side running board step
    if (arch === 'offroad-box-suv') {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, wheelbase * 0.78), chromeMat);
      step.position.set(sx * (halfW + 0.02), 0.06, 0);
      chassisGroup.add(step);

      // Iconic G-Wagon fender-top amber turn signal pods!
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.22), trimMat);
      pod.position.set(sx * (halfW * 0.80), bodyH * 0.56, halfL * 0.72);
      const amber = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.04, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.5 })
      );
      amber.position.set(sx * (halfW * 0.80), bodyH * 0.57, halfL * 0.83);
      chassisGroup.add(pod, amber);
    }

    // Stalk-mounted aerodynamic mirrors
    const mirrorZ = isBoxy ? wheelbase * 0.24 : wheelbase * 0.22;
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), trimMat);
    stalk.position.set(sx * (halfW * 0.90), bodyH * 0.54, mirrorZ);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.095, 0.13), bodyMat);
    cap.position.set(sx * (halfW * 0.99), bodyH * 0.56, mirrorZ - 0.02);
    chassisGroup.add(stalk, cap);
  }

  // Aggressive carbon front splitter & rear finned diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.05, 0.30), trimMat);
  splitter.position.set(0, 0.05, halfL - 0.06);
  chassisGroup.add(splitter);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.18, 0.24), trimMat);
  diffuser.position.set(0, 0.13, -halfL + 0.06);
  chassisGroup.add(diffuser);
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.28), trimMat);
    fin.position.set(i * (W * 0.14), 0.12, -halfL + 0.05);
    chassisGroup.add(fin);
  }

  // Glass greenhouse is now baked directly into buildLoftedHull material group 1 (zero clipping, FrontSide clear from 1st-person!)

  // Brand-inspired Front Grilles
  const grilleY = arch.includes('suv') ? bodyH * 0.34 : bodyH * 0.22;
  if (car.visual.grilleStyle === 'kidney') {
    for (const sx of [-1, 1]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.05), chromeMat);
      frame.position.set(sx * 0.22, grilleY, halfL - 0.02);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.06), trimMat);
      inner.position.set(sx * 0.22, grilleY, halfL - 0.015);
      chassisGroup.add(frame, inner);
    }
  } else if (car.visual.grilleStyle === 'seven-slot') {
    for (let i = -3; i <= 3; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.06), trimMat);
      slot.position.set(i * 0.12, grilleY, halfL - 0.01);
      chassisGroup.add(slot);
    }
  } else if (car.visual.grilleStyle === 'horseshoe') {
    const hs = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.045, 10, 22, Math.PI * 1.4),
      chromeMat
    );
    hs.position.set(0, grilleY, halfL - 0.02);
    hs.rotation.z = Math.PI * 0.8;
    chassisGroup.add(hs);
  } else {
    const gr = new THREE.Mesh(new THREE.BoxGeometry(W * 0.56, 0.18, 0.06), trimMat);
    gr.position.set(0, grilleY, halfL - 0.02);
    chassisGroup.add(gr);
  }

  // Headlights (crisp bloom-ready emissive LEDs!)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
    roughness: 0.08,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  const hlY = arch.includes('suv') || arch === 'tallboy-hatch' ? bodyH * 0.36 : bodyH * 0.28;
  for (const sx of [-1, 1]) {
    if (car.visual.headlightStyle === 'round-halo') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 22), headlightMat);
      ring.position.set(sx * (halfW * 0.62), hlY, halfL + 0.005);
      chassisGroup.add(ring);
      headlightMeshes.push(ring);
    } else {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.075, 0.07), headlightMat);
      bar.position.set(sx * (halfW * 0.60), hlY, halfL - 0.01);
      bar.rotation.y = sx * 0.22;
      chassisGroup.add(bar);
      headlightMeshes.push(bar);
    }
  }

  // Ground Headlight Beam Cones (active during night / sunset / monsoon / fog)
  const headlightBeams = attachBeams(root, halfL);

  // Glowing Rear Taillights / Brake Bar
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e2d,
    emissiveIntensity: 1.45,
    roughness: 0.16,
  });
  const tlY = isBoxy ? bodyH * 0.36 : bodyH * 0.34;
  if (arch === 'tallboy-hatch') {
    // Classic vertical rear pillar tail lamps for Wagon-R!
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.06), brakeLightMat);
      tl.position.set(sx * (halfW * 0.78), bodyH * 0.64, -halfL + 0.03);
      chassisGroup.add(tl);
    }
  } else {
    for (const sx of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.085, 0.06), brakeLightMat);
      tl.position.set(sx * (halfW * 0.58), tlY, -halfL + 0.005);
      chassisGroup.add(tl);
    }
    if (!arch.includes('box')) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.032, 0.05), brakeLightMat);
      bar.position.set(0, tlY, -halfL);
      chassisGroup.add(bar);
    }
  }

  // Full-Size Rear Spare Wheel w/ Body-Color Cover (G-Wagon 63 & Thar 4x4!)
  if (car.visual.spareTire && !isPolice) {
    const spare = buildWheel(wheelRadius * 0.88, custom.rimStyle, car.visual.caliperColor);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, bodyH * 0.44, -halfL - 0.18);
    chassisGroup.add(spare);
    // Hard cover ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius * 0.82, 0.04, 10, 24),
      chromeMat
    );
    ring.position.set(0, bodyH * 0.44, -halfL - 0.30);
    chassisGroup.add(ring);
  }

  // Rear Spoiler
  const deckY = isBoxy ? bodyH * 0.96 : arch === 'hatchback' ? bodyH * 0.92 : bodyH * 0.50;
  const spoiler = buildSpoiler(isPolice ? 0 : custom.spoilerStyle, W, deckY, -halfL + 0.04, bodyMat);
  if (spoiler) chassisGroup.add(spoiler);

  // Exhaust tips + Animated Bloom NOS Flames
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const nitroFlames: THREE.Mesh[] = [];
  const pipeOffsets =
    car.visual.exhaustLayout === 'quad'
      ? [-0.50, -0.36, 0.36, 0.50]
      : car.visual.exhaustLayout === 'center'
        ? [-0.12, 0.12]
        : [-0.46, 0.46];

  for (const ox of pipeOffsets) {
    const isSide = car.visual.exhaustLayout === 'side';
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), chromeMat);
    if (isSide) {
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(Math.sign(ox) * (halfW + 0.04), 0.11, -0.22);
    } else {
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ox, 0.12, -halfL - 0.04);
    }
    chassisGroup.add(pipe);

    if (!isSide) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 1.05, 10), flameMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(ox, 0.12, -halfL - 0.58);
      cone.visible = false;
      chassisGroup.add(cone);
      nitroFlames.push(cone);
    }
  }

  // Crisp Indian RTO License Plates (subtle emissive readability at night!)
  const plateTex = makePlateTexture(
    isPolice ? 'IND' : custom.plateState,
    isPolice ? 'POLICE' : custom.plateNumber,
    isPolice
  );
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: 0xffffff,
    emissiveMap: plateTex,
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
  frontPlate.position.set(0, 0.18, halfL + 0.02);
  chassisGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, isBoxy ? 0.28 : 0.22, -halfL - 0.02);
  chassisGroup.add(rearPlate);

  // Soft Contact AO Shadow directly underneath every car (grounds it visually!)
  const underglowMesh = attachRoadLighting(root, W, L, custom, isPolice);

  // 3D Interior Cockpit (Visible in 1st-Person Driver Camera!)
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x0c111a, roughness: 0.78, metalness: 0.12 });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(W * 0.72, bodyH * 0.12, 0.42), interiorMat);
  dash.position.set(0, bodyH * 0.48, isBoxy ? L * 0.18 : L * 0.15);
  chassisGroup.add(dash);

  // Illuminated digital infotainment + gauge cluster strip inside cockpit
  const screenStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
  );
  screenStrip.position.set(-0.08, bodyH * 0.535, (isBoxy ? L * 0.18 : L * 0.15) - 0.215);
  screenStrip.rotation.y = Math.PI;
  chassisGroup.add(screenStrip);

  // Animated 3D Leather Steering Wheel (Right-Hand Drive — authentic India!)
  const steeringWheelMesh = new THREE.Group();
  const swRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.020, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.22 })
  );
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.036, 14), chromeMat);
  swHub.rotation.x = Math.PI / 2;
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.020), chromeMat);
  const swSpokeLow = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.020), chromeMat);
  swSpokeLow.position.y = -0.07;
  steeringWheelMesh.add(swRim, swHub, swSpoke, swSpokeLow);
  steeringWheelMesh.position.set(-0.24, bodyH * 0.53, (isBoxy ? L * 0.13 : L * 0.09));
  steeringWheelMesh.rotation.x = -0.26;
  chassisGroup.add(steeringWheelMesh);

  // Police Roof Lightbar (Full-width alternating Red / White / Blue LED Bar + PA Speaker Horn!)
  let beaconGroup: THREE.Group | undefined;
  let beaconRedMat: THREE.MeshBasicMaterial | undefined;
  let beaconBlueMat: THREE.MeshBasicMaterial | undefined;
  if (isPolice) {
    beaconGroup = new THREE.Group();
    beaconGroup.position.set(0, bodyH + 0.08, 0.02);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.28), trimMat);
    beaconGroup.add(base);
    beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    beaconBlueMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), beaconRedMat);
    redPod.position.set(-0.42, 0.09, 0);
    const centerBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.22), whiteMat);
    centerBar.position.set(0, 0.08, 0);
    const paSpeaker = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, 0.18, 12), trimMat);
    paSpeaker.rotation.x = Math.PI / 2;
    paSpeaker.position.set(0, 0.18, 0.08);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), beaconBlueMat);
    bluePod.position.set(0.42, 0.09, 0);
    beaconGroup.add(redPod, centerBar, paSpeaker, bluePod);
    chassisGroup.add(beaconGroup);
  }

  // 4 Articulated High-Detail Wheels
  const wheelX = halfW - 0.10;
  const positions: [number, number, number][] = [
    [-wheelX, wheelRadius, frontZ],
    [wheelX, wheelRadius, frontZ],
    [-wheelX, wheelRadius, rearZ],
    [wheelX, wheelRadius, rearZ],
  ];
  const wheels: THREE.Group[] = [];
  const wheelMeshes: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(positions[i][0], positions[i][1], positions[i][2]);
    const spin = buildWheel(wheelRadius, custom.rimStyle, car.visual.caliperColor);
    if (i % 2 === 0) spin.rotation.y = Math.PI;
    pivot.add(spin);
    root.add(pivot);
    wheels.push(pivot);
    wheelMeshes.push(spin);
  }

  return {
    root,
    chassisGroup,
    wheels,
    wheelMeshes,
    headlightMeshes,
    headlightBeams,
    brakeLightMat,
    headlightMat,
    nitroFlames,
    underglowMesh,
    steeringWheelMesh,
    beaconGroup,
    beaconRedMat,
    beaconBlueMat,
    cockpitAnchor: new THREE.Vector3(-0.34, H * 0.72, -0.06),
    hoodAnchor: new THREE.Vector3(0, H * 0.60, halfL * 0.44),
    baseWheelRadius: wheelRadius,
    baseRideHeight: rideHeight,
  };
}
