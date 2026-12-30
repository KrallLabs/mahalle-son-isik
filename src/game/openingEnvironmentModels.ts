import * as THREE from 'three';
import {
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
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  };

  return { root, shoreFoamMat, shoreFoamMesh, dispose };
}
