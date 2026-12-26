import * as THREE from 'three';

export interface RoadPBRTextures {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

/**
 * Generates crisp 1024px procedural PBR asphalt textures (albedo with tire-wear tracks,
 * micro-bump normal map, and wet puddle roughness map) and automatically upgrades to
 * 2K Colab-baked PNG textures if present in `public/textures/manifest.json`.
 */
export function createRoadPBRTextures(): RoadPBRTextures {
  const size = 512;

  // 1. Albedo Canvas (tarmac + tire tracks + shoulders + double-amber NH-1 median)
  const alb = document.createElement('canvas');
  alb.width = size;
  alb.height = size;
  const ctx = alb.getContext('2d')!;
  ctx.fillStyle = '#242932';
  ctx.fillRect(0, 0, size, size);

  // Subtle dark rubber tire-wear strips in each lane
  for (const lx of [76, 178, 334, 436]) {
    const g = ctx.createLinearGradient(lx - 26, 0, lx + 26, 0);
    g.addColorStop(0, 'rgba(10,12,16,0)');
    g.addColorStop(0.5, 'rgba(10,12,16,0.34)');
    g.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 26, 0, 52, size);
  }

  // Fine mineral aggregate noise
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 24 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp outer shoulders
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(14, 0, 10, size);
  ctx.fillRect(size - 24, 0, 10, size);

  // NH-1 Double-amber center divider
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(size / 2 - 9, 0, 6, size);
  ctx.fillRect(size / 2 + 3, 0, 6, size);

  // Dashed lane lines
  ctx.fillStyle = '#e2e8f0';
  for (let y = 0; y < size; y += 96) {
    ctx.fillRect(size * 0.25 - 3, y, 6, 48);
    ctx.fillRect(size * 0.75 - 3, y, 6, 48);
  }

  const map = new THREE.CanvasTexture(alb);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  // 2. Normal Map (subtle asphalt micro-grain)
  const norm = document.createElement('canvas');
  norm.width = 256;
  norm.height = 256;
  const nctx = norm.getContext('2d')!;
  const imgData = nctx.createImageData(256, 256);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const dx = (Math.random() - 0.5) * 48;
    const dy = (Math.random() - 0.5) * 48;
    imgData.data[i] = 128 + dx;
    imgData.data[i + 1] = 128 + dy;
    imgData.data[i + 2] = 240;
    imgData.data[i + 3] = 255;
  }
  nctx.putImageData(imgData, 0, 0);
  const normalMap = new THREE.CanvasTexture(norm);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = 4;

  // 3. Wet Puddle Roughness Map
  const rgh = document.createElement('canvas');
  rgh.width = 256;
  rgh.height = 256;
  const rctx = rgh.getContext('2d')!;
  rctx.fillStyle = '#c4c4c4';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const r = 12 + Math.random() * 34;
    const g = rctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, 'rgba(30,30,30,0.92)');
    g.addColorStop(1, 'rgba(196,196,196,0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(px, py, r, 0, Math.PI * 2);
    rctx.fill();
  }
  const roughnessMap = new THREE.CanvasTexture(rgh);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  // Real photographed CC0 Poly Haven 1K PBR asphalt (with optional Colab 2K fallback)
  const loader = new THREE.TextureLoader();
  const applyRepeat = (tex: THREE.Texture, rx: number, ry: number, srgb = false) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
  };

  loader.load('./textures/pbr/road_diffuse.jpg', (photoTex) => {
    const img = photoTex.image as HTMLImageElement;
    if (!img || !img.width) return;
    // Composite real photographed tarmac grain beneath crisp NH-1 lane paint!
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const rctx2 = c.getContext('2d')!;
    rctx2.drawImage(img, 0, 0, size, size);
    // Subtle darkening so wet/night reflections & lane paint pop realistically
    rctx2.fillStyle = 'rgba(12,16,22,0.34)';
    rctx2.fillRect(0, 0, size, size);
    // Tire wear strips
    for (const lx of [76, 178, 334, 436]) {
      const g = rctx2.createLinearGradient(lx - 28, 0, lx + 28, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      rctx2.fillStyle = g;
      rctx2.fillRect(lx - 28, 0, 56, size);
    }
    // NH-1 Outer solid white edge stripes
    rctx2.fillStyle = 'rgba(241,245,249,0.92)';
    rctx2.fillRect(14, 0, 9, size);
    rctx2.fillRect(size - 23, 0, 9, size);
    // NH-1 Double-amber center divider
    rctx2.fillStyle = 'rgba(245,158,11,0.95)';
    rctx2.fillRect(size / 2 - 9, 0, 6, size);
    rctx2.fillRect(size / 2 + 3, 0, 6, size);
    // Dashed lane lines
    rctx2.fillStyle = 'rgba(226,232,240,0.88)';
    for (let y = 0; y < size; y += 96) {
      rctx2.fillRect(size * 0.25 - 3, y, 6, 48);
      rctx2.fillRect(size * 0.75 - 3, y, 6, 48);
    }
    map.image = c;
    map.needsUpdate = true;
  }, undefined, () => {
    // Fallback: optional Colab 2K texture if Poly Haven file missing
    loader.load('./textures/nh1_asphalt_2k.png', (t) => {
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      map.image = t.image;
      map.needsUpdate = true;
    });
  });

  loader.load('./textures/pbr/road_nor_gl.jpg', (t) => {
    applyRepeat(t, 2, 2, false);
    normalMap.image = t.image;
    normalMap.repeat.set(2, 2);
    normalMap.needsUpdate = true;
  });
  loader.load('./textures/pbr/road_rough.jpg', (t) => {
    applyRepeat(t, 2, 2, false);
    roughnessMap.image = t.image;
    roughnessMap.repeat.set(2, 2);
    roughnessMap.needsUpdate = true;
  });

  return { map, normalMap, roughnessMap };
}

/**
 * Generates an illuminated skyscraper window-facade texture for Gurgaon & Mumbai towers!
 */
export function createSkyscraperTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 12; y < 500; y += 16) {
    for (let x = 10; x < 246; x += 18) {
      const r = Math.random();
      if (r < 0.28) {
        ctx.fillStyle = r < 0.14 ? '#fef08a' : r < 0.22 ? '#38bdf8' : '#e0f2fe';
      } else {
        ctx.fillStyle = '#152238';
      }
      ctx.fillRect(x, y, 12, 9);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates an organic micro-grain texture for Indian terrain blending.
 */
export function createTerrainDetailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cccccc';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 165 + Math.floor(Math.random() * 82);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(110, 110);
  return tex;
}
