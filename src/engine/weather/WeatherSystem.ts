import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { WeatherId } from '../../data/locations';

export interface WeatherPreset {
  id: WeatherId;
  label: string;
  hdri: string;
  bgIntensity: number;
  envIntensity: number;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunElevation: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  gripMult: number;
  roadRoughness: number;
  roadMetalness: number;
  lightsOn: boolean;
  particleType: 'none' | 'rain' | 'snow' | 'dust';
}

export const WEATHER_PRESETS: Record<WeatherId, WeatherPreset> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    hdri: './hdri/kloofendal_48d_partly_cloudy_puresky.hdr',
    bgIntensity: 1.0,
    envIntensity: 1.0,
    skyTop: 0x0284c7,
    skyHorizon: 0xdbeafe,
    fogColor: 0xcbe4f9,
    fogDensity: 0.00038,
    sunColor: 0xfff4d6,
    sunIntensity: 3.1,
    sunElevation: 0.92,
    hemiSky: 0xbae6fd,
    hemiGround: 0x475569,
    hemiIntensity: 1.05,
    gripMult: 1.0,
    roadRoughness: 0.72,
    roadMetalness: 0.14,
    lightsOn: false,
    particleType: 'none',
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    hdri: './hdri/venice_sunset.hdr',
    bgIntensity: 0.95,
    envIntensity: 1.05,
    skyTop: 0x1e1b4b,
    skyHorizon: 0xf97316,
    fogColor: 0xd97746,
    fogDensity: 0.00050,
    sunColor: 0xffb36b,
    sunIntensity: 2.75,
    sunElevation: 0.22,
    hemiSky: 0xfdba74,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.92,
    gripMult: 1.0,
    roadRoughness: 0.56,
    roadMetalness: 0.20,
    lightsOn: true,
    particleType: 'none',
  },
  night: {
    id: 'night',
    label: 'Night',
    hdri: './hdri/rogland_clear_night.hdr',
    bgIntensity: 0.78,
    envIntensity: 0.65,
    skyTop: 0x04091a,
    skyHorizon: 0x1d2a5c,
    fogColor: 0x0d1530,
    fogDensity: 0.00062,
    sunColor: 0xa5b4fc,
    sunIntensity: 1.15,
    sunElevation: 0.72,
    hemiSky: 0x64748b,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.92,
    gripMult: 0.98,
    roadRoughness: 0.34,
    roadMetalness: 0.32,
    lightsOn: true,
    particleType: 'none',
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon',
    hdri: './hdri/overcast_soil_puresky.hdr',
    bgIntensity: 0.45,
    envIntensity: 0.72,
    skyTop: 0x1e293b,
    skyHorizon: 0x475569,
    fogColor: 0x334155,
    fogDensity: 0.00125,
    sunColor: 0xcbd5e1,
    sunIntensity: 1.05,
    sunElevation: 0.65,
    hemiSky: 0x64748b,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.78,
    gripMult: 0.72,
    roadRoughness: 0.12,
    roadMetalness: 0.58,
    lightsOn: true,
    particleType: 'rain',
  },
  fog: {
    id: 'fog',
    label: 'Fog',
    hdri: './hdri/overcast_soil_puresky.hdr',
    bgIntensity: 0.82,
    envIntensity: 0.82,
    skyTop: 0x64748b,
    skyHorizon: 0xcbd5e1,
    fogColor: 0xb8c4d1,
    fogDensity: 0.0022,
    sunColor: 0xe2e8f0,
    sunIntensity: 1.25,
    sunElevation: 0.55,
    hemiSky: 0xcbd5e1,
    hemiGround: 0x475569,
    hemiIntensity: 0.9,
    gripMult: 0.85,
    roadRoughness: 0.42,
    roadMetalness: 0.22,
    lightsOn: true,
    particleType: 'none',
  },
  snow: {
    id: 'snow',
    label: 'Snow',
    hdri: './hdri/snow_field_2_puresky.hdr',
    bgIntensity: 0.92,
    envIntensity: 0.95,
    skyTop: 0x475569,
    skyHorizon: 0xe2e8f0,
    fogColor: 0xd8e2ed,
    fogDensity: 0.0013,
    sunColor: 0xf1f5f9,
    sunIntensity: 1.9,
    sunElevation: 0.6,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x94a3b8,
    hemiIntensity: 1.05,
    gripMult: 0.62,
    roadRoughness: 0.34,
    roadMetalness: 0.28,
    lightsOn: true,
    particleType: 'snow',
  },
  dust: {
    id: 'dust',
    label: 'Dust',
    hdri: './hdri/venice_sunset.hdr',
    bgIntensity: 0.86,
    envIntensity: 0.88,
    skyTop: 0x92400e,
    skyHorizon: 0xf59e0b,
    fogColor: 0xb47b44,
    fogDensity: 0.0015,
    sunColor: 0xfde68a,
    sunIntensity: 2.25,
    sunElevation: 0.42,
    hemiSky: 0xfcd34d,
    hemiGround: 0x78350f,
    hemiIntensity: 0.9,
    gripMult: 0.88,
    roadRoughness: 0.82,
    roadMetalness: 0.08,
    lightsOn: true,
    particleType: 'dust',
  },
};

