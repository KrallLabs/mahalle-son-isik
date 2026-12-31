import * as THREE from 'three';
import type { StormSinkingBoatRig } from './openingEnvironmentModels';
import type { ProceduralTexturePack } from './textures';

/** Fixed target dimensions (meters) for the 20 m Black Sea wooden fishing taka. */
export const TAKA_LENGTH = 20.0;
export const TAKA_BEAM = 5.5;
export const TAKA_HULL_HEIGHT = 2.5;
export const TAKA_DECK_Y = 2.0;
export const TAKA_WINCH_HEIGHT = 5.0;
export const TAKA_TOTAL_HEIGHT = 7.0;

/** Canonical grounded shoreline placement (east of seawall curb, south of pier). */
export const BEACHED_TAKA_POS = { x: 13.0, y: -0.62, z: 9.2 } as const;
export const BEACHED_TAKA_YAW = 2.96; // ~170°: stern & 5m winch gantry face north toward lantern/wake view

export interface KaradenizTakaRig {
  root: THREE.Group;
  vessel: THREE.Group;
  winchTower: THREE.Group;
  wheelhouseDoor: THREE.Group;
  rocksGroup: THREE.Group | null;
  amberLight: THREE.PointLight | null;
  surfFoamMesh: THREE.Mesh | null;
  surfFoamMat: THREE.MeshBasicMaterial | null;
  dispose: () => void;
}

interface HullStation {
  z: number;
  halfBeam: number;
  keelY: number;
  deckY: number;
  bulwarkTopY: number;
  bilgeWidthFactor: number;
  flareFactor: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Generates classic Karadeniz taka hull stations from bow (z = -10.0) to stern (z = +10.0).
 * Plump rounded bow with upward sheer, broad midships (5.5 m beam), sturdy working stern.
 */
function buildHullStations(): HullStation[] {
  const stations: HullStation[] = [];
  const count = 17;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1); // 0 = bow (-10), 1 = stern (+10)
    const z = -TAKA_LENGTH * 0.5 + t * TAKA_LENGTH;

    // Asymmetric plump bow / full midship / sturdy working stern profile
    let beamFrac: number;
    if (t < 0.38) {
      // Rounded plump Black Sea bow curve
      const u = t / 0.38;
      beamFrac = Math.pow(Math.sin(u * Math.PI * 0.5), 0.72);
    } else if (t < 0.68) {
      // Broad working midbody
      const u = (t - 0.38) / 0.3;
      beamFrac = 1.0 - Math.sin(u * Math.PI) * 0.01;
    } else {
      // Sturdy tapered stern supporting winch gantry (stays wide for deck stability)
      const u = (t - 0.68) / 0.32;
      beamFrac = 1.0 - Math.pow(u, 1.55) * 0.38;
    }

    const halfBeam = Math.max(0.08, beamFrac * (TAKA_BEAM * 0.5));
    // Slight keel rocker up at bow and stern heel
    const keelY = t < 0.14 ? Math.pow((0.14 - t) / 0.14, 1.7) * 0.78 : t > 0.9 ? ((t - 0.9) / 0.1) * 0.16 : 0.0;
    // Gentle classic sheer rise toward the plump bow and modest lift at stern
    const bowSheer = Math.pow(Math.max(0, 0.45 - t) / 0.45, 1.85) * 0.42;
    const sternSheer = Math.pow(Math.max(0, t - 0.72) / 0.28, 1.6) * 0.14;
    const deckY = TAKA_DECK_Y + bowSheer * 0.62 + sternSheer * 0.45;
    const bulwarkTopY = TAKA_HULL_HEIGHT + bowSheer * 0.85 + sternSheer * 0.6;
    const bilgeWidthFactor = 0.68 + 0.18 * Math.sin(t * Math.PI);
    const flareFactor = t < 0.3 ? 1.08 : 1.02;

    stations.push({
      z,
      halfBeam,
      keelY,
      deckY,
      bulwarkTopY,
      bilgeWidthFactor,
      flareFactor,
    });
  }
  return stations;
}

function sampleStationHalfBeam(stations: HullStation[], z: number): number {
  if (z <= stations[0].z) return stations[0].halfBeam;
  const last = stations[stations.length - 1];
  if (z >= last.z) return last.halfBeam;
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    if (z >= a.z && z <= b.z) {
      const f = (z - a.z) / (b.z - a.z);
      return a.halfBeam + (b.halfBeam - a.halfBeam) * f;
    }
  }
  return last.halfBeam;
}

function sampleStationDeckY(stations: HullStation[], z: number): number {
  if (z <= stations[0].z) return stations[0].deckY;
  const last = stations[stations.length - 1];
  if (z >= last.z) return last.deckY;
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    if (z >= a.z && z <= b.z) {
      const f = (z - a.z) / (b.z - a.z);
      return a.deckY + (b.deckY - a.deckY) * f;
    }
  }
  return last.deckY;
}

