import { phone, phoneQuality, pixelRatio } from './renderBudget';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CAR_BY_ID, CARS } from '../data/cars';
import type { GameEvent } from '../data/events';
import { BIOME_META, getNearestLocation, LOCATION_BY_ID, type WeatherId } from '../data/locations';
import { computeEffectiveStats } from '../data/upgrades';
import { INITIAL_HUD, useGameStore, type GraphicsQuality, type LiveHUDData } from '../state/gameStore';
import { AudioEngine } from './audio/AudioEngine';
import { hapticTap } from './input/HapticsBridge';
import { InputManager } from './input/InputManager';
import { PoliceSystem } from './sim/PoliceSystem';
import { TrafficAndRacers } from './sim/TrafficAndRacers';
import { VehiclePhysics } from './sim/VehiclePhysics';
import type { CarRig } from './vehicles/CarMeshBuilder';
import { loadVehicleRig } from './vehicles/VehicleModelLoader';
import { VFXSystem } from './vfx/VFXSystem';
import { WeatherSystem } from './weather/WeatherSystem';
import { ROAD_DECK_OFFSET, RoadNetwork } from './world/RoadNetwork';
import { WorldBuilder } from './world/WorldBuilder';

const STUDIO_ORIGIN = new THREE.Vector3(0, -240, 0);

const QUALITY_CONFIG: Record<
  GraphicsQuality,
  { dpr: number; shadow: number; particles: number; traffic: number; bloom: boolean }
> = {
  low: { dpr: 0.85, shadow: 0, particles: 0.3, traffic: 6, bloom: false },
  medium: { dpr: 1.25, shadow: 1024, particles: 0.6, traffic: 10, bloom: true },
  high: { dpr: 1.75, shadow: 2048, particles: 0.9, traffic: 14, bloom: true },
  ultra: { dpr: 2.5, shadow: 2048, particles: 1.0, traffic: 18, bloom: true },
};

interface ActiveEventState {
  event: GameEvent;
  route: THREE.Vector3[];
  checkpointIdx: number;
  driftScore: number;
  peakSpeed: number;
  elapsed: number;
}

export class GameEngine {
  private renderer: THREE.WebGLRenderer;
  private composer?: EffectComposer;
  private targetFps = 60;
  private activeQuality: GraphicsQuality = 'high';
  private nextFrame = 0;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private carFillLight: THREE.PointLight;
  private roads: RoadNetwork;
  private world: WorldBuilder;
  private weather: WeatherSystem;
  private physics = new VehiclePhysics();
  private traffic: TrafficAndRacers;
  private police: PoliceSystem;
  private vfx = new VFXSystem();
  private audio = new AudioEngine();
  public readonly input = new InputManager();

  // Dedicated Underground Studio Showroom (Title & Garage)
  private studioGroup = new THREE.Group();
  private studioRig: CarRig | null = null;
  private studioLoadedKey = '';
  private previewCarId: string | null = null;
  private garageAngle = 0.68;

  private playerRig: CarRig | null = null;
  private loadedCarKey = '';
  private checkpointBeacon: THREE.Mesh;
  private activeEvent: ActiveEventState | null = null;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private toastText: string | null = null;
  private toastColor = '#f5b301';
  private toastTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private dynamicDprScale = 1.0;
  private scalerTimer = 0;
  private targetBaseDpr = 1.75;
  private distAccumM = 0;
  private weatherTimer = 45 + Math.random() * 35;
  private activeWeatherId: WeatherId = 'sunset';
  private smokeTimer = 0;

  private cleanupInput: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private onHUDUpdate: (data: LiveHUDData) => void;
  private lastHUD: LiveHUDData = { ...INITIAL_HUD };
  private disposed = false;