export class WeatherSystem {
  public current: WeatherPreset = WEATHER_PRESETS.sunset;
  private currentId: WeatherId = 'sunset';
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private moon: THREE.Mesh;
  private fog: THREE.FogExp2;
  private rainPoints: THREE.Points;
  private snowPoints: THREE.Points;
  private dustPoints: THREE.Points;
  private lightningTimer = 7;
  private lightningFlash = 0;
  private lastEnvKey = '';
  private pmrem: THREE.PMREMGenerator;
  private rgbeLoader = new RGBELoader();
  private hdriCache = new Map<string, THREE.Texture>();
  private hdriLoading = new Set<string>();
  private envScene = new THREE.Scene();
  private studioEnvRT: THREE.WebGLRenderTarget | null = null;
  private fallbackEnvRT: THREE.WebGLRenderTarget | null = null;
  private studioMode = false;

  constructor(
    private scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    private sunLight: THREE.DirectionalLight,
    private hemiLight: THREE.HemisphereLight,
    private roadMaterial: THREE.MeshStandardMaterial
  ) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
    this.fog = new THREE.FogExp2(this.current.fogColor, this.current.fogDensity);
    scene.fog = this.fog;

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(this.current.skyTop) },
        horizonColor: { value: new THREE.Color(this.current.skyHorizon) },
        sunDir: { value: new THREE.Vector3(0.4, 0.35, -0.7).normalize() },
        sunColor: { value: new THREE.Color(this.current.sunColor) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 d = normalize(vWorldPos);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.55));
          float sunDot = max(dot(d, sunDir), 0.0);
          col += sunColor * pow(sunDot, 20.0) * 0.52;
          col += sunColor * smoothstep(0.996, 0.999, sunDot) * 1.5;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 24, 16), this.skyMat);
    scene.add(this.skyMesh);

    const starPos = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const rad = 2200;
      starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = rad * Math.cos(phi);
      starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe2e8f0, size: 7.5, transparent: true, opacity: 0.85, fog: false })
    );
    this.stars.visible = false;
    scene.add(this.stars);

    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(48, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf1f5f9, fog: false })
    );
    this.moon.visible = false;
    scene.add(this.moon);

    this.rainPoints = this.createParticles(1400, 0xbae6fd, 0.42, 0.58, 95, true);
    this.snowPoints = this.createParticles(1100, 0xffffff, 0.55, 0.78, 85, false);
    this.dustPoints = this.createParticles(800, 0xfbbf24, 0.85, 0.34, 90, false);
    scene.add(this.rainPoints, this.snowPoints, this.dustPoints);

    this.applyImmediate('sunset');
  }

  private createParticles(
    count: number,
    color: number,
    size: number,
    opacity: number,
    spread: number,
    streak = false
  ): THREE.Points {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * 44;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    // Soft circular dot or vertical translucent rain-streak sprite (zero square particles!)
    const c = document.createElement('canvas');
    c.width = streak ? 16 : 32;
    c.height = streak ? 64 : 32;
    const ctx = c.getContext('2d')!;
    if (streak) {
      const g = ctx.createLinearGradient(8, 0, 8, 64);
      g.addColorStop(0, 'rgba(224,242,254,0)');
      g.addColorStop(0.5, 'rgba(224,242,254,0.85)');
      g.addColorStop(1, 'rgba(224,242,254,0)');
      ctx.fillStyle = g;
      ctx.fillRect(6, 0, 4, 64);
    } else {
      const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
    }
    const tex = new THREE.CanvasTexture(c);

    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color,
        map: tex,
        size: streak ? size * 2.8 : size * 1.15,
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    pts.frustumCulled = false;
    pts.visible = false;
    return pts;
  }

  public setStudioMode(enabled: boolean): void {
    if (this.studioMode === enabled) return;
    this.studioMode = enabled;
    if (enabled) {
      this.scene.background = new THREE.Color(0x090e1a);
      this.skyMesh.visible = false;
      this.fog.density = 0.0001;
      this.rainPoints.visible = false;
      this.snowPoints.visible = false;
      this.dustPoints.visible = false;
      this.rebuildEnvMap('studio');
    } else {
      this.fog.density = this.current.fogDensity;
      this.rainPoints.visible = this.current.particleType === 'rain';
      this.snowPoints.visible = this.current.particleType === 'snow';
      this.dustPoints.visible = this.current.particleType === 'dust';
      this.rebuildEnvMap(this.currentId);
    }
  }

  public applyImmediate(id: WeatherId): void {
    this.currentId = id;
    this.current = WEATHER_PRESETS[id];
    this.skyMat.uniforms.topColor.value.setHex(this.current.skyTop);
    this.skyMat.uniforms.horizonColor.value.setHex(this.current.skyHorizon);
    this.skyMat.uniforms.sunColor.value.setHex(this.current.sunColor);
    const sy = Math.sin(this.current.sunElevation * Math.PI * 0.5);
    const sz = -Math.cos(this.current.sunElevation * Math.PI * 0.5);
    this.skyMat.uniforms.sunDir.value.set(0.35, sy, sz).normalize();
    this.fog.color.setHex(this.current.fogColor);
    this.fog.density = this.studioMode ? 0.0001 : this.current.fogDensity;
    this.sunLight.color.setHex(this.current.sunColor);
    this.sunLight.intensity = this.current.sunIntensity;
    this.hemiLight.color.setHex(this.current.hemiSky);
    this.hemiLight.groundColor.setHex(this.current.hemiGround);
    this.hemiLight.intensity = this.current.hemiIntensity;
    this.roadMaterial.roughness = this.current.roadRoughness;
    this.roadMaterial.metalness = this.current.roadMetalness;
    this.stars.visible = id === 'night' && !this.studioMode;
    this.moon.visible = id === 'night' && !this.studioMode;
    this.rainPoints.visible = !this.studioMode && this.current.particleType === 'rain';
    this.snowPoints.visible = !this.studioMode && this.current.particleType === 'snow';
    this.dustPoints.visible = !this.studioMode && this.current.particleType === 'dust';
    this.rebuildEnvMap(this.studioMode ? 'studio' : id);
  }

  public setWeather(id: WeatherId): void {
    if (this.currentId === id) return;
    this.currentId = id;
    this.current = WEATHER_PRESETS[id];
    this.stars.visible = id === 'night' && !this.studioMode;
    this.moon.visible = id === 'night' && !this.studioMode;
    this.rainPoints.visible = !this.studioMode && this.current.particleType === 'rain';
    this.snowPoints.visible = !this.studioMode && this.current.particleType === 'snow';
    this.dustPoints.visible = !this.studioMode && this.current.particleType === 'dust';
    if (!this.studioMode) this.rebuildEnvMap(id);
  }

  private applyPhotographicHDRI(tex: THREE.Texture, preset: WeatherPreset): void {
    if (this.studioMode || this.currentId !== preset.id) return;
    this.scene.background = tex;
    this.scene.backgroundIntensity = preset.bgIntensity;
    this.scene.environment = tex;
    this.scene.environmentIntensity = preset.envIntensity;
    this.skyMesh.visible = false; // Show real Poly Haven sky photograph!
  }

  private loadHDRIForPreset(preset: WeatherPreset): void {
    const cached = this.hdriCache.get(preset.hdri);
    if (cached) {
      this.applyPhotographicHDRI(cached, preset);
      return;
    }
    if (this.hdriLoading.has(preset.hdri)) return;
    this.hdriLoading.add(preset.hdri);

    this.rgbeLoader.load(
      preset.hdri,
      (hdr) => {
        const pmremTex = this.pmrem.fromEquirectangular(hdr).texture;
        hdr.dispose();
        this.hdriCache.set(preset.hdri, pmremTex);
        this.hdriLoading.delete(preset.hdri);
        // Apply immediately if this preset is currently active
        if (!this.studioMode && this.current.hdri === preset.hdri) {
          this.applyPhotographicHDRI(pmremTex, this.current);
        }
      },
      undefined,
      () => {
        this.hdriLoading.delete(preset.hdri);
      }
    );
  }

  private rebuildEnvMap(key: string): void {
    if (this.lastEnvKey === key && (key === 'studio' || this.hdriCache.has(this.current.hdri))) {
      if (key !== 'studio') {
        const cached = this.hdriCache.get(this.current.hdri);
        if (cached) this.applyPhotographicHDRI(cached, this.current);
      }
      return;
    }
    this.lastEnvKey = key;

    if (key === 'studio') {
      if (!this.studioEnvRT) {
        this.envScene.clear();
        const shell = new THREE.Mesh(
          new THREE.SphereGeometry(20, 12, 8),
          new THREE.MeshBasicMaterial({ color: 0x0b1120, side: THREE.BackSide })
        );
        const topBox = new THREE.Mesh(
          new THREE.PlaneGeometry(18, 6),
          new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
        );
        topBox.position.set(0, 10, 0);
        topBox.rotation.x = Math.PI / 2;
        const sideCyan = new THREE.Mesh(
          new THREE.PlaneGeometry(16, 2.5),
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide })
        );
        sideCyan.position.set(-12, 4, 0);
        sideCyan.rotation.y = Math.PI / 2;
        const sideGold = new THREE.Mesh(
          new THREE.PlaneGeometry(16, 2.5),
          new THREE.MeshBasicMaterial({ color: 0xfde68a, side: THREE.DoubleSide })
        );
        sideGold.position.set(12, 4, 0);
        sideGold.rotation.y = -Math.PI / 2;
        this.envScene.add(shell, topBox, sideCyan, sideGold);
        this.studioEnvRT = this.pmrem.fromScene(this.envScene, 0.035);
      }
      this.scene.environment = this.studioEnvRT.texture;
      this.scene.environmentIntensity = 1.25;
      this.scene.background = new THREE.Color(0x090e1a);
      this.skyMesh.visible = false;
      return;
    }

    const p = WEATHER_PRESETS[key as WeatherId] ?? WEATHER_PRESETS.sunset;
    const cached = this.hdriCache.get(p.hdri);
    if (cached) {
      this.applyPhotographicHDRI(cached, p);
      return;
    }

    // Immediate shader fallback while real HDRI streams off disk
    this.skyMesh.visible = true;
    this.scene.background = null;
    this.envScene.clear();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(20, 12, 8),
      new THREE.MeshBasicMaterial({ color: p.skyHorizon, side: THREE.BackSide })
    );
    const topLight = new THREE.Mesh(
      new THREE.CircleGeometry(12, 14),
      new THREE.MeshBasicMaterial({ color: p.skyTop })
    );
    topLight.position.y = 14;
    topLight.rotation.x = Math.PI / 2;
    this.envScene.add(dome, topLight);
    const next = this.pmrem.fromScene(this.envScene, 0.035);
    if (this.fallbackEnvRT) this.fallbackEnvRT.dispose();
    this.fallbackEnvRT = next;
    this.scene.environment = next.texture;

    this.loadHDRIForPreset(p);
  }

  public update(dt: number, focusPos: THREE.Vector3, particleScale = 1): boolean {
    if (this.studioMode) return false;

    const p = this.current;
    const lerpK = Math.min(1, dt * 1.4);

    this.skyMesh.position.set(focusPos.x, 0, focusPos.z);
    this.stars.position.set(focusPos.x, 0, focusPos.z);
    this.moon.position.set(focusPos.x + 520, 740, focusPos.z - 980);

    this.skyMat.uniforms.topColor.value.lerp(new THREE.Color(p.skyTop), lerpK);
    this.skyMat.uniforms.horizonColor.value.lerp(new THREE.Color(p.skyHorizon), lerpK);
    this.skyMat.uniforms.sunColor.value.lerp(new THREE.Color(p.sunColor), lerpK);
    const sy = Math.sin(p.sunElevation * Math.PI * 0.5);
    const sz = -Math.cos(p.sunElevation * Math.PI * 0.5);
    this.skyMat.uniforms.sunDir.value.lerp(new THREE.Vector3(0.35, sy, sz).normalize(), lerpK);

    this.fog.color.lerp(new THREE.Color(p.fogColor), lerpK);
    this.fog.density += (p.fogDensity - this.fog.density) * lerpK;

    this.sunLight.color.lerp(new THREE.Color(p.sunColor), lerpK);
    this.hemiLight.color.lerp(new THREE.Color(p.hemiSky), lerpK);
    this.hemiLight.groundColor.lerp(new THREE.Color(p.hemiGround), lerpK);
    this.hemiLight.intensity += (p.hemiIntensity - this.hemiLight.intensity) * lerpK;

    this.roadMaterial.roughness += (p.roadRoughness - this.roadMaterial.roughness) * lerpK;
    this.roadMaterial.metalness += (p.roadMetalness - this.roadMaterial.metalness) * lerpK;

    this.sunLight.position.set(focusPos.x + 80, focusPos.y + 95, focusPos.z - 65);
    this.sunLight.target.position.copy(focusPos);

    let thunderTriggered = false;
    if (p.id === 'monsoon') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 6 + Math.random() * 11;
        thunderTriggered = true;
      }
      if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    } else {
      this.lightningFlash = 0;
    }
    this.sunLight.intensity = p.sunIntensity + this.lightningFlash * 5.2;

    const animateSheet = (pts: THREE.Points, vy: number, vx: number, spread: number) => {
      if (!pts.visible || particleScale <= 0) {
        pts.visible = false;
        return;
      }
      pts.position.set(focusPos.x, focusPos.y - 4, focusPos.z);
      const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const activeCount = Math.floor((arr.length / 3) * particleScale);
      pts.geometry.setDrawRange(0, activeCount);
      for (let i = 0; i < activeCount; i++) {
        const idx = i * 3;
        arr[idx] += vx * dt;
        arr[idx + 1] += vy * dt;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 44;
          arr[idx] = (Math.random() - 0.5) * spread;
          arr[idx + 2] = (Math.random() - 0.5) * spread;
        }
        if (arr[idx] > spread / 2) arr[idx] -= spread;
        if (arr[idx] < -spread / 2) arr[idx] += spread;
      }
      attr.needsUpdate = true;
    };

    if (p.particleType === 'rain') animateSheet(this.rainPoints, -52, 8, 95);
    if (p.particleType === 'snow') animateSheet(this.snowPoints, -5.5, 2.2, 85);
    if (p.particleType === 'dust') animateSheet(this.dustPoints, -1.6, 14, 90);

    return thunderTriggered;
  }

  public dispose(): void {
    if (this.studioEnvRT) this.studioEnvRT.dispose();
    if (this.fallbackEnvRT) this.fallbackEnvRT.dispose();
    this.hdriCache.forEach((t) => t.dispose());
    this.pmrem.dispose();
  }
}