function makeSolidCanvasOrFallback(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  fallback: THREE.Texture,
  isColor: boolean,
): { tex: THREE.Texture; owned: boolean } {
  if (typeof document === 'undefined') {
    return { tex: fallback, owned: false };
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { tex: fallback, owned: false };
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return { tex, owned: true };
}

function createTakaTextures(fallbackPack: ProceduralTexturePack) {
  const owned: THREE.Texture[] = [];

  // Hand-painted weathered Karadeniz hull texture:
  // bottom dark antifouling/waterline -> petrol/navy blue hull -> weathered off-white band -> peeling bare wood & rust
  const hullResult = makeSolidCanvasOrFallback(
    512,
    256,
    (ctx, w, h) => {
      const rand = seededRand(99103);
      // Base weathered navy/petrol blue
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0.0, '#c8c4b7'); // weathered off-white upper bulwark band
      bg.addColorStop(0.24, '#bab4a4');
      bg.addColorStop(0.27, '#1d3c4d'); // dark petrol blue main hull
      bg.addColorStop(0.7, '#132837'); // deep navy blue
      bg.addColorStop(0.84, '#182428'); // salt & algae waterline grime
      bg.addColorStop(1.0, '#1e201e'); // dark bottom keel
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Horizontal wood plank seams
      for (let row = 0; row < 18; row++) {
        const y = (row / 18) * h;
        ctx.fillStyle = `rgba(6, 12, 18, ${0.26 + rand() * 0.2})`;
        ctx.fillRect(0, y, w, 2);
        // Subtle hand-painted plank variation
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(0, y + 2, w, h / 18 - 2);
      }

      // Thin faded dark-red / ochre rubbing boot stripe separating white & blue
      ctx.fillStyle = 'rgba(130, 56, 36, 0.72)';
      ctx.fillRect(0, h * 0.245, w, h * 0.025);

      // Peeling paint patches exposing damp aged brown timber
      for (let i = 0; i < 48; i++) {
        const px = rand() * w;
        const py = rand() * h * 0.88;
        const pw = 10 + rand() * 34;
        const ph = 4 + rand() * 14;
        ctx.fillStyle =
          rand() > 0.35
            ? `rgba(74, 52, 34, ${0.55 + rand() * 0.38})`
            : `rgba(102, 76, 52, ${0.42 + rand() * 0.32})`;
        ctx.fillRect(px, py, pw, ph);
      }

      // Salt crust & algae blotches near waterline
      for (let i = 0; i < 55; i++) {
        const sx = rand() * w;
        const sy = h * (0.68 + rand() * 0.28);
        ctx.fillStyle =
          rand() > 0.45
            ? `rgba(145, 165, 168, ${0.12 + rand() * 0.14})`
            : `rgba(38, 62, 48, ${0.18 + rand() * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 8 + rand() * 20, 4 + rand() * 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rust streaks dripping down from scuppers and iron fittings
      for (let i = 0; i < 16; i++) {
        const rx = rand() * w;
        const ry = h * (0.1 + rand() * 0.3);
        const rh = 24 + rand() * 68;
        const rg = ctx.createLinearGradient(rx, ry, rx, ry + rh);
        rg.addColorStop(0, 'rgba(118, 56, 26, 0.58)');
        rg.addColorStop(1, 'rgba(118, 56, 26, 0.0)');
        ctx.fillStyle = rg;
        ctx.fillRect(rx, ry, 2 + rand() * 4, rh);
      }
    },
    fallbackPack.woodMap,
    true,
  );
  if (hullResult.owned) owned.push(hullResult.tex);

  // Rusted weathered steel texture for winch gantry, sheaves, and drums
  const rustResult = makeSolidCanvasOrFallback(
    256,
    256,
    (ctx, w, h) => {
      const rand = seededRand(44812);
      ctx.fillStyle = '#333b42';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 90; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const rad = 6 + rand() * 28;
        const isRust = rand() > 0.32;
        ctx.fillStyle = isRust
          ? `rgba(${95 + Math.floor(rand() * 48)}, ${46 + Math.floor(rand() * 24)}, ${24 + Math.floor(rand() * 14)}, ${0.28 + rand() * 0.36})`
          : `rgba(22, 28, 34, ${0.22 + rand() * 0.25})`;
        ctx.beginPath();
        ctx.ellipse(x, y, rad, rad * (0.4 + rand() * 0.7), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle scratched edge streaks
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = `rgba(128, 138, 145, ${0.08 + rand() * 0.1})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x = rand() * w;
        const y = rand() * h;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 40, y + (rand() - 0.5) * 14);
        ctx.stroke();
      }
    },
    fallbackPack.wallBrickMap,
    true,
  );
  if (rustResult.owned) {
    rustResult.tex.wrapT = THREE.RepeatWrapping;
    owned.push(rustResult.tex);
  }

  // Diamond fishing net alpha texture (crisp alphaTest cutouts for mobile performance)
  const netResult = makeSolidCanvasOrFallback(
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = '#364b4b';
      ctx.lineWidth = 5;
      const step = 16;
      for (let i = -w; i <= w * 2; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(i, h);
        ctx.lineTo(i + h, 0);
        ctx.stroke();
      }
      // Knot highlights
      ctx.fillStyle = '#4e635d';
      for (let y = 0; y <= h; y += step) {
        for (let x = 0; x <= w; x += step) {
          ctx.fillRect(x - 2, y - 2, 4, 4);
        }
      }
    },
    fallbackPack.woodMap,
    true,
  );
  if (netResult.owned) {
    netResult.tex.wrapS = THREE.RepeatWrapping;
    netResult.tex.wrapT = THREE.RepeatWrapping;
    netResult.tex.repeat.set(3, 3);
    owned.push(netResult.tex);
  }

  return {
    hullMap: hullResult.tex,
    rustMap: rustResult.tex,
    netMap: netResult.tex,
    dispose: () => {
      for (const t of owned) t.dispose();
    },
  };
}

/**
 * Builds the outer hull shell, inner bulwark walls, gunwale cap rails, and planked working deck
 * as clean station-lofted indexed BufferGeometries.
 */
