import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CarSpec } from '../../data/cars';
import type { CarCustomization } from '../../data/upgrades';
import { buildProceduralCar, type BuildCarOptions, type CarRig } from './CarMeshBuilder';

const gltfLoader = new GLTFLoader();
const sceneCache = new Map<string, THREE.Group>();
let manifestModels: Set<string> | null = null;
let manifestLoading: Promise<Set<string>> | null = null;

/**
 * Fetches `./models/cars/manifest.json` ONCE so we never trigger failing HEAD
 * requests or console ERR_ABORTED warnings for cars without external .glb files.
 */
async function getAvailableModels(): Promise<Set<string>> {
  if (manifestModels) return manifestModels;
  if (!manifestLoading) {
    manifestLoading = fetch('./models/cars/manifest.json')
      .then((res) => (res.ok ? res.json() : { models: [] }))
      .then((json: { models?: string[] }) => {
        const set = new Set<string>(json.models ?? []);
        manifestModels = set;
        return set;
      })
      .catch(() => {
        manifestModels = new Set();
        return manifestModels;
      });
  }
  return manifestLoading;
}

/**
 * Loads an optional Google-Colab-baked high-detail .glb car model if listed in
 * `public/models/cars/manifest.json`, seamlessly falling back to our sculpted
 * multi-section lofted PBR CarMeshBuilder with zero console errors.
 */
export async function loadVehicleRig(
  car: CarSpec,
  custom: CarCustomization,
  options: BuildCarOptions = {}
): Promise<CarRig> {
  const baseRig = buildProceduralCar(car, custom, options);
  if (options.isPolice) return baseRig;

  const models = await getAvailableModels();
  if (!models.has(car.id)) {
    return baseRig;
  }

  const url = car.visual.glbPath;
  try {
    let template = sceneCache.get(url);
    if (!template) {
      const gltf = await gltfLoader.loadAsync(url);
      template = gltf.scene;
      sceneCache.set(url, template);
    }

    const cloned = template.clone(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const size = box.getSize(new THREE.Vector3());
    const scale = car.visual.length / Math.max(0.1, size.z);
    cloned.scale.setScalar(scale);
    const scaledBox = new THREE.Box3().setFromObject(cloned);
    cloned.position.y = -scaledBox.min.y - baseRig.baseRideHeight;

    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const name = (mat?.name || mesh.name || '').toLowerCase();
        if (name.includes('body') || name.includes('paint')) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            color: custom.paintColor,
            metalness: custom.paintFinish === 'matte' ? 0.25 : 0.78,
            roughness: custom.paintFinish === 'matte' ? 0.65 : 0.16,
            clearcoat: custom.paintFinish === 'matte' ? 0.12 : 1.0,
            clearcoatRoughness: 0.05,
            envMapIntensity: 1.4,
          });
        } else if (name.includes('glass')) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            color: 0x060b14,
            roughness: 0.05,
            metalness: 0.45,
            transparent: true,
            opacity: 0.82,
            clearcoat: 1.0,
          });
        }
      }
    });

    baseRig.chassisGroup.clear();
    baseRig.chassisGroup.add(cloned);
    return baseRig;
  } catch {
    return baseRig;
  }
}
