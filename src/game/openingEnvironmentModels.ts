import * as THREE from 'three';
import {
  COASTAL_FOOTPATH_WAYPOINTS,
  COASTAL_PATH_FLAGSTONES,
  OPENING_PUDDLE_SPECS,
  OPENING_WRECK_DEBRIS_POINTS,
} from './openingEnvironment';
import type { ProceduralTexturePack } from './textures';

export interface StormSinkingBoatRig {
  root: THREE.Group;
  waterPlane: THREE.Mesh;
  foamRing: THREE.Mesh;
  foamMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

/**
 * Stylized-realistic small coastal wooden boat with matching interior/exterior hull geometry,
 * structural timber ribs, thwarts, broken gunwale section, snapped mast stub, slack ropes,
 * iron cleats, and rising interior bilge water plane. Used in Stage 1 (storm sinking).
 */
export function createStormSinkingBoat(textures: ProceduralTexturePack): StormSinkingBoatRig {
  const root = new THREE.Group();
  root.name = 'opening_storm_sinking_boat';

  const hullExtMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#344c59', // Weathered petrol-blue coastal paint
    roughness: 0.78,
    metalness: 0.08,
  });
  const hullIntMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#4c3a2b', // Wet dark timber interior planks
    roughness: 0.86,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#2c3d47',
    roughness: 0.84,
    metalness: 0.08,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#806d4d',
    roughness: 0.96,
    metalness: 0.0,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#232b31',
    roughness: 0.45,
    metalness: 0.82,
  });
  const bilgeWaterMat = new THREE.MeshStandardMaterial({
    color: '#0d2e3d',
    roughness: 0.14,
    metalness: 0.65,
    transparent: true,
    opacity: 0.84,
  });

  // 1) Consistent open-hull shell (bottom keel + curved sides + transom + bow stem)
  const hullBottom = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 4.15), hullExtMat);
  hullBottom.position.set(0, 0.08, 0);
  hullBottom.castShadow = true;
  root.add(hullBottom);

  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 4.45), trimMat);
  keel.position.set(0, -0.05, 0);
  root.add(keel);

  // Inner planked deck floor matching interior/exterior dimensions
  const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 3.85), hullIntMat);
  innerFloor.position.set(0, 0.19, 0);
  root.add(innerFloor);

  // Port & starboard curved hull sides (starboard gunwale partially damaged!)
  for (const side of [-1, 1]) {
    const extWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 4.1), hullExtMat);
    extWall.position.set(side * 0.74, 0.52, 0.05);
    extWall.rotation.z = side * -0.14;
    extWall.castShadow = true;
    root.add(extWall);

    const intWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 3.9), hullIntMat);
    intWall.position.set(side * 0.66, 0.52, 0.05);
    intWall.rotation.z = side * -0.14;
    root.add(intWall);

    // Gunwale rail (missing middle splintered section on starboard side)
    if (side === -1) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 4.15), trimMat);
      rail.position.set(side * 0.81, 0.94, 0.05);
      root.add(rail);
    } else {
      const railA = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 1.5), trimMat);
      railA.position.set(side * 0.81, 0.94, -1.25);
      root.add(railA);
      const railB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 1.35), trimMat);
      railB.position.set(side * 0.81, 0.91, 1.42);
      railB.rotation.x = 0.08;
      root.add(railB);
    }
  }

  // Angled bow prow + flat stern transom
  for (const side of [-1, 1]) {
    const bowWing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 1.12), hullExtMat);
    bowWing.position.set(side * 0.38, 0.56, -2.32);
    bowWing.rotation.y = side * -0.58;
    bowWing.rotation.x = -0.14;
    root.add(bowWing);
  }
  const transom = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.84, 0.16), hullExtMat);
  transom.position.set(0, 0.52, 2.06);
  root.add(transom);

  // Structural interior ribs + 3 wooden thwart benches
  for (const rz of [-1.4, -0.5, 0.45, 1.35]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.12), trimMat);
    rib.position.set(0, 0.24, rz);
    root.add(rib);
  }
  for (const tz of [-1.15, 0.1, 1.35]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.075, 0.36), hullIntMat);
    bench.position.set(0, 0.62, tz);
    if (tz === 0.1) bench.rotation.z = 0.09; // Slightly shifted/loosened mid bench
    root.add(bench);
  }

  // Short snapped wooden mast stub & dangling slack hemp rigging ropes
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 2.05, 8), hullIntMat);
  mast.position.set(0, 1.5, -0.78);
  mast.rotation.z = 0.14;
  mast.rotation.x = 0.08;
  root.add(mast);

  const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), ironMat);
  cleat.position.set(0, 0.99, -2.55);
  root.add(cleat);

  const ropeCurveA = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 2.18, -0.68),
    new THREE.Vector3(0.55, 1.35, -0.15),
    new THREE.Vector3(0.76, 0.85, 0.45),
    new THREE.Vector3(0.95, 0.32, 0.82),
  ]);
  const ropeA = new THREE.Mesh(new THREE.TubeGeometry(ropeCurveA, 14, 0.025, 6, false), ropeMat);
  root.add(ropeA);

  const ropeCurveB = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 2.08, -0.72),
    new THREE.Vector3(-0.42, 1.38, -1.55),
    new THREE.Vector3(-0.18, 0.98, -2.42),
  ]);
  const ropeB = new THREE.Mesh(new THREE.TubeGeometry(ropeCurveB, 12, 0.024, 6, false), ropeMat);
  root.add(ropeB);

  // Small iron mooring ring & lantern hook stub near bow (quiet thematic echo, unlit)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), ironMat);
  ring.position.set(0, 0.72, -2.76);
  root.add(ring);

  // Rising bilge water flooding the interior hull during sinking
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 3.85), bilgeWaterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(0, 0.28, 0);
  root.add(waterPlane);

  // Subtle foaming wake ring hugging the hull waterline
  const foamMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#88adc0',
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const foamRing = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 7.6), foamMat);
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.set(0, 0.14, 0);
  root.add(foamRing);

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  };

  return { root, waterPlane, foamRing, foamMat, dispose };
}

