<p align="center">
  <img src="public/km-logo.png" alt="KM Developers" width="280" />
</p>

<h1 align="center">NH-1: India Underground</h1>

<p align="center">
  <strong>Hyper-Realistic 3D Open-World Indian Street Racing & 5-Heat Police Pursuit Mobile Game</strong><br />
  Built with <strong>Three.js (WebGL2 PBR) · React 18 · TypeScript · Tailwind CSS · Capacitor 6 (Android)</strong>
</p>

---

## Highlights

- **51 Playable Real-Inspired Cars** across 5 tiers with Play-Store-safe brand-parody names:
  - Free starter **`Marutha Swyft RS`**
  - Requested Indian icons: **`Marutha Wagon-R Turbo`** (custom tallboy hull & vertical pillar taillights), **`Merced-AMG G-Wagon 63`** (boxy SUV w/ amber fender pods, round halo LEDs, running boards, side pipes & rear spare wheel cover), **`Mahindr Thaar 4x4 Turbo`**, **`Mahindr Skorpion-N Z8`**, **`Toyoto Fortunr Legenda`**, **`Hyundae Kretta N-Spec`**, **`Skodaa Slaviya Monte GT`**
  - Climbing through sports coupes, luxury super-SUVs, supercars, and hypercars up to **`Bugatto Chiro Super Sport`** & **`Koenigs Jeskoo Absolut`**
- **Seamless Open World Across 14 Indian Cities & States:**  
  `Delhi` · `Gurgaon` · `Mumbai` · `Shimla` · `Dehradun` · `Goa` · `Ladakh` · `Punjab` · `Jaipur` · `Kashmir` · `Chennai` · `Jagannath` · `Kolkata` · `Sikkim` — linked by ~24 km of paved highways, glowing NH-1 overhead gantry signs, iconic landmarks, sloped embankments, and cat's-eye road reflectors
- **Photorealistic Open-World Pipeline:**
  - Dedicated rotating turntable showroom with gold/cyan halo rings, overhead LED softboxes & 3-point lighting for Title & Garage (supports drag-to-orbit and live preview of *all* 51 cars)
  - Subtle `UnrealBloomPass` post-processing, real **Poly Haven CC0 1K HDRIs** (`RGBELoader` + `PMREMGenerator` photographic skyboxes & clearcoat reflections), **Poly Haven CC0 1K photographed PBR textures** (asphalt + terrain + rock), Draco-compressed **real Ferrari 458 3D model** (`ferrari_458_real.glb`, offline WASM decoder), plus multi-section lofted 3D car hulls, `LatheGeometry` curved tires, deep concave multi-spoke alloy rims, drilled rotors & painted calipers
  - **Authentic Indian Police PCR interceptors** (Delhi Police white/navy/red livery, circular crest emblem, `DIAL 112`, heavy-duty front steel bullbar, alternating Red/White/Blue LED roof lightbar + PA speaker, radio whip antenna, rear yellow/red chevrons)
  - **Dual-Dial Analog Car Speedometer Cluster** (0–9k RPM tachometer, 0–360 km/h speedometer, center LCD gear/NOS/warning strip) & **1st / 2nd / 3rd Person + Hood Camera Switching**
  - **Auto-Randomized Weather & Day/Night** (engine shifts weather & lighting automatically every 45–80 s by Indian biome — no manual override)
  - **Solid Highway Guardrail Barrier Collisions & Anti-Sinking Continuous Spline Projection**
  - **Adaptive 1080p / 4K 60 FPS Mobile DPR Scaler**

---

## Asset Credits

- **`ferrari_458_real.glb`** — *Ferrari 458 Italia* model by **vicent091036** via [`mrdoob/three.js`](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf) (CC BY 4.0)
- **HDRIs & PBR Textures** (`kloofendal_48d_partly_cloudy_puresky`, `venice_sunset`, `rogland_clear_night`, `overcast_soil_puresky`, `snow_field_2_puresky`, `asphalt_02`, `aerial_grass_rock`, `rock_boulder_dry`) — [Poly Haven](https://polyhaven.com/) (CC0 Public Domain)
- **Unified `Chetti Point (CP)` Economy & Full Garage:**
  - 7 performance upgrade categories (5 levels each), 24 paints/finishes, 6 rims, 6 spoilers, 8 neon underglows, 4 glass tints, and 20 Indian RTO state plates (`DL 3C`, `HR 26`, `MH 01`, `LA 01`, `OD 02`, `SK 01`, etc.)
- **7 Dynamic Weather Conditions** (`Sunny`, `Sunset`, `Night`, `Monsoon`, `Fog`, `Snow`, `Dust`) with real tire-grip modifiers, night starfield/moon, wet-road puddle sheen, and manual HUD override
- **Classic 5-Heat Indian Police Escalation:** patrol SUVs → highway interceptors → spike strips → exotic interceptors → Heat 5 Police Helicopter spotlight, plus 14 smashable Pursuit Breakers & `1×–5×` CP bounty multipliers
- **30 Open-World Events** (10 Street Races, 5 Drift Zones, 5 Speed Traps, 5 Pursuit Challenges, 5 Street-King Boss Duels)
- **Procedural Web Audio Synth** (`I4`–`W16` engine notes, drift screech, rain, thunder, dual-tone police sirens), Capacitor Haptics, and mobile touch controls (`Arrows / Virtual Wheel / Tilt Gyro` + desktop keyboard support)

---

## Documentation & Cloud Asset Pipeline

- **Technical Design Document (Google Docs):** [NH-1: India Underground — TDD (KM Developers)](https://docs.google.com/document/d/1DAhcgDJ3T08b9XUbFYht2Wnu23kCljWvvhtwQfgT1Dg/edit?usp=drivesdk)
- **Google Colab GPU Asset Baker:** [`colab/NH1_Colab_3D_Asset_Pipeline.ipynb`](colab/NH1_Colab_3D_Asset_Pipeline.ipynb) · [Open on Drive](https://drive.google.com/file/d/1Im7n78bBzl6oDhigYmYk4bwW8kQQQ1oI/view?usp=drivesdk)

---

## Run Locally (Web / Desktop Preview)

```bash
npm install
npm run dev
```

Run checks & unit tests:

```bash
npx tsc --noEmit
npm test
npm run build
```

## Build Android APK (Capacitor 6 / SDK 34 / JDK 17)

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Ready-to-install debug APK builds are also published under **[GitHub Releases](../../releases)**.

---

<p align="center">
  <strong>KM Developers</strong> — <em>Engineering Precision • Driving Innovation</em>
</p>