function buildLoftedHullGeometries(stations: HullStation[], damageStarboard: boolean) {
  // Profile cross-section from port bulwark top -> port deck -> port bilge -> keel -> stbd bilge -> stbd deck -> stbd bulwark top
  const rings = 9; // 4 port + 1 keel + 4 stbd
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const u = i / (stations.length - 1);
    // Starboard storm damage notches middle bulwark plank slightly down
    const stbdBulwarkDrop =
      damageStarboard && s.z > 0.2 && s.z < 3.4 ? 0.34 : 0.0;

    const pts: Array<[number, number, number]> = [
      [-s.halfBeam * s.flareFactor, s.bulwarkTopY, 0.0], // 0: port rail top
      [-s.halfBeam, s.deckY, 0.24], // 1: port deckline
      [-s.halfBeam * 0.94, s.keelY + (s.deckY - s.keelY) * 0.48, 0.56], // 2: port chine
      [-s.halfBeam * s.bilgeWidthFactor, s.keelY + 0.22, 0.82], // 3: port bilge
      [0, s.keelY, 1.0], // 4: keel
      [s.halfBeam * s.bilgeWidthFactor, s.keelY + 0.22, 0.82], // 5: stbd bilge
      [s.halfBeam * 0.94, s.keelY + (s.deckY - s.keelY) * 0.48, 0.56], // 6: stbd chine
      [s.halfBeam, s.deckY, 0.24], // 7: stbd deckline
      [s.halfBeam * s.flareFactor, s.bulwarkTopY - stbdBulwarkDrop, 0.0], // 8: stbd rail top
    ];

    for (let j = 0; j < rings; j++) {
      const [x, y, v] = pts[j];
      positions.push(x, y, s.z);
      // U = longitudinal length scaled cleanly, V = 0 top off-white -> 1 bottom keel
      uvs.push(u * 2.0, 1.0 - v);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < rings - 1; j++) {
      const a = i * rings + j;
      const b = a + 1;
      const c = (i + 1) * rings + j;
      const d = c + 1;
      // Outward-facing CCW winding
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();

  // Lofted flat working deck surface inside bulwarks
  const deckPos: number[] = [];
  const deckUvs: number[] = [];
  const deckIdx: number[] = [];
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const u = i / (stations.length - 1);
    const inset = Math.max(0.04, s.halfBeam - 0.14);
    deckPos.push(-inset, s.deckY, s.z);
    deckUvs.push(0, u * 4.0);
    deckPos.push(inset, s.deckY, s.z);
    deckUvs.push(1.5, u * 4.0);
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = (i + 1) * 2;
    const d = c + 1;
    deckIdx.push(a, c, b);
    deckIdx.push(b, c, d);
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(deckUvs, 2));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();

  // Thick stern transom cap closing the back cleanly
  const stern = stations[stations.length - 1];
  const transomShape = new THREE.Shape();
  transomShape.moveTo(-stern.halfBeam * stern.flareFactor, stern.bulwarkTopY);
  transomShape.lineTo(-stern.halfBeam, stern.deckY);
  transomShape.lineTo(-stern.halfBeam * stern.bilgeWidthFactor, stern.keelY + 0.22);
  transomShape.lineTo(0, stern.keelY);
  transomShape.lineTo(stern.halfBeam * stern.bilgeWidthFactor, stern.keelY + 0.22);
  transomShape.lineTo(stern.halfBeam, stern.deckY);
  transomShape.lineTo(stern.halfBeam * stern.flareFactor, stern.bulwarkTopY);
  transomShape.closePath();
  const transomGeo = new THREE.ExtrudeGeometry(transomShape, {
    depth: 0.22,
    bevelEnabled: false,
  });
  transomGeo.translate(0, 0, stern.z - 0.14);

  return { hullGeo, deckGeo, transomGeo };
}

/** Builds a draped curved cloth/net mesh hanging naturally between anchor control points. */
function buildDrapedNetMesh(
  topPoints: THREE.Vector3[],
  dropVectors: THREE.Vector3[],
  rows: number,
  mat: THREE.Material,
  seed: number,
): THREE.Mesh {
  const rand = seededRand(seed);
  const cols = topPoints.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const sagCurve = Math.sin(v * Math.PI) * 0.18;
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1);
      const top = topPoints[c];
      const drop = dropVectors[c];
      const ripple = Math.sin(u * Math.PI * 3.0 + v * 2.2) * 0.14 * v + (rand() - 0.5) * 0.06 * v;
      positions.push(
        top.x + drop.x * v + ripple,
        top.y + drop.y * Math.pow(v, 0.9) - sagCurve,
        top.z + drop.z * v + ripple * 0.6,
      );
      uvs.push(u * 2.4, v * 2.4);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Creates a small wooden slatted fish crate (upright or overturned).
 */
function createFishCrate(
  woodMat: THREE.Material,
  darkWoodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.58), darkWoodMat);
  base.position.y = 0.21;
  g.add(base);
  // Slatted upper rim bars for authentic working silhouette
  for (const sz of [-0.27, 0.27]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.09, 0.05), woodMat);
    slat.position.set(0, 0.42, sz);
    g.add(slat);
  }
  for (const sx of [-0.46, 0.46]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.6), woodMat);
    handle.position.set(sx, 0.39, 0);
    g.add(handle);
  }
  return g;
}

/**
 * Builds the 20 m Karadeniz wooden fishing taka (both hero hull, 5 m rear winch gantry tower,
 * small wooden wheelhouse with ajar door, fishing gear, and storm damage).
 */