export interface OpeningEnvironmentRig {
  root: THREE.Group;
  shoreFoamMat: THREE.MeshBasicMaterial;
  shoreFoamMesh: THREE.Mesh;
  dispose: () => void;
}

function seededRandEnv(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function makeEnvCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  fallback: THREE.Texture,
  repeatX = 1,
  repeatY = 1,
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
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return { tex, owned: true };
}

/** Builds a continuous curved ground ribbon mesh along a CatmullRomCurve3 centerline. */
function buildFootpathRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
  baseY: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    // Slight natural width modulation so path feels hand-worn, never machined
    const halfW = width * 0.5 * (0.9 + Math.sin(t * Math.PI * 5.0) * 0.08 + (t < 0.16 ? 0.28 * (1 - t / 0.16) : 0));
    const y = baseY + t * 0.022;
    const leftPt = p.clone().addScaledVector(right, -halfW);
    const rightPt = p.clone().addScaledVector(right, halfW);

    positions.push(leftPt.x, y, leftPt.z);
    positions.push(rightPt.x, y, rightPt.z);
    uvs.push(0, t * 5.5);
    uvs.push(1, t * 5.5);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = (i + 1) * 2;
    const d = c + 1;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Grounded stylized-realistic props uniting Locations 2 (Shore Awakening),
 * 3 (Shipwreck & Anı Feneri), and 4 (Rising Coastal Path to Melahat's House)
 * into one continuous wet coastal world with zero colliding obstacles.
 */
export function createOpeningEnvironmentGroup(
  textures: ProceduralTexturePack,
): OpeningEnvironmentRig {
  const root = new THREE.Group();
  root.name = 'opening_coastal_environment';
  const ownedTextures: THREE.Texture[] = [];

  // Hand-painted wet coastal sand (dark muted driftwood taupe blending into moonlight night)
  const sandTexRes = makeEnvCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rand = seededRandEnv(73211);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, '#4f4638'); // slightly drier upper sand near path/street
      grad.addColorStop(0.55, '#3b362d'); // damp dark coastal sand
      grad.addColorStop(1.0, '#222b2e'); // wet tidal shoreline sand
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Faint curved tidal ripples
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = `rgba(18, 22, 24, ${0.14 + rand() * 0.1})`;
        ctx.lineWidth = 2 + rand() * 2;
        ctx.beginPath();
        const x = rand() * w;
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 12, h * 0.35, x - 12, h * 0.65, x + 6, h);
        ctx.stroke();
      }
      // Fine sand grain & dark rounded pebble flecks
      for (let i = 0; i < 1100; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const rad = 0.8 + rand() * 1.8;
        ctx.fillStyle =
          rand() > 0.48
            ? `rgba(128, 114, 92, ${0.12 + rand() * 0.14})`
            : `rgba(28, 26, 22, ${0.16 + rand() * 0.22})`;
        ctx.fillRect(px, py, rad, rad);
      }
    },
    textures.cobbleMap,
    1,
    1,
  );
  if (sandTexRes.owned) ownedTextures.push(sandTexRes.tex);

  // Packed wet dirt & gravel texture for the winding coastal footpath
  const dirtTexRes = makeEnvCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rand = seededRandEnv(55109);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, '#252622'); // soft muddy/mossy left edge
      grad.addColorStop(0.22, '#4d4132'); // packed damp earth path
      grad.addColorStop(0.5, '#594b39'); // slightly worn center trail
      grad.addColorStop(0.78, '#4a3e30');
      grad.addColorStop(1.0, '#252622'); // soft muddy/mossy right edge
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 700; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const r = 1 + rand() * 2.4;
        ctx.fillStyle =
          rand() > 0.52
            ? `rgba(138, 128, 110, ${0.16 + rand() * 0.18})`
            : `rgba(26, 20, 16, ${0.18 + rand() * 0.24})`;
        ctx.fillRect(px, py, r, r * 0.85);
      }
    },
    textures.cobbleMap,
    1,
    1,
  );
  if (dirtTexRes.owned) ownedTextures.push(dirtTexRes.tex);

  // 0a) Sculpted Wet Sandy Beach Cove ("Kumsal") covering awakening spot (2.4, 7.4) & wreck edge
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandTexRes.tex,
    color: '#b8aa95',
    roughness: 0.72,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  // Main flat walkable sand blanket spanning z: -1.6 .. 18.8, x: -1.4 .. 5.8
  const beachGeo = new THREE.PlaneGeometry(7.2, 20.4, 14, 24);
  beachGeo.rotateX(-Math.PI / 2);
  const bPos = beachGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const lx = bPos.getX(i); // -3.6 .. +3.6 (world x = 2.2 + lx)
    const lz = bPos.getZ(i); // -10.2 .. +10.2 (world z = 8.6 + lz)
    const uX = (lx + 3.6) / 7.2; // 0 = west edge, 1 = sea edge
    const uZ = (lz + 10.2) / 20.4; // 0 = north, 1 = south
    // Organic curved west edge tapering smoothly into the cobblestone street
    if (uX < 0.18) {
      const waveOffset = Math.sin(uZ * Math.PI * 3.0) * 0.65 + Math.cos(uZ * Math.PI * 1.6) * 0.45;
      bPos.setX(i, lx + waveOffset * (1 - uX / 0.18));
    }
    // Gentle crown/slope dipping smoothly slightly at west feather and east sea apron
    const westFeather = uX < 0.12 ? -0.02 * (1 - uX / 0.12) : 0;
    const northSouthFeather = Math.min(1, Math.min(uZ, 1 - uZ) * 6);
    const subtleDune = Math.sin(lx * 0.7 + lz * 0.3) * 0.012 * northSouthFeather;
    bPos.setY(i, 0.008 + westFeather + subtleDune);
  }
  beachGeo.computeVertexNormals();
  const beachMesh = new THREE.Mesh(beachGeo, sandMat);
  beachMesh.name = 'kumsal_beach_mesh';
  beachMesh.position.set(2.2, 0.006, 8.6);
  beachMesh.receiveShadow = true;
  root.add(beachMesh);

  // Sloping tidal sand apron rolling east from x = 5.5 down into rocky sea shallows beneath the 20 m taka bow/flank
  const tideSlopeGeo = new THREE.PlaneGeometry(4.2, 20.0, 6, 16);
  tideSlopeGeo.rotateX(-Math.PI / 2);
  const tPos = tideSlopeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const lx = tPos.getX(i); // -2.1 .. +2.1
    const uX = (lx + 2.1) / 4.2; // 0 = top of shore (y ~ 0.01), 1 = underwater rock shelf (y ~ -1.35)
    tPos.setY(i, 0.015 - Math.pow(uX, 1.35) * 1.38);
  }
  tideSlopeGeo.computeVertexNormals();
  const tideSlopeMat = new THREE.MeshStandardMaterial({
    map: sandTexRes.tex,
    color: '#6e6a62',
    roughness: 0.42,
    metalness: 0.22,
  });
  const tideSlopeMesh = new THREE.Mesh(tideSlopeGeo, tideSlopeMat);
  tideSlopeMesh.name = 'kumsal_tidal_slope';
  tideSlopeMesh.position.set(7.5, 0, 8.6);
  tideSlopeMesh.receiveShadow = true;
  root.add(tideSlopeMesh);

  // 0b) Continuous winding dirt & gravel footpath ("Patika Yol") from sandy beach awakening -> Melahat's porch
  const pathCurve = new THREE.CatmullRomCurve3(
    COASTAL_FOOTPATH_WAYPOINTS.map((pt) => new THREE.Vector3(pt.x, 0, pt.z)),
  );
  const pathGeo = buildFootpathRibbonGeometry(pathCurve, 2.05, 36, 0.018);
  const pathMat = new THREE.MeshStandardMaterial({
    map: dirtTexRes.tex,
    color: '#b8a58d',
    roughness: 0.84,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pathMesh = new THREE.Mesh(pathGeo, pathMat);
  pathMesh.name = 'coastal_footpath_ribbon';
  pathMesh.receiveShadow = true;
  root.add(pathMesh);

  // 0c) Low rustic coastal dune grass tufts, timber path stakes, beach pebbles & 2 subtle amber path lanterns
  const duneGrassMat = new THREE.MeshStandardMaterial({
    color: '#2e4533',
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const stakeWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#4f3b2b',
    roughness: 0.9,
    metalness: 0.03,
  });
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: '#4e595e',
    roughness: 0.65,
    metalness: 0.12,
  });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    color: '#ffbe6e',
  });
  const pathGlowPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#ffaa55',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const addDuneGrassTuft = (x: number, z: number, scale: number, seed: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.01, z);
    const rand = seededRandEnv(seed);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055 * scale, (0.34 + rand() * 0.22) * scale, 4), duneGrassMat);
      blade.position.set((rand() - 0.5) * 0.18 * scale, 0.16 * scale, (rand() - 0.5) * 0.18 * scale);
      blade.rotation.set((rand() - 0.5) * 0.42, rand() * Math.PI, (rand() - 0.5) * 0.42);
      g.add(blade);
    }
    root.add(g);
  };

  // Dune grass framing beach rim & footpath borders (strictly outside walking centerline)
  const grassSpots: Array<[number, number, number]> = [
    [-0.9, 6.2, 1.0],
    [-1.2, 8.1, 1.15],
    [0.85, 9.8, 0.95],
    [-1.9, 9.15, 1.05],
    [-3.15, 9.9, 0.95],
    [-4.3, 13.05, 1.1],
    [-6.25, 13.55, 1.05],
    [-8.3, 13.5, 0.95],
    [-7.1, 10.75, 0.9],
    [-8.8, 10.65, 1.1],
    [4.8, 15.8, 1.15],
    [4.6, 17.2, 1.05],
  ];
  grassSpots.forEach(([gx, gz, gs], idx) => addDuneGrassTuft(gx, gz, gs, 300 + idx * 17));

  // Smooth wet beach pebbles around the awakening cove (low walk-over scale)
  const pebbleSpots: Array<[number, number, number]> = [
    [1.65, 6.65, 0.11],
    [3.15, 6.95, 0.13],
    [2.85, 8.25, 0.1],
    [3.75, 7.65, 0.14],
    [1.42, 8.15, 0.09],
    [4.15, 6.35, 0.12],
    [2.15, 5.85, 0.1],
    [4.35, 8.55, 0.13],
  ];
  for (const [px, pz, pr] of pebbleSpots) {
    const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 0), pebbleMat);
    peb.scale.set(1.25, 0.42, 1.0);
    peb.position.set(px, 0.015, pz);
    peb.rotation.y = px * 2.1 + pz;
    root.add(peb);
  }

  // Low weathered wooden stakes marking footpath edges toward Melahat's porch
  const stakeSpots: Array<[number, number, boolean]> = [
    [0.25, 10.15, false], // beach-to-path entrance south
    [-0.95, 8.35, false], // north bend
    [-2.7, 9.75, true], // subtle amber marker lantern guiding eye inland
    [-4.95, 13.15, false], // past utility pole
    [-7.55, 10.65, true], // warm amber marker lantern near Melahat's porch path
  ];
  for (const [sx, sz, hasLantern] of stakeSpots) {
    const postH = hasLantern ? 0.92 : 0.62;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, postH, 6), stakeWoodMat);
    post.position.set(sx, postH * 0.5, sz);
    post.castShadow = true;
    root.add(post);

    if (hasLantern) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), stakeWoodMat);
      cap.position.set(sx, postH + 0.08, sz);
      root.add(cap);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.11), warmGlowMat);
      bulb.position.set(sx, postH + 0.02, sz);
      root.add(bulb);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), pathGlowPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(sx, 0.028, sz);
      root.add(pool);
    }
  }

  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#1b3545',
    roughness: 0.08,
    metalness: 0.72,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const wetStoneMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.035,
    color: '#5c7280',
    roughness: 0.58,
    metalness: 0.16,
  });

  const mossRockMat = new THREE.MeshStandardMaterial({
    color: '#34494a',
    roughness: 0.92,
    metalness: 0.04,
  });

  const mossPatchMat = new THREE.MeshStandardMaterial({
    color: '#2c4738',
    roughness: 0.96,
    metalness: 0.0,
  });

  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#4e3c2e',
    roughness: 0.88,
    metalness: 0.04,
  });

  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#7d694a',
    roughness: 0.96,
    metalness: 0.0,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#283238',
    roughness: 0.44,
    metalness: 0.84,
  });

  // 1) Wet reflective rain puddles spanning shore awakening, wreck, and rising path
  for (const p of OPENING_PUDDLE_SPECS) {
    const geo = new THREE.CircleGeometry(1, 14);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, puddleMat);
    mesh.scale.set(p.rx, 1, p.rz);
    mesh.position.set(p.x, 0.022, p.z);
    mesh.rotation.y = p.rotY;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  // 2) Wide wet coastal stepping flagstones gently stepping up toward Melahat's wet stone steps
  for (const s of COASTAL_PATH_FLAGSTONES) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.042, s.d), wetStoneMat);
    slab.position.set(s.x, s.y, s.z);
    slab.rotation.y = s.rotY;
    slab.receiveShadow = true;
    root.add(slab);
  }

  // Low weathered coastal retaining edging flanking the approach lane to Melahat's porch
  for (const sideZ of [10.35, 13.65]) {
    const edgeWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.24), wetStoneMat);
    edgeWall.position.set(-7.65, 0.08, sideZ);
    edgeWall.receiveShadow = true;
    root.add(edgeWall);
  }

  // Subtle wet stone drag/scuff trail running from beached boat toward dormant Anı Feneri
  const dragTrailMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#1b2c36',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const dragTrail = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.72), dragTrailMat);
  dragTrail.rotation.x = -Math.PI / 2;
  dragTrail.rotation.z = -0.58;
  dragTrail.position.set(3.62, 0.026, 3.88);
  root.add(dragTrail);

  // 3) Grounded non-colliding coastal rocks, moss, twigs, splintered hull planks, ropes & hardware
  for (const item of OPENING_WRECK_DEBRIS_POINTS) {
    const g = new THREE.Group();
    g.position.set(item.x, 0, item.z);
    g.rotation.y = item.rotY;
    g.scale.setScalar(item.scale);

    if (item.kind === 'plank') {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.055, 0.24), plankMat);
      p.position.y = 0.028;
      p.receiveShadow = true;
      g.add(p);
      const splinter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.14), plankMat);
      splinter.position.set(0.42, 0.032, 0.1);
      splinter.rotation.y = 0.25;
      g.add(splinter);
    } else if (item.kind === 'rib') {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.55, 0.04, -0.08),
        new THREE.Vector3(0.0, 0.12, 0.02),
        new THREE.Vector3(0.55, 0.05, 0.14),
      ]);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.05, 6, false), plankMat);
      g.add(rib);
    } else if (item.kind === 'rope_coil') {
      const torusA = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 6, 14), ropeMat);
      torusA.rotation.x = Math.PI / 2;
      torusA.position.y = 0.032;
      g.add(torusA);
      const torusB = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12), ropeMat);
      torusB.rotation.x = Math.PI / 2;
      torusB.position.set(0.04, 0.055, -0.03);
      g.add(torusB);
    } else if (item.kind === 'hardware') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 12), ironMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.022;
      g.add(ring);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.08), ironMat);
      bar.position.set(0.14, 0.02, 0.04);
      bar.rotation.y = 0.35;
      g.add(bar);
    } else if (item.kind === 'cargo_slat') {
      const slatA = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.2), plankMat);
      slatA.position.set(0, 0.025, 0);
      g.add(slatA);
      const slatB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.16), plankMat);
      slatB.position.set(0.12, 0.068, 0.06);
      slatB.rotation.y = 0.65;
      g.add(slatB);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 5, 14), ironMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(-0.18, 0.016, 0.16);
      g.add(hoop);
    } else if (item.kind === 'moss_rock') {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mossRockMat);
      rock.scale.set(1.25, 0.56, 0.95);
      rock.position.y = 0.09;
      rock.receiveShadow = true;
      g.add(rock);
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), mossPatchMat);
      moss.scale.set(1.2, 0.28, 0.85);
      moss.position.set(-0.04, 0.18, 0.02);
      g.add(moss);
    } else {
      // Storm-snapped driftwood twig
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.86, 6), plankMat);
      twig.rotation.z = Math.PI / 2;
      twig.position.y = 0.024;
      g.add(twig);
    }

    root.add(g);
  }

  // 4) Soft coastal tidewash sea-foam strip lapping right along the east seawall edge
  const shoreFoamMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#93b7ca',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const shoreFoamMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 16.5), shoreFoamMat);
  shoreFoamMesh.rotation.x = -Math.PI / 2;
  shoreFoamMesh.position.set(7.4, -1.1, 5.2);
  root.add(shoreFoamMesh);

  const dispose = () => {
    for (const tex of ownedTextures) tex.dispose();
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

  return { root, shoreFoamMat, shoreFoamMesh, dispose };
}

export interface FirstPersonWakeHandsRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  setCoatColor: (hex: string) => void;
  dispose: () => void;
}

/**
 * Lightweight composite first-person wet coat sleeves + hands visible strictly in the lower
 * foreground periphery while the player pushes up from the sandy beach during awakening.
 * Zero shadows cast, clean PBR material contrast between wet wool fabric and damp skin.
 */
export function createFirstPersonWakeHands(): FirstPersonWakeHandsRig {
  const root = new THREE.Group();
  root.name = 'fpv_awakening_hands';
  root.visible = false;

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: '#1e3044',
    roughness: 0.88,
    metalness: 0.04,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: '#152230',
    roughness: 0.92,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#c79b7e',
    roughness: 0.64,
    metalness: 0.02,
  });

  const buildArm = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.name = side < 0 ? 'fpv_arm_left' : 'fpv_arm_right';

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.072, 0.42, 10), sleeveMat);
    forearm.rotation.x = Math.PI * 0.46;
    forearm.position.set(0, -0.02, 0.16);
    g.add(forearm);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 12), cuffMat);
    cuff.position.set(0, 0.01, -0.045);
    cuff.rotation.x = Math.PI * 0.06;
    g.add(cuff);

    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.07, 8), skinMat);
    wrist.rotation.x = Math.PI * 0.46;
    wrist.position.set(0, 0.014, -0.075);
    g.add(wrist);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.032, 0.098), skinMat);
    palm.position.set(0, 0.018, -0.14);
    palm.rotation.x = -0.14;
    g.add(palm);

    // Subtle curled fingers cluster so silhouette reads naturally as a human hand
    for (let i = 0; i < 4; i++) {
      const fx = -0.03 + i * 0.02;
      const finger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0095, 0.038 + (i === 1 || i === 2 ? 0.01 : 0), 4, 6),
        skinMat,
      );
      finger.position.set(fx, 0.006, -0.2);
      finger.rotation.x = Math.PI * 0.36;
      g.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.034, 4, 6), skinMat);
    thumb.position.set(side * -0.048, 0.012, -0.145);
    thumb.rotation.z = side * 0.72;
    thumb.rotation.x = Math.PI * 0.3;
    g.add(thumb);

    g.position.set(side * 0.24, -0.44, -0.46);
    g.rotation.set(0.28, side * -0.18, side * 0.14);
    return g;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  root.add(leftArm);
  root.add(rightArm);

  const setCoatColor = (hex: string) => {
    sleeveMat.color.set(hex);
  };

  const dispose = () => {
    const seenGeo = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
    });
    sleeveMat.dispose();
    cuffMat.dispose();
    skinMat.dispose();
  };

  return { root, leftArm, rightArm, setCoatColor, dispose };
}
