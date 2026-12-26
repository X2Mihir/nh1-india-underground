import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CarSpec } from '../../data/cars';
import type { CarCustomization } from '../../data/upgrades';
import { buildProceduralCar, type BuildCarOptions, type CarRig } from './CarMeshBuilder';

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
  const baseRig = buildProceduralCar(car, custom, options);
  if (options.isPolice) return baseRig;

  const manifest = await getManifest();
  const modelList = new Set(manifest.models ?? []);
  const aliasUrl = manifest.aliases?.[car.id];
  const url = aliasUrl || (modelList.has(car.id) ? car.visual.glbPath : null);
  if (!url) return baseRig;

  try {
    const template = await getTemplate(url);

    const cloned = template.clone(true);

    // Orient Ferrari GLB (faces -Z in source -> rotate Y by PI to face +Z forward!)
    if (url.includes('ferrari_458')) {
      cloned.rotation.y = Math.PI;
    }

    // Scale precisely to match the car's physical length and sit flush on y=0 road deck
    const box = new THREE.Box3().setFromObject(cloned, true);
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

    // Bind real materials (preserve carbon fiber, leather, brakes, glass, tires!)
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const mName = (mat?.name || '').toLowerCase();
        const oName = (mesh.name || '').toLowerCase();

        if (mName.includes('body_color') || oName === 'body' || mName.includes('paint')) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            color: custom.paintColor,
            metalness: custom.paintFinish === 'matte' ? 0.25 : 0.72,
            roughness: custom.paintFinish === 'matte' ? 0.62 : 0.12,
            clearcoat: custom.paintFinish === 'matte' ? 0.1 : 1.0,
            clearcoatRoughness: 0.04,
            envMapIntensity: 1.55,
          });
        } else if (mName.includes('glass_gray') || mName.includes('glass')) {
          mesh.material = new THREE.MeshPhysicalMaterial({
            color: 0x050912,
            roughness: 0.04,
            metalness: 0.25,
            transparent: true,
            opacity: 0.56,
            clearcoat: 1.0,
            envMapIntensity: 1.85,
          });
        } else if (mName.includes('taillight') || oName.includes('lights_red')) {
          mesh.material = baseRig.brakeLightMat;
        } else if (mName.includes('projector') || oName === 'lights') {
          mesh.material = baseRig.headlightMat;
        }
      }
    });

    // Replace procedural body & procedural wheels with real GLB geometry
    const realFL = cloned.getObjectByName('wheel_fl');
    const realFR = cloned.getObjectByName('wheel_fr');
    const realRL = cloned.getObjectByName('wheel_rl');
    const realRR = cloned.getObjectByName('wheel_rr');
    const realSW = cloned.getObjectByName('steering_wheel');

    baseRig.chassisGroup.clear();
    baseRig.chassisGroup.add(cloned);

    if (realFL && realFR && realRL && realRR) {
      // Hide procedural duplicate wheels since real high-poly wheels are baked inside the GLB!
      for (const pw of baseRig.wheels) pw.visible = false;
      const wrap = (node: THREE.Object3D): THREE.Group => {
        node.rotation.order = 'YXZ';
        return node as THREE.Group;
      };
      baseRig.wheels = [wrap(realFL), wrap(realFR), wrap(realRL), wrap(realRR)];
      // Steering and axle spin must not overwrite each other's rotation.
      baseRig.wheelMeshes = baseRig.wheels.map((pivot) => {
        const axle = new THREE.Group();
        axle.add(...pivot.children);
        pivot.add(axle);
        return axle;
      });
    }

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
    return baseRig;
  } catch (err) {
    console.warn('GLB vehicle fallback:', url, err);
    return baseRig;
  }
}