  constructor(private container: HTMLElement, onHUDUpdate: (data: LiveHUDData) => void) {
    this.onHUDUpdate = onHUDUpdate;

    const w = container.clientWidth || 844;
    const h = Math.max(1, container.clientHeight || 390);

    this.renderer = new THREE.WebGLRenderer({
      // Use MSAA on the direct render path so curved body edges stay smooth.
      antialias: true,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !phone;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 3600);

    // World Lighting
    this.hemiLight = new THREE.HemisphereLight(0xfdba74, 0x1e293b, 0.92);
    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 2.75);
    this.sunLight.castShadow = !phone;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const sc = 85;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.carFillLight = new THREE.PointLight(0xdbeafe, 0, 20);
    this.scene.add(this.hemiLight, this.sunLight, this.sunLight.target, this.carFillLight);

    // Build Underground Automotive Studio Showroom
    this.buildStudioShowroom();

    // Open World + Roads + Weather + Traffic + Police + VFX
    this.roads = new RoadNetwork();
    this.world = new WorldBuilder(this.roads, phone);
    this.scene.add(this.world.root);

    this.weather = new WeatherSystem(
      this.scene,
      this.renderer,
      this.sunLight,
      this.hemiLight,
      this.roads.roadMaterial
    );

    this.traffic = new TrafficAndRacers(this.roads);
    this.scene.add(this.traffic.root);

    this.police = new PoliceSystem(this.roads);
    this.scene.add(this.police.root);

    this.scene.add(this.vfx.root);

    this.checkpointBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(7.5, 7.5, 95, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf5b301,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.checkpointBeacon.visible = false;
    this.scene.add(this.checkpointBeacon);

    this.applyQualityPreset(useGameStore.getState().settings.graphicsQuality);
    this.teleportToCity('delhi');
    this.syncPlayerCar(true);
    this.syncStudioCar();

    this.cleanupInput = this.input.attach((code) => this.handleShortcut(code));
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    const unlock = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private buildStudioShowroom(): void {
    this.studioGroup.position.copy(STUDIO_ORIGIN);

    // Sleek glossy dark slate showroom floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(36, 48),
      new THREE.MeshPhysicalMaterial({
        color: 0x0b101d,
        roughness: 0.16,
        metalness: 0.65,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.studioGroup.add(floor);

    // Raised brushed-steel rotating turntable platform
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 4.05, 0.18, 48),
      new THREE.MeshStandardMaterial({ color: 0x161f33, roughness: 0.24, metalness: 0.85 })
    );
    platform.position.y = 0.09;
    this.studioGroup.add(platform);

    // Glowing gold & cyan outer halo rings around turntable
    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.96, 0.032, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0xc89b3c })
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.18;
    this.studioGroup.add(goldRing);

    const cyanRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.26, 0.025, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    cyanRing.rotation.x = Math.PI / 2;
    cyanRing.position.y = 0.04;
    this.studioGroup.add(cyanRing);

    // Curved dark studio cyclorama backdrop wall
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(18, 18, 14, 36, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x0a0f1c, roughness: 0.85, side: THREE.BackSide })
    );
    wall.position.y = 7;
    this.studioGroup.add(wall);

    // Overhead automotive LED softbox strips (reflected sharply in car clearcoat!)
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    for (const ox of [-2.4, 0, 2.4]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 9.5), stripMat);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(ox, 5.2, 0);
      this.studioGroup.add(strip);
    }

    // 3-Point Automotive Studio Lighting Rig (bright crisp showcase lighting!)
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.6);
    keyLight.position.set(8, 10, 9);
    const fillLight = new THREE.PointLight(0x7dd3fc, 3.4, 28);
    fillLight.position.set(-7, 3.5, 5);
    const rimLight = new THREE.PointLight(0xfde68a, 3.2, 28);
    rimLight.position.set(6, 3.2, -7);
    const ambient = new THREE.AmbientLight(0x475569, 1.25);
    this.studioGroup.add(keyLight, fillLight, rimLight, ambient);

    this.scene.add(this.studioGroup);
  }

  public setPreviewCar(carId: string | null): void {
    this.previewCarId = carId;
    this.syncStudioCar();
  }

  public rotateGarage(deltaX: number): void {
    this.garageAngle -= deltaX * 0.008;
  }

  public exitEvent(): void {
    this.activeEvent = null;
    this.traffic.clearRacers();
    this.checkpointBeacon.visible = false;
    this.showToast('RETURNED TO FREE ROAM', '#38bdf8');
  }

  private handleShortcut(code: string): void {
    const st = useGameStore.getState();
    if (code === 'KeyC') {
      const modes = ['3rd', '1st', '2nd', 'hood'] as const;
      const cur =
        st.settings.cameraMode === ('chase' as unknown)
          ? '3rd'
          : st.settings.cameraMode === ('cockpit' as unknown)
            ? '1st'
            : st.settings.cameraMode;
      const idx = modes.indexOf(cur);
      st.updateSettings({ cameraMode: modes[(idx + 1) % modes.length] });
    } else if (code === 'KeyR' && st.screen === 'drive') {
      this.resetCarOnRoad();
    } else if (code === 'KeyM') {
      st.setScreen(st.screen === 'map' ? 'drive' : 'map');
    } else if (code === 'KeyG') {
      st.setScreen(st.screen === 'garage' ? 'drive' : 'garage');
    } else if (code === 'KeyP' && st.screen === 'drive') {
      this.triggerQuickPursuit();
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || 844;
    const h = Math.max(1, this.container.clientHeight || 390);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.resizeBuffer(w, h);
  }

  private resizeBuffer(w: number, h: number): void {
    const preset = this.activeQuality;
    const quality = phone ? phoneQuality(preset) : QUALITY_CONFIG[preset];
    const dpr = Math.min(window.devicePixelRatio || 1, quality.dpr);
    this.targetBaseDpr = phone ? pixelRatio(w, h, dpr, phoneQuality(preset).pixels) : dpr;
    const ratio = this.targetBaseDpr * this.dynamicDprScale;
    this.renderer.setDrawingBufferSize(w, h, ratio);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(w, h);
  }

  private releaseEffects(): void {
    this.composer?.passes.forEach((pass) => pass.dispose());
    this.composer?.dispose();
    this.composer = undefined;
  }

  public applyQualityPreset(q: GraphicsQuality): void {
    if (!QUALITY_CONFIG[q]) q = phone ? 'medium' : 'high';
    this.activeQuality = q;
    const cfg = phone ? phoneQuality(q) : QUALITY_CONFIG[q];
    this.targetFps = phone ? phoneQuality(q).fps : 60;
    this.renderer.domElement.dataset.quality = q;
    this.renderer.domElement.dataset.targetFps = String(this.targetFps);
    this.nextFrame = 0;
    this.dynamicDprScale = 1;
    if (!cfg.bloom) this.releaseEffects();
    this.handleResize();
    if (cfg.bloom && !this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(this.renderer.getDrawingBufferSize(new THREE.Vector2()), 0.18, 0.32, 1.12));
      this.composer.addPass(new OutputPass());
    }
    this.renderer.shadowMap.enabled = cfg.shadow > 0;
    this.sunLight.castShadow = cfg.shadow > 0;
    this.sunLight.shadow.map?.dispose();
    this.sunLight.shadow.map = null;
    if (cfg.shadow) this.sunLight.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    this.traffic.setTrafficDensity(cfg.traffic);
  }

  public async syncPlayerCar(force = false): Promise<void> {
    const st = useGameStore.getState();
    const car = CAR_BY_ID[st.selectedCarId] ?? CARS[0];
    const cfg = st.getCarConfig(car.id);
    const key = `${car.id}:${JSON.stringify(cfg.customization)}`;
    if (!force && key === this.loadedCarKey) return;
    this.loadedCarKey = key;

    const rig = await loadVehicleRig(car, cfg.customization);
    if (this.disposed || this.loadedCarKey !== key) {
      rig.dispose?.();
      return;
    }
    this.playerRig?.dispose?.();
    if (this.playerRig) this.scene.remove(this.playerRig.root);
    this.playerRig = rig;
    rig.root.position.set(this.physics.x, this.physics.y, this.physics.z);
    rig.root.rotation.y = this.physics.heading;
    this.scene.add(rig.root);
    this.syncStudioCar();
  }

  private async syncStudioCar(force = false): Promise<void> {
    const st = useGameStore.getState();
    const carId = this.previewCarId ?? st.selectedCarId;
    const car = CAR_BY_ID[carId] ?? CARS[0];
    const cfg = st.getCarConfig(car.id);
    const key = `${car.id}:${JSON.stringify(cfg.customization)}`;
    if (!force && key === this.studioLoadedKey) return;
    this.studioLoadedKey = key;

    const rig = await loadVehicleRig(car, cfg.customization);
    if (this.disposed || this.studioLoadedKey !== key) {
      rig.dispose?.();
      return;
    }
    this.studioRig?.dispose?.();
    if (this.studioRig) this.studioGroup.remove(this.studioRig.root);
    this.studioRig = rig;
    rig.root.position.set(0, 0.18, 0);
    rig.root.rotation.set(0, 0, 0);
    for (const b of rig.headlightBeams) b.visible = false;
    this.studioGroup.add(rig.root);
  }

  public revCurrentCar(): void {
    const st = useGameStore.getState();
    const car = CAR_BY_ID[this.previewCarId ?? st.selectedCarId] ?? CARS[0];
    this.audio.revBurst(car.engineType);
    hapticTap(st.settings.hapticsEnabled, false);
  }

  public setWeatherOverride(w: 'auto' | WeatherId): void {
    useGameStore.getState().updateSettings({ weatherOverride: w });
    if (w !== 'auto') {
      this.weather.setWeather(w);
      this.showToast(`WEATHER: ${w.toUpperCase()}`, '#38bdf8');
    } else {
      const loc = getNearestLocation(this.physics.x, this.physics.z);
      this.weather.setWeather(loc.defaultWeather);
      this.showToast(`WEATHER: AUTO (${loc.name.toUpperCase()})`, '#4ade80');
    }
  }

  private pickRandomWeatherForLocation(loc: { biome: string; defaultWeather: WeatherId }): WeatherId {
    const byBiome: Record<string, WeatherId[]> = {
      himalayas: ['snow', 'fog', 'sunny', 'night', 'sunset'],
      plains: ['sunny', 'sunset', 'night', 'monsoon', 'fog'],
      deccan: ['dust', 'sunny', 'sunset', 'night', 'monsoon'],
      ghats: ['monsoon', 'fog', 'sunset', 'night', 'sunny'],
      coastal: ['sunset', 'night', 'monsoon', 'sunny'],
    };
    const pool = (byBiome[loc.biome] ?? ['sunny', 'sunset', 'night', 'monsoon']).filter(
      (w) => w !== this.activeWeatherId
    );
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? loc.defaultWeather;
    this.activeWeatherId = chosen;
    return chosen;
  }

  public teleportToCity(cityId: string): void {
    const loc = LOCATION_BY_ID[cityId] ?? LOCATION_BY_ID.delhi;
    const hit = this.roads.nearestRoadPoint(loc.x, loc.z, 320);
    const sx = hit ? hit.sample.x : loc.x;
    const sy = hit ? hit.sample.y + ROAD_DECK_OFFSET + 0.04 : Math.max(6, loc.elevationHint);
    const sz = hit ? hit.sample.z : loc.z;
    const heading = hit ? Math.atan2(hit.sample.tx, hit.sample.tz) : Math.PI;
    this.physics.spawn(sx, sy, sz, heading);
    if (this.playerRig) {
      this.playerRig.root.position.set(sx, sy, sz);
      this.playerRig.root.rotation.set(0, heading, 0);
    }
    // Always randomized automatically by the game (never user-controlled)
    const nextW = this.pickRandomWeatherForLocation(loc);
    this.weather.applyImmediate(nextW);
    this.weatherTimer = 45 + Math.random() * 35;
    this.showToast(`${loc.name.toUpperCase()} — ${nextW.toUpperCase()}`, loc.color);
  }

  public resetCarOnRoad(): void {
    const hit = this.roads.nearestRoadPoint(this.physics.x, this.physics.z, 320);
    if (hit) {
      this.physics.spawn(
        hit.sample.x,
        hit.sample.y + ROAD_DECK_OFFSET + 0.04,
        hit.sample.z,
        Math.atan2(hit.sample.tx, hit.sample.tz)
      );
      this.showToast('CAR RESET TO NH-1', '#38bdf8');
    }
  }

  public triggerQuickPursuit(): void {
    const nextHeat = this.police.state === 'patrol' ? 1 : Math.min(5, this.police.heatLevel + 1);
    this.police.triggerPursuit(nextHeat, this.physics.x, this.physics.z);
    this.showToast(`HEAT ${nextHeat} POLICE PURSUIT ACTIVE!`, '#ff3b30');
    hapticTap(useGameStore.getState().settings.hapticsEnabled, true);
  }

  public startEvent(event: GameEvent): void {
    this.activeEvent = null;
    this.traffic.clearRacers();
    this.police.resetAll();
    this.teleportToCity(event.locationId);

    const route = this.roads.getRoutePoints(event.locationId, event.targetLocationId);
    this.activeEvent = {
      event,
      route,
      checkpointIdx: 1,
      driftScore: 0,
      peakSpeed: 0,
      elapsed: 0,
    };

    if (event.type === 'race' || event.type === 'boss') {
      const rivalPool = CARS.filter((c) => c.tier === event.recommendedTier).map((c) => c.id);
      const aiIds =
        event.type === 'boss' && event.bossCarId
          ? [event.bossCarId]
          : Array.from({ length: event.aiCount ?? 3 }, (_, i) => rivalPool[i % rivalPool.length]);
      this.traffic.startRace(route, aiIds, event.bossName);
      this.showToast(`GO! ${event.title.toUpperCase()}`, '#f5b301');
    } else if (event.type === 'pursuit') {
      this.police.triggerPursuit(event.targetValue ?? 1, this.physics.x, this.physics.z);
      this.showToast(`ESCAPE HEAT ${event.targetValue ?? 1}!`, '#ff3b30');
    } else {
      this.showToast(event.title.toUpperCase(), '#38bdf8');
    }

    useGameStore.getState().setEventResult(null);
    useGameStore.getState().setScreen('drive');
  }

  public showToast(text: string, color = '#f5b301'): void {
    this.toastText = text;
    this.toastColor = color;
    this.toastTimer = 3.2;
  }

  private completeActiveEvent(won: boolean, metricLabel: string, metricValue: string, bonusCP = 0): void {
    if (!this.activeEvent) return;
    const ev = this.activeEvent.event;
    const reward = won ? ev.rewardCP : Math.round(ev.rewardCP * 0.25);
    useGameStore.getState().addCP(reward + bonusCP);
    if (won) useGameStore.getState().markEventComplete(ev.id, ev.type === 'boss');
    useGameStore.getState().setEventResult({
      title: won ? (ev.type === 'boss' ? 'BOSS DEFEATED!' : 'EVENT COMPLETE!') : 'EVENT FINISHED',
      subtitle: ev.title,
      won,
      rewardCP: reward,
      bonusCP,
      metricLabel,
      metricValue,
    });
    this.traffic.clearRacers();
    this.checkpointBeacon.visible = false;
    this.activeEvent = null;
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.lastTime = now;
      this.nextFrame = 0;
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    if (phone && now + 0.5 < this.nextFrame) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    const interval = 1000 / this.targetFps;
    // Keep time on the display cadence (including 90/120 Hz) without queuing catch-up frames.
    if (phone) this.nextFrame = Math.max(this.nextFrame, now - interval * 0.5) + interval;
    const frameSeconds = (now - this.lastTime) / 1000;
    const rawDt = Math.min(0.05, Math.max(0.001, frameSeconds));
    this.lastTime = now;
    this.elapsed += rawDt;

    if (frameSeconds > 0.5) {
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }
    this.fpsAccum += frameSeconds > 0.5 ? rawDt : frameSeconds;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.renderer.domElement.dataset.fps = String(this.currentFps);
      this.fpsAccum = 0;
      this.fpsFrames = 0;

      // Adapt from measured frame times, independently of the physics clamp.
      this.scalerTimer += 0.5;
      if (this.scalerTimer >= 2.0) {
        this.scalerTimer = 0;
        let nextScale = this.dynamicDprScale;
        if (this.currentFps < this.targetFps * 0.84 && this.dynamicDprScale > 0.65) {
          nextScale = Math.max(0.65, this.dynamicDprScale - 0.08);
        } else if (this.currentFps >= this.targetFps * 0.96 && this.dynamicDprScale < 1.0) {
          nextScale = Math.min(1.0, this.dynamicDprScale + 0.06);
        }
        if (Math.abs(nextScale - this.dynamicDprScale) > 0.01) {
          this.dynamicDprScale = nextScale;
          const ratio = this.targetBaseDpr * nextScale;
          this.renderer.setPixelRatio(ratio);
          this.composer?.setPixelRatio(ratio);
        }
      }
    }

    const st = useGameStore.getState();
    const car = CAR_BY_ID[st.selectedCarId] ?? CARS[0];
    const cfg = st.getCarConfig(car.id);
    const stats = computeEffectiveStats(car, cfg.upgrades);

    this.syncPlayerCar(false);
    this.syncStudioCar(false);

    this.audio.setVolumes(st.settings.masterVolume, st.settings.engineVolume, st.settings.sfxVolume);

    const inShowroom = st.screen === 'title' || st.screen === 'garage' || st.screen === 'settings';
    const isDriving = st.screen === 'drive' && !st.activeEventResult;
    const qCfg = phone ? phoneQuality(this.activeQuality) : QUALITY_CONFIG[this.activeQuality];

    this.weather.setStudioMode(inShowroom);
    this.world.root.visible = !inShowroom;
    if (this.playerRig) this.playerRig.root.visible = !inShowroom;
    this.traffic.root.visible = !inShowroom;
    this.vfx.root.visible = !inShowroom;
    this.police.root.visible = !inShowroom;
    this.studioGroup.visible = inShowroom;

    if (inShowroom) {
      this.audio.update({
        dt: rawDt,
        engineType: car.engineType,
        rpm: 0.1,
        throttle: 0,
        nitroActive: false,
        drifting: false,
        pursuitActive: false,
        raining: false,
        muted: true,
      });
      this.garageAngle += rawDt * (st.screen === 'garage' ? 0.32 : 0.24);
      const radius = st.screen === 'garage' ? 7.2 : 6.4;
      const camX = STUDIO_ORIGIN.x + Math.sin(this.garageAngle) * radius;
      const camZ = STUDIO_ORIGIN.z + Math.cos(this.garageAngle) * radius;
      // Camera-right vector (angle-independent!) shifts look target RIGHT so the car stays LEFT of the Garage panel!
      const camRightX = Math.cos(this.garageAngle);
      const camRightZ = -Math.sin(this.garageAngle);
      const shiftRight = st.screen === 'garage' ? 1.85 : 0;
      this.camera.position.set(
        camX + camRightX * shiftRight,
        STUDIO_ORIGIN.y + (st.screen === 'garage' ? 1.9 : 2.05),
        camZ + camRightZ * shiftRight
      );
      this.camera.lookAt(
        STUDIO_ORIGIN.x + camRightX * shiftRight,
        STUDIO_ORIGIN.y + 0.72,
        STUDIO_ORIGIN.z + camRightZ * shiftRight
      );
      this.camera.fov += (46 - this.camera.fov) * 0.1;
      this.camera.updateProjectionMatrix();
    } else {
      const nearestLoc = getNearestLocation(this.physics.x, this.physics.z);
      if (!this.activeEvent) {
        this.weatherTimer -= rawDt;
        if (this.weatherTimer <= 0) {
          const nextW = this.pickRandomWeatherForLocation(nearestLoc);
          this.weather.setWeather(nextW);
          this.weatherTimer = 45 + Math.random() * 35;
          this.showToast(`WEATHER SHIFT: ${nextW.toUpperCase()}`, '#38bdf8');
        }
      }
      const thunder = this.weather.update(
        rawDt,
        new THREE.Vector3(this.physics.x, this.physics.y, this.physics.z),
        qCfg.particles
      );
      if (thunder && isDriving) this.audio.playThunder();

      this.world.update(rawDt, this.elapsed, this.weather.current.lightsOn);

      if (this.playerRig) {
        this.playerRig.headlightMat.emissiveIntensity = this.weather.current.lightsOn ? 2.8 : 1.0;
        for (const b of this.playerRig.headlightBeams) b.visible = this.weather.current.lightsOn;
      }
      const rfx = Math.sin(this.physics.heading);
      const rfz = Math.cos(this.physics.heading);
      this.carFillLight.position.set(
        this.physics.x - rfx * 4.2,
        this.physics.y + 3.1,
        this.physics.z - rfz * 4.2
      );
      this.carFillLight.intensity = this.weather.current.lightsOn ? 2.9 : 0;

      if (this.toastTimer > 0) {
        this.toastTimer -= rawDt;
        if (this.toastTimer <= 0) this.toastText = null;
      }

      if (isDriving) {
        this.input.setGyroEnabled(st.settings.controlScheme === 'gyro');
        const ctrl = this.input.sample(st.settings.autoAccelerate, st.settings.gyroSensitivity);
        const { driftPointsEarned } = this.physics.step(
          rawDt,
          ctrl,
          car,
          stats,
          this.weather.current.gripMult,
          this.roads,
          this.playerRig
        );

        // Tire drift smoke VFX!
        if (this.physics.drifting && this.physics.speedKmh > 38) {
          this.smokeTimer -= rawDt;
          if (this.smokeTimer <= 0) {
            this.smokeTimer = 0.04;
            const bx = this.physics.x - rfx * 1.45;
            const bz = this.physics.z - rfz * 1.45;
            this.vfx.emitSmoke(bx - rfz * 0.75, this.physics.y, bz + rfx * 0.75);
            this.vfx.emitSmoke(bx + rfz * 0.75, this.physics.y, bz - rfx * 0.75);
          }
        }

        if (this.physics.impactStrength > 0.3) {
          this.vfx.emitSparks(this.physics.x, this.physics.y, this.physics.z, 10);
        }

        if (driftPointsEarned > 0) {
          const cp = Math.round(driftPointsEarned * 0.65);
          st.addCP(cp);
          st.updateStats({ totalDriftCP: cp, longestDriftScore: driftPointsEarned });
          this.showToast(`DRIFT +${cp.toLocaleString('en-IN')} CP`, '#f5b301');
          if (this.activeEvent?.event.type === 'drift') {
            this.activeEvent.driftScore += driftPointsEarned;
          }
        }

        if (this.physics.justShifted) hapticTap(st.settings.hapticsEnabled, false);

        this.distAccumM += this.physics.speedMs * rawDt;
        if (this.distAccumM >= 100) {
          st.updateStats({
            totalDistanceKm: this.distAccumM / 1000,
            maxSpeedKmh: Math.round(this.physics.speedKmh),
          });
          this.distAccumM = 0;
        }

        // Pursuit Breakers
        for (const br of this.world.breakers) {
          if (br.broken) continue;
          if (Math.hypot(this.physics.x - br.x, this.physics.z - br.z) < 8.5) {
            br.broken = true;
            br.respawnTimer = 45;
            br.mesh.visible = false;
            const wrecked = this.police.takedownNearest(br.x, br.z, 48);
            this.vfx.emitSparks(br.x, br.y, br.z, 26);
            this.audio.playImpact();
            hapticTap(st.settings.hapticsEnabled, true);
            st.addCP(1000 + wrecked * 2500);
            this.showToast(
              wrecked > 0
                ? `PURSUIT BREAKER! ${wrecked} COP${wrecked > 1 ? 'S' : ''} WRECKED!`
                : 'PURSUIT BREAKER +1,000 CP',
              '#ff6b00'
            );
          }
        }

        // Traffic
        const trRes = this.traffic.update(rawDt, this.physics.x, this.physics.z, this.physics.speedKmh);
        if (trRes.nearMiss) {
          st.addCP(350);
          st.updateStats({ nearMisses: 1 });
          this.physics.nitro = Math.min(1, this.physics.nitro + 0.14);
          this.showToast('NEAR MISS +350 CP', '#00e5ff');
        }
        if (trRes.hitTraffic) {
          this.physics.vx *= 0.55;
          this.physics.vz *= 0.55;
          this.vfx.emitSparks(this.physics.x, this.physics.y, this.physics.z, 14);
          this.audio.playImpact();
          hapticTap(st.settings.hapticsEnabled, true);
        }

        // Police 5-Heat
        const pRes = this.police.update(
          rawDt,
          this.physics.x,
          this.physics.y,
          this.physics.z,
          this.physics.heading,
          this.physics.speedKmh
        );
        if (pRes.hitSpike) {
          this.physics.spikeSlowTimer = 6.5;
          this.vfx.emitSparks(this.physics.x, this.physics.y, this.physics.z, 18);
          this.audio.playImpact();
          hapticTap(st.settings.hapticsEnabled, true);
          this.showToast('SPIKE STRIP HIT! SPEED REDUCED', '#ef4444');
        }
        if (pRes.copCollision) {
          this.vfx.emitSparks(this.physics.x, this.physics.y, this.physics.z, 14);
          this.audio.playImpact();
          hapticTap(st.settings.hapticsEnabled, true);
        }
        if (pRes.evadedCP > 0) {
          st.addCP(pRes.evadedCP);
          st.updateStats({ highestHeatEscaped: this.police.heatLevel || 1 });
          this.showToast(`ESCAPED! +${pRes.evadedCP.toLocaleString('en-IN')} CP`, '#4ade80');
          if (this.activeEvent?.event.type === 'pursuit') {
            this.completeActiveEvent(true, 'Pursuit Bounty', `${pRes.evadedCP.toLocaleString('en-IN')} CP`);
          }
        }
        if (pRes.busted) {
          st.updateStats({ copsBusted: 1 });
          this.showToast('BUSTED! PENDING BOUNTY LOST', '#ff3b30');
          if (this.activeEvent?.event.type === 'pursuit') {
            this.completeActiveEvent(false, 'Status', 'BUSTED');
          }
        }

        // Active Event Tracking
        if (this.activeEvent) {
          this.activeEvent.elapsed += rawDt;
          this.activeEvent.peakSpeed = Math.max(this.activeEvent.peakSpeed, this.physics.speedKmh);
          const ev = this.activeEvent.event;
          if (ev.type === 'race' || ev.type === 'boss') {
            const target = this.activeEvent.route[this.activeEvent.checkpointIdx];
            if (target) {
              this.checkpointBeacon.visible = true;
              this.checkpointBeacon.position.set(target.x, target.y + 42, target.z);
              if (Math.hypot(this.physics.x - target.x, this.physics.z - target.z) < 32) {
                this.activeEvent.checkpointIdx++;
                hapticTap(st.settings.hapticsEnabled, false);
                if (this.activeEvent.checkpointIdx >= this.activeEvent.route.length) {
                  const won = this.traffic.racers.every((r) => !r.finished);
                  this.completeActiveEvent(
                    won,
                    'Finish Time',
                    `${this.activeEvent.elapsed.toFixed(1)}s`,
                    won ? Math.round(ev.rewardCP * 0.15) : 0
                  );
                }
              }
            }
          } else if (ev.type === 'speedtrap') {
            this.checkpointBeacon.visible = false;
            if (this.physics.speedKmh >= (ev.targetValue ?? 200)) {
              this.completeActiveEvent(true, 'Top Speed', `${Math.round(this.physics.speedKmh)} km/h`);
            }
          } else if (ev.type === 'drift') {
            this.checkpointBeacon.visible = false;
            if (this.activeEvent.driftScore >= (ev.targetValue ?? 3500)) {
              this.completeActiveEvent(true, 'Drift Score', `${Math.round(this.activeEvent.driftScore)} pts`);
            }
          }
        } else {
          this.checkpointBeacon.visible = false;
        }

        this.vfx.update(rawDt);

        this.audio.update({
          dt: rawDt,
          engineType: car.engineType,
          rpm: this.physics.rpm,
          throttle: ctrl.throttle,
          nitroActive: ctrl.nitro && this.physics.nitro > 0.02,
          drifting: this.physics.drifting,
          pursuitActive: this.police.state !== 'patrol',
          raining: this.weather.current.id === 'monsoon',
        });

        this.updateDrivingCamera(rawDt, st.settings.cameraMode, ctrl.nitro && this.physics.nitro > 0.02);
      }

      // Throttled HUD updates (~20 Hz)
      this.hudTimer += rawDt;
      if (this.hudTimer >= 0.05) {
        this.hudTimer = 0;
        const cp = this.activeEvent?.route[this.activeEvent.checkpointIdx];
        let posRank: number | null = null;
        let totalRacers: number | null = null;
        if (this.activeEvent && (this.activeEvent.event.type === 'race' || this.activeEvent.event.type === 'boss')) {
          const myProg =
            this.activeEvent.checkpointIdx +
            (cp ? 1 - Math.min(1, Math.hypot(cp.x - this.physics.x, cp.z - this.physics.z) / 200) : 0);
          const ahead = this.traffic.racers.filter((r) => r.progress > myProg).length;
          posRank = ahead + 1;
          totalRacers = this.traffic.racers.length + 1;
        }
        this.lastHUD = {
          speedKmh: Math.round(this.physics.speedKmh),
          rpm: this.physics.rpm,
          gear: this.physics.gear,
          nitro: this.physics.nitro,
          nitroActive:
            this.input.sample(st.settings.autoAccelerate, st.settings.gyroSensitivity).nitro &&
            this.physics.nitro > 0.02,
          drifting: this.physics.drifting,
          driftCombo: Math.round(this.physics.driftCombo),
          locationId: nearestLoc.id,
          locationName: nearestLoc.name,
          stateName: nearestLoc.state,
          biomeName: BIOME_META[nearestLoc.biome].name,
          weather: this.weather.current.id,
          headingRad: this.physics.heading,
          playerX: this.physics.x,
          playerZ: this.physics.z,
          heatLevel: this.police.heatLevel,
          pursuitState: this.police.state,
          bountyCP: Math.round(this.police.bountyCP),
          cooldownPct: Math.min(1, this.police.cooldownTimer / 8.5),
          bustedPct: Math.min(1, this.police.bustedTimer / 4.5),
          spikeAlert: this.police.spikeAlert,
          helicopterActive: this.police.heatLevel >= 5 && this.police.state !== 'patrol',
          activeEventTitle: this.activeEvent?.event.title ?? null,
          activeEventProgress: this.activeEvent
            ? this.activeEvent.event.type === 'speedtrap'
              ? `TARGET ${this.activeEvent.event.targetValue} km/h`
              : this.activeEvent.event.type === 'drift'
                ? `${Math.round(this.activeEvent.driftScore)} / ${this.activeEvent.event.targetValue} PTS`
                : this.activeEvent.event.type === 'pursuit'
                  ? `EVADE HEAT ${this.activeEvent.event.targetValue}`
                  : `${Math.min(this.activeEvent.checkpointIdx, this.activeEvent.route.length)}/${this.activeEvent.route.length}`
            : null,
          activeEventPosition: posRank,
          activeEventTotal: totalRacers,
          eventDistanceM: cp ? Math.round(Math.hypot(cp.x - this.physics.x, cp.z - this.physics.z)) : 0,
          toastText: this.toastText,
          toastColor: this.toastColor,
          cops: this.police.units.map((u) => ({ x: u.x, z: u.z })),
          rivals: this.traffic.racers.map((r) => ({ x: r.x, z: r.z })),
          checkpoint: cp ? { x: cp.x, z: cp.z } : null,
          fps: this.currentFps,
          offroad: this.physics.offroad,
        };
        this.onHUDUpdate(this.lastHUD);
      }
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.rafId = requestAnimationFrame(this.loop);
  }

  private updateDrivingCamera(dt: number, mode: string, nitroActive: boolean): void {
    const fx = Math.sin(this.physics.heading);
    const fz = Math.cos(this.physics.heading);
    const rx = Math.cos(this.physics.heading);
    const rz = -Math.sin(this.physics.heading);
    const normMode = mode === 'cockpit' ? '1st' : mode === 'chase' ? '3rd' : mode;

    if (normMode === 'hood' && this.playerRig) {
      const a = this.playerRig.hoodAnchor;
      this.camera.position.set(this.physics.x + fx * a.z, this.physics.y + a.y, this.physics.z + fz * a.z);
      this.camera.lookAt(this.physics.x + fx * 30, this.physics.y + 0.92, this.physics.z + fz * 30);
    } else if (normMode === '1st' && this.playerRig) {
      // 1st-Person Cockpit Camera (clear view over hood + steering wheel centered below!)
      const a = this.playerRig.cockpitAnchor;
      this.camera.position.set(
        this.physics.x + fx * (a.z + 0.14) + rx * (a.x * 0.55),
        this.physics.y + a.y + 0.28,
        this.physics.z + fz * (a.z + 0.14) + rz * (a.x * 0.55)
      );
      this.camera.lookAt(
        this.physics.x + fx * 30,
        this.physics.y + a.y + 0.04,
        this.physics.z + fz * 30
      );
    } else if (normMode === '2nd') {
      // 2nd-Person Cinematic Hero Camera (front-side angle looking back at headlights & pursuing police!)
      const targetPos = new THREE.Vector3(
        this.physics.x + fx * 6.8 + rx * 2.2,
        this.physics.y + 1.65,
        this.physics.z + fz * 6.8 + rz * 2.2
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 11));
      this.camera.lookAt(this.physics.x - fx * 3.0, this.physics.y + 0.85, this.physics.z - fz * 3.0);
    } else {
      // 3rd-Person Dynamic NFS Chase Camera (locked vertical floor so road never clips up!)
      const backDist = 6.9 + Math.min(2.4, this.physics.speedKmh * 0.008) + (nitroActive ? 1.0 : 0);
      const targetPos = new THREE.Vector3(
        this.physics.x - fx * backDist,
        this.physics.y + 2.55,
        this.physics.z - fz * backDist
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 10.5));
      if (this.camera.position.y < this.physics.y + 1.35) {
        this.camera.position.y = this.physics.y + 1.35;
      }
      this.camera.lookAt(this.physics.x + fx * 10, this.physics.y + 1.05, this.physics.z + fz * 10);
    }

    const targetFov =
      normMode === '1st'
        ? 68 + Math.min(12, this.physics.speedKmh * 0.035)
        : 58 + Math.min(18, this.physics.speedKmh * 0.048) + (nitroActive ? 7 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.cleanupInput?.();
    this.resizeObserver?.disconnect();
    this.weather.dispose();
    this.audio.dispose();
    this.playerRig?.dispose?.();
    this.studioRig?.dispose?.();
    this.releaseEffects();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