function buildKaradenizTakaCore(
  textures: ProceduralTexturePack,
  isBeached: boolean,
): KaradenizTakaRig {
  const root = new THREE.Group();
  root.name = isBeached ? 'beached_karadeniz_taka' : 'storm_karadeniz_taka';

  const vessel = new THREE.Group();
  vessel.name = 'karadeniz_taka_vessel';
  root.add(vessel);

  const takaTex = createTakaTextures(textures);

  // Stylized-realistic Black Sea working vessel palette
  const hullMat = new THREE.MeshStandardMaterial({
    map: takaTex.hullMap,
    color: '#ffffff',
    roughness: 0.72,
    metalness: 0.06,
    side: THREE.DoubleSide, // Ensures inner bulwarks render solidly from deck angles
  });
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#5b4634', // Wet aged dark timber deck
    roughness: 0.78,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#3e2d20',
    roughness: 0.86,
    metalness: 0.04,
  });
  const offWhiteWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#b7b3a4', // Weathered off-white wheelhouse paint
    roughness: 0.78,
    metalness: 0.04,
  });
  const petrolWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#1e3e50', // Deep petrol-blue trim & cabin skirt
    roughness: 0.74,
    metalness: 0.08,
  });
  const rustSteelMat = new THREE.MeshStandardMaterial({
    map: takaTex.rustMap,
    color: '#9b8d83',
    roughness: 0.68,
    metalness: 0.58,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#262d33',
    roughness: 0.52,
    metalness: 0.76,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: '#2d3135',
    roughness: 0.44,
    metalness: 0.82,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#7f6c4f',
    roughness: 0.94,
    metalness: 0.0,
  });
  const netMat = new THREE.MeshStandardMaterial({
    map: takaTex.netMap,
    color: '#3a524d',
    roughness: 0.92,
    metalness: 0.0,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
  });
  const buoyOrangeMat = new THREE.MeshStandardMaterial({
    color: '#c25c28', // Muted weathered fishing buoy orange accent
    roughness: 0.56,
    metalness: 0.06,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#142632',
    roughness: 0.22,
    metalness: 0.45,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.wallBrickMap,
    color: '#3b4a52', // Wet dark coastal basalt rock
    roughness: 0.78,
    metalness: 0.06,
  });

  // 1) LOFTED 20 m x 5.5 m x 2.5 m HULL SHELL + DECK + TRANSOM
  const stations = buildHullStations();
  const { hullGeo, deckGeo, transomGeo } = buildLoftedHullGeometries(stations, isBeached);

  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.name = 'taka_hull_shell';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  vessel.add(hullMesh);

  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.name = 'taka_working_deck';
  deckMesh.receiveShadow = true;
  vessel.add(deckMesh);

  const transomMesh = new THREE.Mesh(transomGeo, hullMat);
  transomMesh.name = 'taka_stern_transom';
  transomMesh.castShadow = true;
  transomMesh.receiveShadow = true;
  vessel.add(transomMesh);

  // Heavy bottom keel beam, stern skeg, and rudder
  const keelBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 18.2), darkWoodMat);
  keelBeam.position.set(0, 0.16, 0.35);
  vessel.add(keelBeam);

  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.95), darkWoodMat);
  rudder.position.set(0, 0.72, 10.18);
  rudder.rotation.y = isBeached ? 0.24 : 0.0;
  vessel.add(rudder);

  // Prominent curved Black Sea bow stempost (baş bodoslama)
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.55, -9.45),
    new THREE.Vector3(0, 1.55, -9.85),
    new THREE.Vector3(0, 2.55, -9.98),
    new THREE.Vector3(0, 3.05, -9.94),
  ]);
  const stemPost = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 10, 0.18, 6, false),
    petrolWoodMat,
  );
  stemPost.castShadow = true;
  vessel.add(stemPost);

  // Thick bulwark cap rails & external wooden rubbing strakes on port & starboard
  for (const side of [-1, 1]) {
    const railPts: THREE.Vector3[] = [];
    const strakePts: THREE.Vector3[] = [];
    for (const s of stations) {
      const drop = isBeached && side === 1 && s.z > 0.2 && s.z < 3.4 ? 0.34 : 0;
      railPts.push(new THREE.Vector3(side * s.halfBeam * s.flareFactor, s.bulwarkTopY - drop, s.z));
      strakePts.push(new THREE.Vector3(side * (s.halfBeam + 0.05), s.deckY + 0.02, s.z));
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.095, 6, false), darkWoodMat);
    rail.castShadow = true;
    vessel.add(rail);

    const strakeCurve = new THREE.CatmullRomCurve3(strakePts);
    const strake = new THREE.Mesh(new THREE.TubeGeometry(strakeCurve, 18, 0.085, 5, false), darkWoodMat);
    vessel.add(strake);

    // Scupper / iron bulwark stanchion ribs along inside
    for (let z = -6.5; z <= 8.5; z += 2.5) {
      if (isBeached && side === 1 && z > 0.2 && z < 3.4) continue;
      const hb = sampleStationHalfBeam(stations, z);
      const dy = sampleStationDeckY(stations, z);
      const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.11), darkWoodMat);
      stanchion.position.set(side * (hb - 0.14), dy + 0.26, z);
      vessel.add(stanchion);
    }
  }

  // Storm-damaged splintered starboard plank scraps resting loose near damaged bulwark
  if (isBeached) {
    const scrapA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.8), darkWoodMat);
    scrapA.position.set(2.38, 2.12, 1.9);
    scrapA.rotation.set(0.08, -0.35, -0.22);
    vessel.add(scrapA);

    const scrapB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 1.35), petrolWoodMat);
    scrapB.position.set(2.68, 2.02, 2.7);
    scrapB.rotation.set(-0.14, 0.42, 0.45);
    vessel.add(scrapB);
  }

  // 2) HERO FEATURE — REAR FISHING-NET WINCH GANTRY TOWER (5.0 m above deck -> y = 2.0 .. 7.0 m)
  const winchTower = new THREE.Group();
  winchTower.name = 'taka_winch_gantry_tower';
  const aftDeckY = sampleStationDeckY(stations, 6.2);
  winchTower.position.set(0, aftDeckY, 6.25);
  // Subtle storm-damage lean on the gantry tower
  if (isBeached) {
    winchTower.rotation.z = 0.06;
    winchTower.rotation.x = -0.03;
  }
  vessel.add(winchTower);

  // Target tower height above deck: exactly 5.0 m (y = 0 .. 5.0 local inside winchTower)
  const towerH = TAKA_WINCH_HEIGHT - 0.28; // top crossbeam center at 4.72, top cap/sheaves at 5.00
  const baseHalfW = 1.98;
  const topHalfW = 1.66;
  const baseSpreadZ = 1.48; // Fore & aft A-frame leg span along deck

  const addBeamBetween = (
    parent: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    thicknessX: number,
    thicknessZ: number,
    mat: THREE.Material,
  ) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(thicknessX, len, thicknessZ), mat);
    beam.position.copy(mid);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    beam.castShadow = true;
    parent.add(beam);
    return beam;
  };

  for (const side of [-1, 1]) {
    const bx = side * baseHalfW;
    const tx = side * topHalfW;

    // Bolted steel deck mounting baseplates & triangular gusset flanges
    for (const fz of [-baseSpreadZ, baseSpreadZ]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.56), darkIronMat);
      plate.position.set(bx, 0.045, fz);
      winchTower.add(plate);

      const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.34), rustSteelMat);
      gusset.position.set(bx - side * 0.14, 0.26, fz);
      winchTower.add(gusset);
    }

    // Inclined fore & aft A-frame truss legs converging at top cap
    const foreBase = new THREE.Vector3(bx, 0.05, -baseSpreadZ);
    const aftBase = new THREE.Vector3(bx, 0.05, baseSpreadZ);
    const foreTop = new THREE.Vector3(tx, towerH, -0.18);
    const aftTop = new THREE.Vector3(tx, towerH, 0.22);

    addBeamBetween(winchTower, foreBase, foreTop, 0.2, 0.22, rustSteelMat);
    addBeamBetween(winchTower, aftBase, aftTop, 0.2, 0.22, rustSteelMat);

    // Side horizontal cross-bars forming steel truss bays
    for (const frac of [0.28, 0.58, 0.84]) {
      const pF = new THREE.Vector3().lerpVectors(foreBase, foreTop, frac);
      const pA = new THREE.Vector3().lerpVectors(aftBase, aftTop, frac);
      addBeamBetween(winchTower, pF, pA, 0.13, 0.13, rustSteelMat);
    }

    // Side X-diagonal bracing (starboard upper diagonal bent loose by storm)
    const pF1 = new THREE.Vector3().lerpVectors(foreBase, foreTop, 0.28);
    const pA1 = new THREE.Vector3().lerpVectors(aftBase, aftTop, 0.28);
    const pF2 = new THREE.Vector3().lerpVectors(foreBase, foreTop, 0.58);
    const pA2 = new THREE.Vector3().lerpVectors(aftBase, aftTop, 0.58);
    addBeamBetween(winchTower, pF1, pA2, 0.09, 0.09, rustSteelMat);
    addBeamBetween(winchTower, pA1, pF2, 0.09, 0.09, rustSteelMat);

    const pF3 = new THREE.Vector3().lerpVectors(foreBase, foreTop, 0.84);
    const pA3 = new THREE.Vector3().lerpVectors(aftBase, aftTop, 0.84);
    if (isBeached && side === 1) {
      // Storm-bent broken diagonal sticking slightly outward
      const bentEnd = new THREE.Vector3(pA3.x + 0.28, pA3.y - 0.18, pA3.z + 0.35);
      addBeamBetween(winchTower, pF2, bentEnd, 0.085, 0.085, rustSteelMat);
    } else {
      addBeamBetween(winchTower, pF2, pA3, 0.09, 0.09, rustSteelMat);
      addBeamBetween(winchTower, pA2, pF3, 0.09, 0.09, rustSteelMat);
    }
  }

  // Heavy top gantry crossbeam, twin steel I-flanges, and rear overhanging net-hauling boom
  const topBeam = new THREE.Mesh(
    new THREE.BoxGeometry(topHalfW * 2 + 0.65, 0.28, 0.58),
    rustSteelMat,
  );
  topBeam.position.set(0, towerH + 0.08, 0.02);
  topBeam.castShadow = true;
  winchTower.add(topBeam);

  // Subtle top steel crown bracket reaching exact 5.0 m above deck
  const crownCap = new THREE.Mesh(new THREE.BoxGeometry(topHalfW * 2 + 0.32, 0.08, 0.68), darkIronMat);
  crownCap.position.set(0, towerH + 0.24, 0.02);
  winchTower.add(crownCap);

  // Rear diagonal cross-brace connecting port & starboard towers at mid-upper height
  addBeamBetween(
    winchTower,
    new THREE.Vector3(-baseHalfW + 0.15, 2.75, 0.55),
    new THREE.Vector3(topHalfW - 0.05, towerH - 0.05, 0.18),
    0.1,
    0.1,
    rustSteelMat,
  );
  addBeamBetween(
    winchTower,
    new THREE.Vector3(baseHalfW - 0.15, 2.75, 0.55),
    new THREE.Vector3(-topHalfW + 0.05, towerH - 0.05, 0.18),
    0.1,
    0.1,
    rustSteelMat,
  );

  // 3 heavy iron pulley sheaves / blocks suspended under top crossbeam
  for (const sx of [-1.22, 0, 1.22]) {
    const blockGrp = new THREE.Group();
    blockGrp.position.set(sx, towerH - 0.24, sx === 0 ? 0.36 : 0.04);
    if (isBeached && sx === 1.22) blockGrp.rotation.z = -0.32;

    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.3), darkIronMat);
    cheekL.position.x = -0.1;
    blockGrp.add(cheekL);
    const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.3), darkIronMat);
    cheekR.position.x = 0.1;
    blockGrp.add(cheekR);

    const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), rustSteelMat);
    sheave.rotation.z = Math.PI / 2;
    sheave.position.y = -0.06;
    blockGrp.add(sheave);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 6), darkIronMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.y = -0.06;
    blockGrp.add(pin);

    winchTower.add(blockGrp);
  }

  // Mechanical Double-Drum Winch Assembly bolted firmly to aft working deck
  const winchDeckZ = 4.42;
  const winchY = sampleStationDeckY(stations, winchDeckZ);
  const winchUnit = new THREE.Group();
  winchUnit.name = 'taka_deck_winch_drums';
  winchUnit.position.set(0, winchY, winchDeckZ);
  vessel.add(winchUnit);

  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.18, 1.18), darkIronMat);
  bedFrame.position.y = 0.09;
  winchUnit.add(bedFrame);

  for (const fx of [-1.22, 0, 1.22]) {
    const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.72), rustSteelMat);
    stanchion.position.set(fx, 0.56, 0);
    stanchion.castShadow = true;
    winchUnit.add(stanchion);
  }

  // Twin steel cable drums with outer flanges & dark wound wire coils
  for (const dx of [-0.61, 0.61]) {
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 10), cableMat);
    spool.rotation.z = Math.PI / 2;
    spool.position.set(dx, 0.62, 0);
    winchUnit.add(spool);

    for (const edge of [-0.46, 0.46]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 10), rustSteelMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(dx + edge, 0.62, 0);
      winchUnit.add(flange);
    }
  }

  // Gearbox cover & brake handwheel on port flank of winch
  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.62), petrolWoodMat);
  gearbox.position.set(-1.52, 0.52, 0);
  winchUnit.add(gearbox);

  const brakeWheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 10), darkIronMat);
  brakeWheel.rotation.y = Math.PI / 2;
  brakeWheel.position.set(-1.76, 0.76, 0.14);
  winchUnit.add(brakeWheel);

  // Thick steel hauling cables connecting winch drums up to gantry sheaves (one snapped & hanging!)
  const addCable = (pts: THREE.Vector3[], radius = 0.035) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 5, false), cableMat);
    vessel.add(mesh);
  };

  // Port taut hauling cable from port drum -> port gantry sheave -> trailing aft net
  addCable([
    new THREE.Vector3(-0.61, winchY + 0.85, winchDeckZ + 0.15),
    new THREE.Vector3(-1.22, aftDeckY + towerH - 0.3, 6.29),
    new THREE.Vector3(-1.32, aftDeckY + 2.2, 7.6),
    new THREE.Vector3(-1.25, aftDeckY + 0.45, 8.9),
  ]);

  // Center slack sagging steel cable from drum to center sheave
  addCable([
    new THREE.Vector3(0.0, winchY + 0.78, winchDeckZ + 0.25),
    new THREE.Vector3(0.0, aftDeckY + towerH * 0.46, 5.45),
    new THREE.Vector3(0.0, aftDeckY + towerH - 0.28, 6.61),
    new THREE.Vector3(0.28, aftDeckY + 2.35, 7.45),
    new THREE.Vector3(0.18, aftDeckY + 0.55, 8.85),
  ]);

  // Starboard storm-snapped cable whipping loosely down onto aft deck
  if (isBeached) {
    addCable([
      new THREE.Vector3(0.61, winchY + 0.82, winchDeckZ + 0.1),
      new THREE.Vector3(1.18, aftDeckY + 1.45, 5.15),
      new THREE.Vector3(1.65, aftDeckY + 0.18, 4.9),
      new THREE.Vector3(2.05, aftDeckY + 0.1, 3.65),
    ]);
    addCable([
      new THREE.Vector3(1.22, aftDeckY + towerH - 0.3, 6.29),
      new THREE.Vector3(1.55, aftDeckY + 3.1, 6.85),
      new THREE.Vector3(1.92, aftDeckY + 1.4, 6.35),
      new THREE.Vector3(2.15, aftDeckY + 0.14, 5.85),
    ]);
  } else {
    addCable([
      new THREE.Vector3(0.61, winchY + 0.85, winchDeckZ + 0.15),
      new THREE.Vector3(1.22, aftDeckY + towerH - 0.3, 6.29),
      new THREE.Vector3(1.3, aftDeckY + 1.9, 7.8),
    ]);
  }

  // Large draped/tangled fishing nets over top crossbeam, sheaves, and spilling onto aft deck
  const netGantryMain = buildDrapedNetMesh(
    [
      new THREE.Vector3(-1.45, towerH + 0.2, 0.25),
      new THREE.Vector3(-0.7, towerH + 0.22, 0.22),
      new THREE.Vector3(0.15, towerH + 0.2, 0.3),
      new THREE.Vector3(0.95, towerH + 0.18, 0.18),
    ],
    [
      new THREE.Vector3(-0.18, -3.15, 0.85),
      new THREE.Vector3(-0.08, -3.95, 1.42),
      new THREE.Vector3(0.12, -3.55, 1.15),
      new THREE.Vector3(0.28, -2.55, 0.65),
    ],
    6,
    netMat,
    551,
  );
  winchTower.add(netGantryMain);

  const netSideHang = buildDrapedNetMesh(
    [
      new THREE.Vector3(1.42, towerH + 0.02, -0.08),
      new THREE.Vector3(1.78, towerH - 0.05, 0.12),
      new THREE.Vector3(1.88, towerH - 0.18, 0.36),
    ],
    [
      new THREE.Vector3(0.35, -3.6, -0.45),
      new THREE.Vector3(0.58, -4.15, 0.12),
      new THREE.Vector3(0.45, -3.15, 0.65),
    ],
    5,
    netMat,
    773,
  );
  winchTower.add(netSideHang);

  // Heavy piled fishing net mound on aft working deck
  const netPileA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), netMat);
  netPileA.scale.set(1.55, 0.55, 1.3);
  netPileA.position.set(-0.55, aftDeckY + 0.36, 7.95);
  vessel.add(netPileA);

  const netPileB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), darkWoodMat);
  netPileB.scale.set(1.25, 0.42, 1.05);
  netPileB.position.set(-0.48, aftDeckY + 0.24, 7.9);
  vessel.add(netPileB);

  // 3) SMALL OLD WOODEN WHEELHOUSE / CABIN (compact working pilothouse forward of midships)
  const cabZ = -1.25;
  const cabDeckY = sampleStationDeckY(stations, cabZ);
  const cabin = new THREE.Group();
  cabin.name = 'taka_wheelhouse_cabin';
  cabin.position.set(0, cabDeckY, cabZ);
  vessel.add(cabin);

  const cabW = 3.15;
  const cabD = 3.65;
  const cabH = 2.22;

  // Lower petrol-blue skirt + upper weathered off-white planking
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.86, cabD), petrolWoodMat);
  cabBase.position.y = 0.43;
  cabBase.castShadow = true;
  cabBase.receiveShadow = true;
  cabin.add(cabBase);

  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.06, cabH - 0.84, cabD - 0.06), offWhiteWoodMat);
  cabUpper.position.y = 0.86 + (cabH - 0.84) * 0.5;
  cabUpper.castShadow = true;
  cabUpper.receiveShadow = true;
  cabin.add(cabUpper);

  // Dark recessed wheelhouse windscreens (3 front panes + side panes)
  for (const wx of [-0.92, 0, 0.92]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.08), windowGlassMat);
    pane.position.set(wx, 1.56, -cabD * 0.5 - 0.01);
    cabin.add(pane);
  }
  for (const side of [-1, 1]) {
    for (const wz of [-0.88, 0.25]) {
      const sidePane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.78), windowGlassMat);
      sidePane.position.set(side * (cabW * 0.5 - 0.02), 1.56, wz);
      cabin.add(sidePane);
    }
  }

  // Partially ajar hinged wooden wheelhouse door on aft bulkhead (facing working deck & winch)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.72, 0.14), darkWoodMat);
  doorFrame.position.set(0.75, 0.88, cabD * 0.5 - 0.02);
  cabin.add(doorFrame);

  const wheelhouseDoor = new THREE.Group();
  wheelhouseDoor.name = 'taka_wheelhouse_door';
  wheelhouseDoor.position.set(0.38, 0.04, cabD * 0.5 + 0.04);
  wheelhouseDoor.rotation.y = isBeached ? -0.78 : -0.15; // Noticeably ajar after storm impact
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.64, 0.08), petrolWoodMat);
  doorLeaf.position.set(0.36, 0.82, 0);
  wheelhouseDoor.add(doorLeaf);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.1), windowGlassMat);
  doorGlass.position.set(0.36, 1.24, 0);
  wheelhouseDoor.add(doorGlass);
  cabin.add(wheelhouseDoor);

  // Sloped overhanging cabin roof with rain flue & short navigation mast stub
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.42, 0.18, cabD + 0.52), darkWoodMat);
  roof.position.set(0, cabH + 0.08, 0.05);
  roof.rotation.x = 0.04;
  roof.castShadow = true;
  cabin.add(roof);

  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.12, 8), rustSteelMat);
  flue.position.set(-0.98, cabH + 0.62, 0.68);
  cabin.add(flue);

  const flueCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), darkIronMat);
  flueCap.position.set(-0.98, cabH + 1.24, 0.68);
  cabin.add(flueCap);

  // Short mast stub atop wheelhouse (kept below 5 m gantry height so winch remains HERO silhouette!)
  const navMast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 1.45, 7), offWhiteWoodMat);
  navMast.position.set(0.0, cabH + 0.82, -0.58);
  if (isBeached) navMast.rotation.z = -0.14;
  cabin.add(navMast);

  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.18), offWhiteWoodMat);
  radarBar.position.set(0.0, cabH + 1.42, -0.58);
  radarBar.rotation.y = 0.42;
  cabin.add(radarBar);

  // Weathered muted orange lifering hung on cabin side
  const lifering = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.085, 7, 12), buoyOrangeMat);
  lifering.rotation.y = Math.PI / 2;
  lifering.position.set(cabW * 0.5 + 0.06, 1.22, 1.1);
  cabin.add(lifering);

  // Engine / cargo hatch cover between cabin and winch
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 2.2), darkWoodMat);
  hatch.position.set(0, sampleStationDeckY(stations, 2.1) + 0.17, 2.1);
  vessel.add(hatch);

  // 4) BOW HARDWARE & DECK FISHING GEAR (scaled to 20 m working boat)
  const bowDeckY = sampleStationDeckY(stations, -6.2);
  const windlass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 8), darkIronMat);
  windlass.rotation.z = Math.PI / 2;
  windlass.position.set(0, bowDeckY + 0.36, -6.6);
  vessel.add(windlass);

  for (const bx of [-0.62, 0.62]) {
    const bitt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.56, 7), darkIronMat);
    bitt.position.set(bx, bowDeckY + 0.28, -7.8);
    vessel.add(bitt);
  }

  // Heavy anchor hanging against port bow cheek
  const anchorShank = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.12, 0.14), darkIronMat);
  anchorShank.position.set(-1.38, 1.68, -8.35);
  anchorShank.rotation.set(0.18, 0.25, 0.35);
  vessel.add(anchorShank);

  const anchorFluke = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.075, 5, 8, Math.PI), darkIronMat);
  anchorFluke.position.set(-1.46, 1.22, -8.35);
  anchorFluke.rotation.z = Math.PI + 0.35;
  vessel.add(anchorFluke);

  // Coiled hemp rope reel/spool on forward deck
  for (const [rx, rz] of [
    [-1.42, -4.6],
    [1.68, 3.2],
  ] as const) {
    const ry = sampleStationDeckY(stations, rz);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.68, 8), ropeMat);
    spool.rotation.z = Math.PI / 2;
    spool.position.set(rx, ry + 0.38, rz);
    vessel.add(spool);
    for (const edge of [-0.36, 0.36]) {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 8), darkWoodMat);
      fl.rotation.z = Math.PI / 2;
      fl.position.set(rx + edge, ry + 0.38, rz);
      vessel.add(fl);
    }
  }

  // Wooden fish crates (mix of upright stacked & storm-overturned!)
  const crateSpecs: Array<{ x: number; z: number; ry: number; rx?: number; rz?: number; yOff?: number }> = [
    { x: -1.62, z: 2.3, ry: 0.14 },
    { x: -1.58, z: 2.32, ry: -0.22, yOff: 0.42 }, // Stacked
    { x: 1.55, z: -4.2, ry: 0.55 },
    { x: 1.48, z: 1.75, ry: 0.9, rz: isBeached ? 1.45 : 0 }, // Overturned on starboard deck
    { x: -0.2, z: -5.1, ry: -0.4, rx: isBeached ? 0.92 : 0 }, // Tumbled bow crate
    { x: 1.15, z: 8.15, ry: 0.38, rz: isBeached ? -1.35 : 0 }, // Overturned stern crate
  ];
  for (const c of crateSpecs) {
    const crate = createFishCrate(deckMat, darkWoodMat);
    crate.position.set(c.x, sampleStationDeckY(stations, c.z) + (c.yOff ?? 0), c.z);
    crate.rotation.set(c.rx ?? 0, c.ry, c.rz ?? 0);
    vessel.add(crate);
  }

  // Limited muted orange buoys (clustered on deck & tangled in aft net)
  const buoySpecs: Array<[number, number, number, number]> = [
    [-1.48, 6.95, 0.28, 0.28],
    [-1.08, 7.22, 0.24, 0.24],
    [1.62, 5.15, 0.26, 0.26],
    [1.82, 0.45, 0.22, 0.22],
    [-1.25, -3.9, 0.24, 0.24],
    [0.85, 8.65, 0.25, 0.25],
  ];
  for (const [bx, bz, rad, yOff] of buoySpecs) {
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(rad, 8, 7), buoyOrangeMat);
    buoy.scale.set(1.0, 1.35, 1.0);
    buoy.position.set(bx, sampleStationDeckY(stations, bz) + yOff, bz);
    vessel.add(buoy);
  }

  // 5) GROUNDED SHORE ROCK BED, CONTROLLED AMBER ACCENT & COASTAL SURF FOAM (beached wreck variant)
  let rocksGroup: THREE.Group | null = null;
  let amberLight: THREE.PointLight | null = null;
  let surfFoamMesh: THREE.Mesh | null = null;
  let surfFoamMat: THREE.MeshBasicMaterial | null = null;

  if (isBeached) {
    // Tilt vessel solidly toward the street (local +X -> west toward shore viewer)
    vessel.rotation.z = -0.22; // ~12.6° storm list toward viewer so deck, cabin & winch read clearly
    vessel.rotation.x = 0.045; // Bow slightly higher on rocky shelf

    // Restrained warm amber cabin/bulkhead work lamp glowing softly out the ajar wheelhouse door
    const amberBulbMat = new THREE.MeshBasicMaterial({ color: '#ffbd69' });
    const bulkheadLamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.14), amberBulbMat);
    bulkheadLamp.position.set(0.75, 1.88, cabD * 0.5 + 0.08);
    cabin.add(bulkheadLamp);

    amberLight = new THREE.PointLight('#ffa94d', 2.4, 11.5, 1.6);
    amberLight.castShadow = false;
    amberLight.position.set(0.75, 1.95, cabD * 0.5 + 0.65);
    cabin.add(amberLight);

    // Subtle secondary unlit-amber glow hint near aft winch housing
    const aftAmberMat = new THREE.MeshBasicMaterial({ color: '#e69546' });
    const aftMarker = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), aftAmberMat);
    aftMarker.position.set(1.38, 1.15, 0.12);
    winchUnit.add(aftMarker);

    rocksGroup = new THREE.Group();
    rocksGroup.name = 'taka_grounded_shore_rocks';
    root.add(rocksGroup);

    const rockSpecs: Array<[number, number, number, number, number, number, number]> = [
      // Heavy coastal boulders cradling the listed keel & lower bilge down into the seabed
      [-2.1, -0.78, -6.4, 2.3, 1.45, 2.6, 0.4],
      [2.2, -0.92, -4.8, 2.5, 1.55, 2.8, 1.2],
      [-2.4, -0.82, -1.2, 2.7, 1.5, 3.1, 2.1],
      [2.6, -0.95, 1.4, 2.4, 1.45, 2.6, 0.8],
      [-2.3, -0.75, 4.8, 2.8, 1.55, 3.0, 1.6],
      [2.0, -0.88, 7.6, 2.5, 1.45, 2.7, 2.6],
      [-1.0, -0.95, -9.2, 2.2, 1.35, 2.2, 0.2],
      [0.4, -0.98, 9.6, 2.4, 1.38, 2.4, 1.9],
      // Low flanking reef stones merging seamlessly into coastal sea foam
      [3.6, -1.05, -2.1, 1.85, 1.05, 2.1, 0.5],
      [3.4, -1.08, 4.2, 1.95, 1.0, 2.2, 1.4],
      [-3.7, -0.95, 2.1, 1.65, 1.15, 1.95, 2.3],
    ];
    for (const [rx, ry, rz, sx, sy, sz, rot] of rockSpecs) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), rockMat);
      rock.scale.set(sx, sy, sz);
      rock.position.set(rx, ry, rz);
      rock.rotation.set(rot * 0.2, rot, rot * 0.15);
      rock.castShadow = true;
      rock.receiveShadow = true;
      rocksGroup.add(rock);
    }

    // Grounded storm wreck fragments resting solidly among the coastal boulders facing shore
    const plankA = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 2.75), petrolWoodMat);
    plankA.position.set(4.15, -0.18, 0.85);
    plankA.rotation.set(0.18, 0.42, -0.26);
    rocksGroup.add(plankA);

    const plankB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 2.15), offWhiteWoodMat);
    plankB.position.set(4.35, -0.35, 3.6);
    plankB.rotation.set(-0.14, -0.58, 0.18);
    rocksGroup.add(plankB);

    const rockBuoy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), buoyOrangeMat);
    rockBuoy.scale.set(1.0, 1.25, 1.0);
    rockBuoy.position.set(3.85, -0.05, 5.15);
    rocksGroup.add(rockBuoy);

    // Coastal surf foam collar lapping around the grounded hull and shore boulders (y = -0.58 local -> -1.20 world)
    surfFoamMat = new THREE.MeshBasicMaterial({
      map: textures.lightPool,
      color: '#7da6ba',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    surfFoamMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 27.5), surfFoamMat);
    surfFoamMesh.name = 'taka_shore_surf_foam';
    surfFoamMesh.rotation.x = -Math.PI / 2;
    surfFoamMesh.position.set(0.2, -0.58, 0.0);
    root.add(surfFoamMesh);
  }

  const dispose = () => {
    takaTex.dispose();
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!seenGeo.has(obj.geometry)) {
          seenGeo.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!seenMat.has(m)) {
            seenMat.add(m);
            m.dispose();
          }
        }
      }
    });
  };

  return {
    root,
    vessel,
    winchTower,
    wheelhouseDoor,
    rocksGroup,
    amberLight,
    surfFoamMesh,
    surfFoamMat,
    dispose,
  };
}

