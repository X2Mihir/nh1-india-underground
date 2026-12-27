import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CarSpec } from '../../data/cars';
import type { CarCustomization } from '../../data/upgrades';
import { buildProceduralCar, carPaint, createImportedRig, type BuildCarOptions, type CarRig } from './CarMeshBuilder';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

// Share simultaneous player and showroom requests. Bound decoded models on phones.
const templates = new Map<string, Promise<THREE.Group>>();

function getTemplate(url: string): Promise<THREE.Group> {
  const cached = templates.get(url);
  if (cached) {
    templates.delete(url);
    templates.set(url, cached);
    return cached;
  }
  const pending = gltfLoader.loadAsync(url).then((asset) => asset.scene);
  templates.set(url, pending);
  pending.catch(() => {
    if (templates.get(url) === pending) templates.delete(url);
  });
  if (templates.size > 4) {
    const oldest = templates.keys().next().value;
    if (oldest) templates.delete(oldest);
  }
  return pending;
}

interface ManifestData {
  models?: string[];
  aliases?: Record<string, string>;
}

let manifestData: ManifestData | null = null;
let manifestLoading: Promise<ManifestData> | null = null;

/**
 * Fetches `./models/cars/manifest.json` ONCE so we never trigger failing HEAD
 * requests or console ERR_ABORTED warnings for cars without external .glb files.
 */
async function getManifest(): Promise<ManifestData> {
  if (manifestData) return manifestData;
  if (!manifestLoading) {
    manifestLoading = fetch('./models/cars/manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : { models: [], aliases: {} }))
      .then((json: ManifestData) => {
        manifestData = json;
        return json;
      })
      .catch(() => {
        manifestData = { models: [], aliases: {} };
        return manifestData;
      });
  }
  return manifestLoading;
}

/**
 * Loads a photorealistic Draco-compressed .glb vehicle model listed in
 * `public/models/cars/manifest.json` (preserving real rotating wheels,
 * interior steering wheel, carbon fiber, leather, glass & headlights!).
 * Falls back cleanly to our sculpted lofted CarMeshBuilder for other cars.
 */
export async function loadVehicleRig(
  car: CarSpec,
  custom: CarCustomization,
  options: BuildCarOptions = {}
): Promise<CarRig> {
  const fallback = () => buildProceduralCar(car, custom, options);
  if (options.isPolice) return fallback();

  const manifest = await getManifest();
  const aliasUrl = manifest.aliases?.[car.id];
  const url = aliasUrl || (manifest.models?.includes(car.id) ? car.visual.glbPath : null);
  if (!url) return fallback();

  try {
    const template = await getTemplate(url);

    const cloned = template.clone(true);
    const realFL = cloned.getObjectByName('wheel_fl');
    const realFR = cloned.getObjectByName('wheel_fr');
    const realRL = cloned.getObjectByName('wheel_rl');
    const realRR = cloned.getObjectByName('wheel_rr');
    const realSW = cloned.getObjectByName('steering_wheel');
    if (!realFL || !realFR || !realRL || !realRR) {
      throw new Error('Missing wheel pivot in ' + car.id);
    }
    const baseRig = createImportedRig(car, custom);

    // Scale precisely to match the car's physical length and sit flush on y=0 road deck
    const box = new THREE.Box3().setFromObject(cloned);
    const size = box.getSize(new THREE.Vector3());
    const maxHoriz = Math.max(size.x, size.z, 0.1);
    const scale = car.visual.length / maxHoriz;
    cloned.scale.multiplyScalar(scale);

    const scaledBox = box.clone();
    scaledBox.min.multiplyScalar(scale);
    scaledBox.max.multiplyScalar(scale);
    const center = scaledBox.getCenter(new THREE.Vector3());
    cloned.position.x -= center.x;
    cloned.position.z -= center.z;
    cloned.position.y -= scaledBox.min.y + baseRig.baseRideHeight;

    const paint = carPaint(custom);
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const mName = (mat?.name || '').toLowerCase();
        const oName = (mesh.name || '').toLowerCase();

        if (mName.includes('paint') || mName.includes('body_color') || oName === 'body') {
          mesh.material = paint;
        } else if (mName.includes('taillight') || oName.includes('lights_red')) {
          mesh.material = baseRig.brakeLightMat;
        } else if (mName === 'headlamp' || mName.includes('projector') || oName === 'lights') {
          mesh.material = baseRig.headlightMat;
        }
      }
    });

    baseRig.chassisGroup.add(cloned);
    baseRig.wheels = [realFL, realFR, realRL, realRR] as THREE.Group[];
    // Give steering and axle spin separate transforms.
    baseRig.wheelMeshes = baseRig.wheels.map((pivot) => {
      pivot.rotation.order = 'YXZ';
      const axle = new THREE.Group();
      axle.add(...pivot.children);
      pivot.add(axle);
      return axle;
    });

    if (realSW) {
      baseRig.steeringWheelMesh = realSW as THREE.Group;
    }

    // Re-attach bloom-ready NOS exhaust flames cleanly at rear of real model
    const rearHalf = car.visual.length * 0.5;
    for (const fl of baseRig.nitroFlames) {
      fl.position.set(fl.position.x, 0.20, -rearHalf - 0.52);
      baseRig.chassisGroup.add(fl);
    }

    // Expose successful, fully decoded loads to the Android instrumentation test.
    performance.clearMarks('car-ready:' + car.id);
    performance.mark('car-ready:' + car.id);
    baseRig.dispose = () => {

      // Only release per-vehicle materials and effects. Mesh data is shared with the template.
      for (const mat of [paint, baseRig.headlightMat, baseRig.brakeLightMat]) mat.dispose();
      (baseRig.underglowMesh.material as THREE.MeshBasicMaterial).map?.dispose();
      for (const item of [...baseRig.headlightBeams, ...baseRig.nitroFlames, baseRig.underglowMesh]) {
        item.geometry.dispose();
        (item.material as THREE.Material).dispose();
      }
    };
    return baseRig;
  } catch (err) {
    console.warn('GLB vehicle fallback:', url, err);
    return fallback();
  }
}
