import * as THREE from 'three';
import { INDIAN_LOCATIONS, WORLD_SIZE } from '../../data/locations';
import { getTerrainColorRGB, getTerrainHeight } from './IndianTerrain';
import { createSkyscraperTexture, createTerrainDetailTexture } from './ProceduralTextures';
import { ROAD_DECK_OFFSET, type RoadNetwork } from './RoadNetwork';

export interface PursuitBreaker {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  broken: boolean;
  respawnTimer: number;
}

export class WorldBuilder {
  public readonly root = new THREE.Group();
  public readonly breakers: PursuitBreaker[] = [];
  private readonly lampBulbMats: THREE.MeshBasicMaterial[] = [];
  private readonly turbineRotors: THREE.Group[] = [];
  private readonly waterMeshes: THREE.Mesh[] = [];
  private readonly towerMat: THREE.MeshStandardMaterial;

  constructor(private roads: RoadNetwork, private readonly mobile = false) {
    const winTex = createSkyscraperTexture();
    this.towerMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      map: winTex,
      emissive: 0xffffff,
      emissiveMap: winTex,
      emissiveIntensity: 0.72,
      metalness: 0.75,
      roughness: 0.22,
    });

    this.buildTerrain();
    this.buildWater();
    this.buildRoads();
    this.buildCityLandmarksAndSigns();
    this.buildHighwayStreetlamps();
    this.buildInstancedProps();
    this.buildPursuitBreakers();
  }

  private buildTerrain(): void {
    const segs = this.mobile ? 132 : 180;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getTerrainHeight(x, z);
      pos.setY(i, h);
      const [r, g, b] = getTerrainColorRGB(x, z, h);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const tLoader = new THREE.TextureLoader();
    const terrainMap = createTerrainDetailTexture();
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: terrainMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.90,
      metalness: 0.04,
    });
    const configureGround = (t: THREE.Texture, srgb = false) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(120, 120);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 6;
    };
    tLoader.load('./textures/pbr/terrain_diffuse.jpg', (t) => {
      configureGround(t, true);
      terrainMat.map = t;
      terrainMat.needsUpdate = true;
    });
    tLoader.load('./textures/pbr/terrain_nor_gl.jpg', (t) => {
      configureGround(t, false);
      terrainMat.normalMap = t;
      terrainMat.needsUpdate = true;
    });
    tLoader.load('./textures/pbr/terrain_rough.jpg', (t) => {
      configureGround(t, false);
      terrainMat.roughnessMap = t;
      terrainMat.needsUpdate = true;
    });

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  private buildWater(): void {
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0369a1,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });

    const oceanGeo = new THREE.PlaneGeometry(WORLD_SIZE + 1600, 1600);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, waterMat);
    ocean.position.set(0, 0.2, 2320);
    this.root.add(ocean);
    this.waterMeshes.push(ocean);

    // Kashmir Dal-Inspired Alpine Lake
    const lakeY = getTerrainHeight(-840, -1180) + 1.4;
    const lake = new THREE.Mesh(new THREE.CircleGeometry(132, 36), waterMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(-840, lakeY, -1180);
    this.root.add(lake);
    this.waterMeshes.push(lake);
  }

  private buildRoads(): void {
    this.root.add(this.roads.buildMeshes());
  }

  private makeHighwaySignTexture(city: string, state: string, accent: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#046c4e';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = accent;
    ctx.fillRect(16, 16, 18, 128);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(city.toUpperCase(), 268, 62);

    ctx.fillStyle = '#fde047';
    ctx.font = '700 18px sans-serif';
    ctx.fillText(`↑ ${state.toUpperCase()}  ·  NH-1 UNDERGROUND`, 268, 114, 430);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private buildGantry(
    x: number,
    y: number,
    z: number,
    tx: number,
    tz: number,
    title: string,
    state: string,
    accent: string
  ): void {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.38 });
    for (const sx of [-11.5, 11.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 10.2, 8), poleMat);
      p.position.set(sx, 5.1, 0);
      g.add(p);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(24, 0.55, 0.45), poleMat);
    truss.position.set(0, 9.6, 0);
    g.add(truss);

    const tex = this.makeHighwaySignTexture(title, state, accent);
    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.4, 0.35), signMat);
    board.position.set(0, 7.6, 0.45);
    g.add(board);

    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(tx, tz);
    this.root.add(g);
  }

  private buildHighwayStreetlamps(): void {
    const poleMatrices: THREE.Matrix4[] = [];
    const bulbMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (const r of this.roads.ribbons) {
      for (let i = 0; i < r.samples.length; i += this.mobile ? 9 : 6) {
        const s = r.samples[i];
        const rx = -s.tz;
        const rz = s.tx;
        const side = i % 12 === 0 ? 1 : -1;
        const lx = s.x + rx * side * (r.width / 2 + 1.4);
        const lz = s.z + rz * side * (r.width / 2 + 1.4);
        const ly = s.y + ROAD_DECK_OFFSET;
        if (this.roads.isPointInOtherRoad(lx, lz, r.id, 4.5)) continue; // keep intersections free of poles!

        dummy.position.set(lx, ly + 4.2, lz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poleMatrices.push(dummy.matrix.clone());

        dummy.position.set(lx - rx * side * 1.4, ly + 8.3, lz - rz * side * 1.4);
        dummy.updateMatrix();
        bulbMatrices.push(dummy.matrix.clone());
      }
    }

    if (poleMatrices.length > 0) {
      const pm = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.14, 0.22, 8.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.4 }),
        poleMatrices.length
      );
      poleMatrices.forEach((m, i) => pm.setMatrixAt(i, m));
      pm.instanceMatrix.needsUpdate = true;
      this.root.add(pm);
    }

    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.lampBulbMats.push(bulbMat);
    if (bulbMatrices.length > 0) {
      const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.28, 0.45), bulbMat, bulbMatrices.length);
      bulbMatrices.forEach((m, i) => bm.setMatrixAt(i, m));
      bm.instanceMatrix.needsUpdate = true;
      this.root.add(bm);
    }
  }

  private buildCityLandmarksAndSigns(): void {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.74 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.84 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.72 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.30 });
    const neonCrownMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    this.lampBulbMats.push(neonCrownMat);

    for (const loc of INDIAN_LOCATIONS) {
      const p = this.roads.nearestRoadPoint(loc.x, loc.z, 220);
      const y = (p ? p.roadY : getTerrainHeight(loc.x, loc.z)) + ROAD_DECK_OFFSET;
      const tx = p ? p.sample.tx : 0;
      const tz = p ? p.sample.tz : -1;

      this.buildGantry(loc.x + tx * 24, y, loc.z + tz * 24, tx, tz, loc.name, loc.state, loc.color);

      const sideX = loc.x - tz * 46;
      const sideZ = loc.z + tx * 46;
      const ly = getTerrainHeight(sideX, sideZ);

      if (loc.id === 'delhi') {
        const gate = new THREE.Group();
        const pillarGeo = new THREE.BoxGeometry(8, 32, 10);
        const p1 = new THREE.Mesh(pillarGeo, concreteMat);
        p1.position.set(-10, 16, 0);
        const p2 = new THREE.Mesh(pillarGeo, concreteMat);
        p2.position.set(10, 16, 0);
        const top = new THREE.Mesh(new THREE.BoxGeometry(30, 9, 11), concreteMat);
        top.position.set(0, 34, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(24, 4, 8), sandstoneMat);
        cap.position.set(0, 40.5, 0);
        gate.add(p1, p2, top, cap);
        gate.position.set(sideX, ly, sideZ);
        this.root.add(gate);
      } else if (loc.id === 'gurgaon') {
        for (let i = 0; i < 8; i++) {
          const h = 52 + (i % 4) * 26;
          const tw = new THREE.Mesh(new THREE.BoxGeometry(20, h, 20), this.towerMat);
          tw.position.set(sideX + (i - 3.5) * 26, ly + h / 2, sideZ + (i % 2) * 34);
          this.root.add(tw);
          const crown = new THREE.Mesh(new THREE.BoxGeometry(21, 1.6, 21), neonCrownMat);
          crown.position.set(tw.position.x, ly + h + 0.5, tw.position.z);
          this.root.add(crown);
        }
      } else if (loc.id === 'mumbai') {
        for (const ox of [-52, 52]) {
          const pylon = new THREE.Mesh(new THREE.BoxGeometry(4.5, 96, 5.5), concreteMat);
          pylon.position.set(loc.x + ox, y + 44, loc.z + 65);
          pylon.rotation.z = ox < 0 ? 0.12 : -0.12;
          this.root.add(pylon);
          const beacon = new THREE.Mesh(
            new THREE.SphereGeometry(2.4, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xff2d55 })
          );
          beacon.position.set(loc.x + ox * 0.9, y + 92, loc.z + 65);
          this.root.add(beacon);
        }
        for (let i = 0; i < 10; i++) {
          const h = 58 + ((i * 29) % 82);
          const tw = new THREE.Mesh(new THREE.BoxGeometry(22, h, 22), this.towerMat);
          tw.position.set(loc.x - 125 + i * 28, ly + h / 2, loc.z - 72 - (i % 2) * 30);
          this.root.add(tw);
        }
      } else if (loc.id === 'jagannath') {
        const temple = new THREE.Group();
        for (let tier = 0; tier < 7; tier++) {
          const sz = 28 - tier * 3.2;
          const blk = new THREE.Mesh(new THREE.BoxGeometry(sz, 7.5, sz), sandstoneMat);
          blk.position.y = tier * 7.2 + 3.75;
          temple.add(blk);
        }
        const chakra = new THREE.Mesh(
          new THREE.TorusGeometry(3.6, 0.7, 8, 18),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 })
        );
        chakra.position.y = 55;
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(2.8, 11, 3),
          new THREE.MeshBasicMaterial({ color: 0xff6b00 })
        );
        flag.rotation.z = -Math.PI / 2;
        flag.position.set(5, 58, 0);
        temple.add(chakra, flag);
        temple.position.set(sideX, ly, sideZ);
        this.root.add(temple);
      } else if (loc.id === 'kolkata') {
        for (const ox of [-38, 38]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(5, 62, 16), steelMat);
          leg.position.set(loc.x + ox, y + 28, loc.z + 34);
          this.root.add(leg);
        }
        const topSpan = new THREE.Mesh(new THREE.BoxGeometry(82, 5, 14), steelMat);
        topSpan.position.set(loc.x, y + 54, loc.z + 34);
        this.root.add(topSpan);
      } else if (loc.id === 'jaipur') {
        const palace = new THREE.Mesh(new THREE.BoxGeometry(48, 28, 10), pinkMat);
        palace.position.set(sideX, ly + 14, sideZ);
        this.root.add(palace);
        for (let i = -2; i <= 2; i++) {
          const dome = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), sandstoneMat);
          dome.position.set(sideX + i * 9, ly + 30, sideZ);
          this.root.add(dome);
        }
      } else if (loc.id === 'ladakh' || loc.id === 'sikkim') {
        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(10, 26, 4),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
        );
        spire.position.set(sideX, ly + 13, sideZ);
        this.root.add(spire);
        const flagCols = [0x2563eb, 0xffffff, 0xef4444, 0x22c55e, 0xfacc15];
        for (let i = 0; i < 5; i++) {
          const banner = new THREE.Mesh(
            new THREE.BoxGeometry(2.6, 1.4, 0.2),
            new THREE.MeshBasicMaterial({ color: flagCols[i] })
          );
          banner.position.set(loc.x - 9 + i * 4.5, y + 10.6, loc.z);
          this.root.add(banner);
        }
      } else if (loc.id === 'chennai') {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.5, 48, 12), concreteMat);
        tower.position.set(sideX, ly + 24, sideZ);
        const redBand = new THREE.Mesh(
          new THREE.CylinderGeometry(4.2, 4.8, 10, 12),
          new THREE.MeshStandardMaterial({ color: 0xdc2626 })
        );
        redBand.position.set(sideX, ly + 34, sideZ);
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(3.4, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        beacon.position.set(sideX, ly + 50, sideZ);
        this.root.add(tower, redBand, beacon);
      } else if (loc.id === 'shimla' || loc.id === 'dehradun') {
        const clk = new THREE.Mesh(
          new THREE.BoxGeometry(9, 34, 9),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.65 })
        );
        clk.position.set(sideX, ly + 17, sideZ);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(7.2, 12, 4),
          new THREE.MeshStandardMaterial({ color: 0x991b1b })
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.set(sideX, ly + 40, sideZ);
        this.root.add(clk, roof);
      }
    }
  }

  private buildInstancedProps(): void {
    const dummy = new THREE.Object3D();
    const trunkMats: THREE.Matrix4[] = [];
    const pineTopMats: THREE.Matrix4[] = [];
    const palmTopMats: THREE.Matrix4[] = [];
    const boulderMats: THREE.Matrix4[] = [];

    const propCount = this.mobile ? 350 : 620;
    for (let i = 0; i < propCount; i++) {
      const x = (Math.random() - 0.5) * 3650;
      const z = (Math.random() - 0.5) * 3500;
      if (z > 1520) continue;
      if (this.roads.nearestRoadPoint(x, z, 30)) continue;
      const y = getTerrainHeight(x, z);
      if (y < 2.2) continue;

      const s = 0.85 + Math.random() * 1.15;
      if (z < -420) {
        dummy.position.set(x, y + 3.2 * s, z);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkMats.push(dummy.matrix.clone());
        // 3-tier layered Himalayan pine / deodar silhouette
        for (let tier = 0; tier < 3; tier++) {
          const ts = 1.0 - tier * 0.24;
          dummy.position.set(x, y + (6.6 + tier * 3.0) * s, z);
          dummy.scale.set(s * ts, s * (0.72 - tier * 0.08), s * ts);
          dummy.updateMatrix();
          pineTopMats.push(dummy.matrix.clone());
        }
      } else if (z > 760) {
        dummy.position.set(x, y + 5.2 * s, z);
        dummy.rotation.set(0.06, Math.random() * Math.PI * 2, 0);
        dummy.scale.set(s * 0.72, s * 1.55, s * 0.72);
        dummy.updateMatrix();
        trunkMats.push(dummy.matrix.clone());
        // Multi-frond organic coastal palm crown
        for (let f = 0; f < 3; f++) {
          const ang = (f * Math.PI * 2) / 3 + Math.random() * 0.4;
          dummy.position.set(x + Math.cos(ang) * 1.2 * s, y + 10.6 * s, z + Math.sin(ang) * 1.2 * s);
          dummy.rotation.set(0.28, ang, 0.22);
          dummy.scale.set(s * 0.92, s * 0.30, s * 0.52);
          dummy.updateMatrix();
          palmTopMats.push(dummy.matrix.clone());
        }
      } else if (Math.random() < 0.42) {
        dummy.position.set(x, y + 1.8 * s, z);
        dummy.rotation.set(Math.random(), Math.random() * Math.PI * 2, 0);
        dummy.scale.set(s, s * 0.8, s);
        dummy.updateMatrix();
        boulderMats.push(dummy.matrix.clone());
      } else {
        dummy.position.set(x, y + 3.0 * s, z);
        dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
        dummy.scale.set(s * 0.85, s * 0.9, s * 0.85);
        dummy.updateMatrix();
        trunkMats.push(dummy.matrix.clone());
        // Full leafy Indian banyan/neem canopy (3 overlapping spheres/clusters)
        for (let c = 0; c < 2; c++) {
          dummy.position.set(x + (c === 0 ? 0 : 1.1 * s), y + (7.2 + c * 1.4) * s, z + (c === 0 ? 0 : -0.9 * s));
          dummy.scale.set(s * (0.95 - c * 0.22), s * (0.68 - c * 0.1), s * (0.95 - c * 0.22));
          dummy.updateMatrix();
          palmTopMats.push(dummy.matrix.clone());
        }
      }
    }

    const addInst = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[]) => {
      if (mats.length === 0) return;
      const im = new THREE.InstancedMesh(geo, mat, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      this.root.add(im);
    };

    addInst(
      new THREE.CylinderGeometry(0.45, 0.72, 6.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.95 }),
      trunkMats
    );
    addInst(
      new THREE.ConeGeometry(4.4, 12.5, 7),
      new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.88 }),
      pineTopMats
    );
    addInst(
      new THREE.IcosahedronGeometry(4.6, 1),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 }),
      palmTopMats
    );
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0xb4846c, roughness: 0.94 });
    const bLoader = new THREE.TextureLoader();
    bLoader.load('./textures/pbr/cliff_diffuse.jpg', (t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      boulderMat.map = t;
      boulderMat.needsUpdate = true;
    });
    bLoader.load('./textures/pbr/cliff_nor_gl.jpg', (t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      boulderMat.normalMap = t;
      boulderMat.needsUpdate = true;
    });
    addInst(
      new THREE.DodecahedronGeometry(4.8, 1),
      boulderMat,
      boulderMats
    );

    // Giant rotating wind turbines across Jaipur / Deccan
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32 });
    const spots: [number, number][] = [
      [-1360, 120],
      [-1420, 340],
      [-980, 420],
      [1080, 560],
      [1420, 460],
    ];
    for (const [wx, wz] of spots) {
      const wy = getTerrainHeight(wx, wz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.8, 56, 8), whiteMat);
      mast.position.set(wx, wy + 28, wz);
      this.root.add(mast);

      const rotor = new THREE.Group();
      rotor.position.set(wx, wy + 56, wz + 1.8);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.2, 24, 0.35), whiteMat);
        blade.position.y = 12;
        const wrap = new THREE.Group();
        wrap.rotation.z = (b * Math.PI * 2) / 3;
        wrap.add(blade);
        rotor.add(wrap);
      }
      this.root.add(rotor);
      this.turbineRotors.push(rotor);
    }
  }

  private buildPursuitBreakers(): void {
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.65,
    });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

    INDIAN_LOCATIONS.forEach((loc, idx) => {
      const hit = this.roads.nearestRoadPoint(loc.x - 45, loc.z + 35, 180);
      if (!hit) return;
      const g = new THREE.Group();
      const s = hit.sample;
      for (const sx of [-s.width * 0.32, s.width * 0.32]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4.2, 8), orangeMat);
        tank.position.set(sx, 2.1, 0);
        g.add(tank);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(s.width * 0.85, 0.8, 0.8), hazardMat);
      beam.position.set(0, 4.2, 0);
      g.add(beam);

      g.position.set(s.x, s.y + ROAD_DECK_OFFSET, s.z);
      g.rotation.y = Math.atan2(s.tx, s.tz);
      this.root.add(g);

      this.breakers.push({
        id: `breaker-${idx}`,
        mesh: g,
        x: s.x,
        y: s.y + ROAD_DECK_OFFSET,
        z: s.z,
        broken: false,
        respawnTimer: 0,
      });
    });
  }

  public update(dt: number, elapsed: number, lightsOn: boolean): void {
    for (let i = 0; i < this.turbineRotors.length; i++) {
      this.turbineRotors[i].rotation.z -= dt * (0.9 + (i % 3) * 0.25);
    }
    for (const w of this.waterMeshes) {
      w.position.y += Math.sin(elapsed * 1.4) * 0.0018;
    }
    this.towerMat.emissiveIntensity = lightsOn ? 0.88 : 0.14;
    for (const m of this.lampBulbMats) {
      m.color.setHex(lightsOn ? 0xfff3b0 : 0x475569);
    }
    for (const br of this.breakers) {
      if (br.broken) {
        br.respawnTimer -= dt;
        if (br.respawnTimer <= 0) {
          br.broken = false;
          br.mesh.visible = true;
        }
      }
    }
  }
}