/** Creates the grounded, storm-damaged 20 m Black Sea fishing taka on shore rocks. */
export function createBeachedKaradenizTaka(textures: ProceduralTexturePack): KaradenizTakaRig {
  return buildKaradenizTakaCore(textures, true);
}

/**
 * Creates the Stage 1 storm-sinking version of the exact same 20 m Karadeniz fishing taka
 * with animated deck flooding water and hull-sized foaming wake ring.
 */
export function createStormKaradenizTaka(textures: ProceduralTexturePack): StormSinkingBoatRig {
  const taka = buildKaradenizTakaCore(textures, false);

  const bilgeWaterMat = new THREE.MeshStandardMaterial({
    color: '#0d2e3d',
    roughness: 0.18,
    metalness: 0.55,
    transparent: true,
    opacity: 0.82,
  });
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 17.6), bilgeWaterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(0, TAKA_DECK_Y + 0.08, 0.2);
  taka.root.add(waterPlane);

  const foamMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#88adc0',
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const foamRing = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 27.5), foamMat);
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.set(0, 0.65, 0);
  taka.root.add(foamRing);

  const dispose = () => {
    waterPlane.geometry.dispose();
    bilgeWaterMat.dispose();
    foamRing.geometry.dispose();
    foamMat.dispose();
    taka.dispose();
  };

  return {
    root: taka.root,
    waterPlane,
    foamRing,
    foamMat,
    dispose,
  };
}
