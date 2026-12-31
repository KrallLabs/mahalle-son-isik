import * as THREE from 'three';
import {
  MELAHAT_DOOR_HINGE_LOCAL,
  MELAHAT_DOOR_LEAF_WIDTH,
  MELAHAT_DOOR_OPEN_ANGLE,
  MELAHAT_DOOR_WIDTH,
  MELAHAT_GROUND_WALL_H,
  MELAHAT_GROUND_Y,
  MELAHAT_HOUSE_DEPTH,
  MELAHAT_HOUSE_WIDTH,
  MELAHAT_ROOF_PEAK_H,
  MELAHAT_SECOND_FLOOR_Y,
  MELAHAT_STAIR_CUTOUT_LOCAL,
  MELAHAT_STAIR_LOCAL,
  MELAHAT_STAIR_STEP_COUNT,
  MELAHAT_TOTAL_WALL_H,
  MELAHAT_UPPER_WALL_H,
  MELAHAT_WALL_T,
} from './melahatHouse';
import type { CoastalHouseRig, WindowSilhouetteMover } from './models';
import type { ProceduralTexturePack } from './textures';

export interface MelahatTwoStoryHouseRig extends CoastalHouseRig {
  upperFloorGroup: THREE.Group;
  groundWalls: {
    north: THREE.Group;
    south: THREE.Group;
    east: THREE.Group;
    west: THREE.Group;
  };
  upperWalls: {
    north: THREE.Group;
    south: THREE.Group;
    east: THREE.Group;
    west: THREE.Group;
  };
  doorHingePivot: THREE.Group;
  groundOilLampLight: THREE.PointLight;
  upperOilLampLight: THREE.PointLight;
  oilFlameMats: THREE.MeshStandardMaterial[];
}

function makeOilLampMesh(
  brassMat: THREE.Material,
  ironMat: THREE.Material,
  flameMat: THREE.MeshStandardMaterial,
  glassMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.06, 12), brassMat);
  base.position.y = 0.03;
  g.add(base);

  const font = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), brassMat);
  font.scale.set(1, 0.62, 1);
  font.position.y = 0.095;
  g.add(font);

  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.058, 0.05, 10), ironMat);
  burner.position.y = 0.15;
  g.add(burner);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 8), flameMat);
  flame.position.y = 0.21;
  g.add(flame);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.056, 0.19, 10, 1, true), glassMat);
  chimney.position.y = 0.255;
  chimney.renderOrder = 2;
  g.add(chimney);

  return g;
}

function makeUnlitElectricPendant(ironMat: THREE.Material, bulbMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), ironMat);
  cord.position.y = -0.18;
  g.add(cord);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.11, 12, 1, true), ironMat);
  shade.position.y = -0.37;
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bulbMat);
  bulb.position.y = -0.41;
  g.add(bulb);
  return g;
}

/**
 * Builds Melahat's complete two-story traditional coastal house (`house_south`),
 * anchored at (-13.4, 0, 12.0) with exact footprint 6.2m x 7.2m.
 * Designed for electrical blackout realism (oil lamps + wood stove only; ceiling bulbs dark),
 * rain/salt weathering outside vs warm lived-in timber inside, working staircase & cutaway roof/floor.
 */
export function createMelahatTwoStoryHouse(
  textures: ProceduralTexturePack,
): MelahatTwoStoryHouseRig {
  const group = new THREE.Group();
  group.name = 'melahat_two_story_house';

  const w = MELAHAT_HOUSE_WIDTH; // 6.2
  const d = MELAHAT_HOUSE_DEPTH; // 7.2
  const wallT = MELAHAT_WALL_T; // 0.36
  const gH = MELAHAT_GROUND_WALL_H; // 2.95
  const uH = MELAHAT_UPPER_WALL_H; // 2.8
  const doorW = MELAHAT_DOOR_WIDTH; // 1.7
  const doorH = 2.38;
  const sideW = (d - doorW) * 0.5;
  const secondY = MELAHAT_SECOND_FLOOR_Y; // 2.95

  // Exterior weathered materials vs warm interior materials (distinct mood & roughness)
  const extPlasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: '#6b7e88', // Cool damp sea-washed plaster
    roughness: 0.92,
    metalness: 0.03,
  });
  const dampBandMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: '#465862', // Moisture staining near plinth
    roughness: 0.72,
    metalness: 0.06,
  });
  const intWallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: '#8f7b65', // Warm aged cream-ochre interior plaster
    roughness: 0.9,
    metalness: 0.02,
  });
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    map: textures.cobbleMap,
    bumpMap: textures.cobbleBump,
    bumpScale: 0.04,
    color: '#52626d',
    roughness: 0.8,
    metalness: 0.08,
  });
  const quoinMat = new THREE.MeshStandardMaterial({
    color: '#4b5a64',
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#3f2e22',
    roughness: 0.8,
    metalness: 0.06,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#6a4b34',
    roughness: 0.76,
    metalness: 0.04,
  });
  const floorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#583f2c',
    roughness: 0.84,
    metalness: 0.04,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#2e5156', // Traditional muted coastal teal shutters
    roughness: 0.74,
    metalness: 0.06,
  });
  const clayRoofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap,
    color: '#8f5b4a',
    roughness: 0.72,
    metalness: 0.1,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#22282d',
    roughness: 0.5,
    metalness: 0.76,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c29140',
    roughness: 0.28,
    metalness: 0.88,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: '#cfc5b4',
    roughness: 0.42,
    metalness: 0.04,
  });
  const enamelTealMat = new THREE.MeshStandardMaterial({
    color: '#356066',
    roughness: 0.36,
    metalness: 0.28,
  });
  const fabricTealMat = new THREE.MeshStandardMaterial({
    color: '#33575c',
    roughness: 0.96,
    metalness: 0.0,
  });
  const fabricOchreMat = new THREE.MeshStandardMaterial({
    color: '#9c6e3b',
    roughness: 0.95,
    metalness: 0.0,
  });
  const linenMat = new THREE.MeshStandardMaterial({
    color: '#c9bfb0',
    roughness: 0.94,
    metalness: 0.0,
  });
  const rugMat = new THREE.MeshStandardMaterial({
    color: '#693c2e',
    roughness: 0.97,
    metalness: 0.0,
  });
  const darkBulbMat = new THREE.MeshStandardMaterial({
    color: '#2a3338',
    emissive: '#000000',
    emissiveIntensity: 0, // Strictly unlit during blackout!
    roughness: 0.22,
    metalness: 0.35,
  });
  const glassChimneyMat = new THREE.MeshStandardMaterial({
    color: '#fff2d8',
    transparent: true,
    opacity: 0.42,
    roughness: 0.14,
    metalness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rainOverlayMat = new THREE.MeshBasicMaterial({
    map: textures.rainGlassMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const oilFlameMats: THREE.MeshStandardMaterial[] = [];
  const createFlameMat = () => {
    const m = new THREE.MeshStandardMaterial({
      color: '#ffdf9a',
      emissive: '#ff962e',
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });
    oilFlameMats.push(m);
    return m;
  };

  // Warm window materials & rain streak overlays
  const windowTextures = [
    textures.windowCurtainMap,
    textures.windowSilhouetteAMap,
    textures.windowSilhouetteBMap,
  ];
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const silhouetteMovers: WindowSilhouetteMover[] = [];
  const silhouetteMat = new THREE.MeshBasicMaterial({
    color: '#2c180a',
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });

  const addExteriorWindow = (
    parent: THREE.Group,
    px: number,
    py: number,
    pz: number,
    rotY: number,
    winW: number,
    winH: number,
    winIdx: number,
    withShutters = true,
  ) => {
    const wg = new THREE.Group();
    wg.position.set(px, py, pz);
    wg.rotation.y = rotY;

    const tex = windowTextures[winIdx % windowTextures.length];
    const wMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#ffd996',
      emissive: '#e8982c',
      emissiveMap: tex,
      emissiveIntensity: 0.72, // Always warmly lit by oil lamps + stove (independent of grid power)
      roughness: 0.18,
      metalness: 0.22,
    });
    windowMats.push(wMat);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, winH + 0.18, winW + 0.2), darkTimberMat);
    frame.position.x = 0.02;
    wg.add(frame);

    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.16, winH, winW), wMat);
    pane.position.x = 0.035;
    wg.add(pane);

    const rain = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), rainOverlayMat);
    rain.rotation.y = Math.PI / 2;
    rain.position.x = 0.122;
    wg.add(rain);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, winW + 0.3), stonePlinthMat);
    sill.position.set(0.06, -winH * 0.5 - 0.08, 0);
    wg.add(sill);

    if (withShutters) {
      for (const s of [-1, 1]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.05, winH + 0.04, winW * 0.48), shutterMat);
        shutter.position.set(0.11, 0, s * (winW * 0.5 + winW * 0.27));
        shutter.rotation.y = s * -0.18;
        wg.add(shutter);
      }
    }

    if (winIdx % 2 === 0) {
      const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.26, winH * 0.88), silhouetteMat);
      drape.rotation.y = Math.PI / 2;
      drape.position.set(0.118, 0, 0);
      wg.add(drape);
      silhouetteMovers.push({
        mesh: drape,
        baseX: 0.118,
        baseZ: 0,
        axis: 'z',
        phase: winIdx * 1.4,
        amp: 0.06,
      });
    }

    parent.add(wg);
  };

  // =========================================================================
  // 1. FOUNDATION PLINTH, EXTERIOR STEPS, RAIN CANOPY & WEATHERED GROUND SHELL
  // =========================================================================
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(w - wallT * 0.8, 0.06, d - wallT * 0.8),
    floorWoodMat,
  );
  floor.position.y = MELAHAT_GROUND_Y - 0.03;
  floor.receiveShadow = true;
  group.add(floor);

  // Ground-floor directional wall groups so camera-side wall hides cleanly on floor 0
  const groundNorth = new THREE.Group();
  const groundSouth = new THREE.Group();
  const groundWest = new THREE.Group();
  const groundEast = new THREE.Group();
  group.add(groundNorth, groundSouth, groundWest, groundEast);

  // Heavy coastal stone plinth band around perimeter (clear of doorway opening)
  const plinthH = 0.56;
  const plinthNorth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, plinthH, 0.22), stonePlinthMat);
  plinthNorth.position.set(0, plinthH * 0.5, -d * 0.5 - 0.02);
  plinthNorth.receiveShadow = true;
  groundNorth.add(plinthNorth);

  const plinthSouth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, plinthH, 0.22), stonePlinthMat);
  plinthSouth.position.set(0, plinthH * 0.5, d * 0.5 + 0.02);
  plinthSouth.receiveShadow = true;
  groundSouth.add(plinthSouth);

  const plinthWest = new THREE.Mesh(new THREE.BoxGeometry(0.22, plinthH, d + 0.18), stonePlinthMat);
  plinthWest.position.set(-w * 0.5 - 0.02, plinthH * 0.5, 0);
  plinthWest.receiveShadow = true;
  groundWest.add(plinthWest);

  for (const side of [-1, 1]) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.22, plinthH, sideW + 0.08), stonePlinthMat);
    seg.position.set(w * 0.5 + 0.02, plinthH * 0.5, side * (d * 0.5 - sideW * 0.5));
    seg.receiveShadow = true;
    groundEast.add(seg);
  }

  // Two low wide wet stone entry steps outside the east doorway (flush with walkway)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.032, 2.05), stonePlinthMat);
  step1.position.set(w * 0.5 + 0.42, 0.016, 0);
  step1.receiveShadow = true;
  group.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 1.92), stonePlinthMat);
  step2.position.set(w * 0.5 + 0.18, 0.03, 0);
  step2.receiveShadow = true;
  group.add(step2);

  // Subtle corner stone quoins on all 4 exterior corners (two-story traditional coastal look)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < 6; q += 1) {
        const qh = 0.34;
        const qw = q % 2 === 0 ? 0.34 : 0.24;
        const quoin = new THREE.Mesh(new THREE.BoxGeometry(qw, qh, 0.22), quoinMat);
        quoin.position.set(
          sx * (w * 0.5 + 0.01),
          0.74 + q * 0.42,
          sz * (d * 0.5 + 0.01),
        );
        group.add(quoin);
      }
    }
  }

  // Damp lower moisture staining bands (subtle realism)
  const dampN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.48, 0.04), dampBandMat);
  dampN.position.set(0, plinthH + 0.24, -d * 0.5 - 0.01);
  groundNorth.add(dampN);
  const dampS = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.48, 0.04), dampBandMat);
  dampS.position.set(0, plinthH + 0.24, d * 0.5 + 0.01);
  groundSouth.add(dampS);
  const dampW = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, d + 0.04), dampBandMat);
  dampW.position.set(-w * 0.5 - 0.01, plinthH + 0.24, 0);
  groundWest.add(dampW);

  // Ground-floor outer walls + warm inner liner faces grouped by direction
  const buildGroundWall = (
    target: THREE.Group,
    gw: number,
    gh: number,
    gd: number,
    px: number,
    py: number,
    pz: number,
    linerOffset: [number, number, number],
    linerSize: [number, number, number],
  ) => {
    const ext = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), extPlasterMat);
    ext.position.set(px, py, pz);
    ext.castShadow = true;
    ext.receiveShadow = true;
    target.add(ext);

    const liner = new THREE.Mesh(new THREE.BoxGeometry(...linerSize), intWallMat);
    liner.position.set(px + linerOffset[0], py, pz + linerOffset[2]);
    liner.receiveShadow = true;
    target.add(liner);
  };

  buildGroundWall(groundNorth, w, gH, wallT, 0, gH * 0.5, -d * 0.5 + wallT * 0.5, [0, 0, wallT * 0.5 + 0.008], [w - wallT * 2, gH - 0.06, 0.02]);
  buildGroundWall(groundSouth, w, gH, wallT, 0, gH * 0.5, d * 0.5 - wallT * 0.5, [0, 0, -wallT * 0.5 - 0.008], [w - wallT * 2, gH - 0.06, 0.02]);
  buildGroundWall(groundWest, wallT, gH, d - wallT * 2, -w * 0.5 + wallT * 0.5, gH * 0.5, 0, [wallT * 0.5 + 0.008, 0, 0], [0.02, gH - 0.06, d - wallT * 2]);

  // Ground east wall split around interactive hinged doorway
  buildGroundWall(groundEast, wallT, gH, sideW, w * 0.5 - wallT * 0.5, gH * 0.5, -d * 0.5 + sideW * 0.5, [-wallT * 0.5 - 0.008, 0, 0], [0.02, gH - 0.06, sideW - 0.04]);
  buildGroundWall(groundEast, wallT, gH, sideW, w * 0.5 - wallT * 0.5, gH * 0.5, d * 0.5 - sideW * 0.5, [-wallT * 0.5 - 0.008, 0, 0], [0.02, gH - 0.06, sideW - 0.04]);

  const transomH = gH - doorH;
  const transom = new THREE.Mesh(new THREE.BoxGeometry(wallT, transomH, doorW), extPlasterMat);
  transom.position.set(w * 0.5 - wallT * 0.5, doorH + transomH * 0.5, 0);
  transom.castShadow = true;
  groundEast.add(transom);

  // Heavy wooden doorway frame & lintel (kept on root so doorway remains legible during cutaway)
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.09, doorH + 0.06, 0.15), darkTimberMat);
    jamb.position.set(w * 0.5 - wallT * 0.5, doorH * 0.5, s * (doorW * 0.5));
    group.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.12, 0.18, doorW + 0.34), darkTimberMat);
  lintel.position.set(w * 0.5 - wallT * 0.5, doorH + 0.08, 0);
  group.add(lintel);

  // Interactive hinged plank door pivoting inward around the north jamb (default open for smooth entry)
  const doorHingePivot = new THREE.Group();
  doorHingePivot.name = 'melahat_front_door_hinge';
  doorHingePivot.position.set(MELAHAT_DOOR_HINGE_LOCAL.x, 0, MELAHAT_DOOR_HINGE_LOCAL.z);
  doorHingePivot.rotation.y = MELAHAT_DOOR_OPEN_ANGLE;

  const leafW = MELAHAT_DOOR_LEAF_WIDTH;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.28, leafW), darkTimberMat);
  doorLeaf.position.set(0, 1.15, leafW * 0.5);
  doorLeaf.castShadow = true;
  doorLeaf.receiveShadow = true;
  doorHingePivot.add(doorLeaf);

  // Raised recessed timber battens & iron strap hinges for authentic coastal joinery
  for (const by of [0.58, 1.15, 1.72]) {
    const batten = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.11, leafW - 0.18), warmWoodMat);
    batten.position.set(0, by, leafW * 0.5);
    doorHingePivot.add(batten);
  }
  for (const hy of [0.46, 1.84]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.055, 0.54), ironMat);
    strap.position.set(0, hy, 0.27);
    doorHingePivot.add(strap);
  }
  // Dual-sided brass handle knobs near latch edge
  for (const kx of [-0.085, 0.085]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), brassMat);
    knob.position.set(kx, 1.04, leafW - 0.18);
    doorHingePivot.add(knob);
  }
  group.add(doorHingePivot);

  // Timber eaves rain canopy (saçak) protecting the east doorway
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(w * 0.5 + 0.46, 2.72, 0);
  const canopyDeck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.09, 2.55), clayRoofMat);
  canopyDeck.rotation.z = -0.24;
  canopyDeck.castShadow = true;
  canopyGroup.add(canopyDeck);
  for (const sz of [-0.98, 0.98]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.1), darkTimberMat);
    beam.position.set(-0.08, -0.2, sz);
    canopyGroup.add(beam);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.09), darkTimberMat);
    strut.position.set(-0.26, -0.44, sz);
    strut.rotation.z = -0.68;
    canopyGroup.add(strut);
  }
  groundEast.add(canopyGroup);

  // Stacked firewood shelter under north side of porch + coastal terracotta herb pot
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 4; i += 1) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.46, 7), warmWoodMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(w * 0.5 + 0.25, 0.08 + row * 0.135, -1.65 - i * 0.155 + (row % 2) * 0.05);
      groundEast.add(log);
    }
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 10), clayRoofMat);
  pot.position.set(w * 0.5 + 0.28, 0.13, 1.62);
  groundEast.add(pot);
  const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 7), new THREE.MeshStandardMaterial({ color: '#334d39', roughness: 0.92 }));
  foliage.scale.set(1, 0.85, 1);
  foliage.position.set(w * 0.5 + 0.28, 0.34, 1.62);
  groundEast.add(foliage);

  // Ground-floor rain-streaked warm windows attached to their wall groups
  addExteriorWindow(groundEast, w * 0.5 + 0.02, 1.62, -2.18, 0, 0.92, 1.08, 0, true);
  addExteriorWindow(groundEast, w * 0.5 + 0.02, 1.62, 2.18, 0, 0.92, 1.08, 1, true);
  addExteriorWindow(groundSouth, -0.5, 1.68, d * 0.5 + 0.02, -Math.PI / 2, 1.02, 1.0, 2, true);
  addExteriorWindow(groundNorth, -0.8, 1.68, -d * 0.5 - 0.02, Math.PI / 2, 0.96, 0.96, 3, true);

  // =========================================================================
  // 2. GROUND FLOOR INTERIOR (LIVING, DINING, KITCHEN, OIL LAMPS, STAIRCASE)
  // =========================================================================
  // Woven coastal rug under central floor / trace_south_house_floor
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.65), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.15, MELAHAT_GROUND_Y + 0.008, 0.05);
  rug.receiveShadow = true;
  group.add(rug);

  const rugBorder = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.85), fabricOchreMat);
  rugBorder.rotation.x = -Math.PI / 2;
  rugBorder.position.set(0.15, MELAHAT_GROUND_Y + 0.004, 0.05);
  group.add(rugBorder);

  // (a) Kitchen corner along north wall (local -0.8, -2.88, 1.76 x 0.56)
  const kCounter = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.84, 0.56), warmWoodMat);
  kCounter.position.set(-0.8, MELAHAT_GROUND_Y + 0.42, -2.88);
  kCounter.castShadow = true;
  kCounter.receiveShadow = true;
  group.add(kCounter);

  const kTop = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 0.6), stonePlinthMat);
  kTop.position.set(-0.8, MELAHAT_GROUND_Y + 0.87, -2.88);
  group.add(kTop);

  // Ceramic sink basin & enamel kettle + hanging wall shelf
  const sink = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.36), ceramicMat);
  sink.position.set(-1.18, MELAHAT_GROUND_Y + 0.9, -2.88);
  group.add(sink);
  const kKettle = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), enamelTealMat);
  kKettle.position.set(-0.32, MELAHAT_GROUND_Y + 1.0, -2.84);
  group.add(kKettle);
  const kShelf = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.24), darkTimberMat);
  kShelf.position.set(-0.8, MELAHAT_GROUND_Y + 1.68, -3.1);
  group.add(kShelf);
  for (let i = 0; i < 4; i += 1) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.16 + (i % 2) * 0.05, 8), i % 2 === 0 ? ceramicMat : enamelTealMat);
    jar.position.set(-1.32 + i * 0.34, MELAHAT_GROUND_Y + 1.81, -3.1);
    group.add(jar);
  }

  // (b) Oak dining table + 2 chairs + teapot, mugs & oil lamp (local -1.45, -1.25)
  const dTableX = -1.45;
  const dTableZ = -1.25;
  const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.84), warmWoodMat);
  dTop.position.set(dTableX, MELAHAT_GROUND_Y + 0.74, dTableZ);
  dTop.castShadow = true;
  dTop.receiveShadow = true;
  group.add(dTop);
  for (const [lx, lz] of [
    [-0.54, -0.34],
    [0.54, -0.34],
    [-0.54, 0.34],
    [0.54, 0.34],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), darkTimberMat);
    leg.position.set(dTableX + lx, MELAHAT_GROUND_Y + 0.36, dTableZ + lz);
    group.add(leg);
  }
  const addChair = (cx: number, cz: number, rotY: number) => {
    const cg = new THREE.Group();
    cg.position.set(cx, MELAHAT_GROUND_Y, cz);
    cg.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.38), warmWoodMat);
    seat.position.y = 0.44;
    cg.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.05), darkTimberMat);
    back.position.set(0, 0.68, -0.17);
    cg.add(back);
    for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.04), darkTimberMat);
      leg.position.set(lx, 0.22, lz);
      cg.add(leg);
    }
    group.add(cg);
  };
  addChair(dTableX - 0.18, dTableZ + 0.22, Math.PI);
  addChair(dTableX + 0.38, dTableZ - 0.22, 0);

  // Everyday tableware + dining table brass oil lamp
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), ceramicMat);
  teapot.position.set(dTableX - 0.28, MELAHAT_GROUND_Y + 0.86, dTableZ - 0.1);
  group.add(teapot);
  for (const [mx, mz] of [[0.08, 0.18], [-0.08, -0.22]]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.08, 8), enamelTealMat);
    mug.position.set(dTableX + mx, MELAHAT_GROUND_Y + 0.82, dTableZ + mz);
    group.add(mug);
  }
  const tableOilLamp = makeOilLampMesh(brassMat, ironMat, createFlameMat(), glassChimneyMat);
  tableOilLamp.position.set(dTableX + 0.3, MELAHAT_GROUND_Y + 0.775, dTableZ + 0.04);
  group.add(tableOilLamp);

  // (c) Resting divan / sitting sofa with cushions & folded wool blanket (local -2.18, +0.52)
  const divanX = -2.18;
  const divanZ = 0.52;
  const divanFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 1.88), darkTimberMat);
  divanFrame.position.set(divanX, MELAHAT_GROUND_Y + 0.17, divanZ);
  divanFrame.castShadow = true;
  divanFrame.receiveShadow = true;
  group.add(divanFrame);
  const divanMattress = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.8), linenMat);
  divanMattress.position.set(divanX, MELAHAT_GROUND_Y + 0.4, divanZ);
  group.add(divanMattress);
  const divanBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 1.88), darkTimberMat);
  divanBack.position.set(divanX - 0.39, MELAHAT_GROUND_Y + 0.54, divanZ);
  group.add(divanBack);
  const cushion1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.42), fabricTealMat);
  cushion1.position.set(divanX - 0.18, MELAHAT_GROUND_Y + 0.58, divanZ - 0.58);
  cushion1.rotation.z = -0.22;
  group.add(cushion1);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.74), fabricOchreMat);
  blanket.position.set(divanX + 0.08, MELAHAT_GROUND_Y + 0.5, divanZ + 0.46);
  group.add(blanket);

  // Small unlit ceiling electric pendant on ground floor (blackout consistency!)
  const groundPendant = makeUnlitElectricPendant(ironMat, darkBulbMat);
  groundPendant.position.set(0.0, gH - 0.12, -0.2);
  group.add(groundPendant);

  // (d) Open coastal timber staircase along south wall (climbs east -> west)
  const sMinX = MELAHAT_STAIR_LOCAL.minX; // -1.7
  const sMaxX = MELAHAT_STAIR_LOCAL.maxX; // +1.5
  const sCenterZ = (MELAHAT_STAIR_LOCAL.minZ + MELAHAT_STAIR_LOCAL.maxZ) * 0.5;
  const sWidthZ = MELAHAT_STAIR_LOCAL.maxZ - MELAHAT_STAIR_LOCAL.minZ; // 1.14
  const runX = sMaxX - sMinX; // 3.2
  const riseY = secondY - MELAHAT_GROUND_Y; // 2.89
  const steps = MELAHAT_STAIR_STEP_COUNT;
  for (let i = 0; i < steps; i += 1) {
    const t = (i + 0.5) / steps;
    const stepX = sMaxX - t * runX;
    const stepY = MELAHAT_GROUND_Y + (i + 1) * (riseY / steps);
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(runX / steps + 0.05, 0.07, sWidthZ),
      warmWoodMat,
    );
    tread.position.set(stepX, stepY - 0.035, sCenterZ);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);

    const riser = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, riseY / steps, sWidthZ - 0.04),
      darkTimberMat,
    );
    riser.position.set(stepX + (runX / steps) * 0.48, stepY - riseY / (steps * 2), sCenterZ);
    group.add(riser);
  }
  // North handrail & diagonal stringer along stair edge (z = 2.02)
  const diagLen = Math.hypot(runX, riseY);
  const diagAngle = Math.atan2(riseY, runX);
  const stringer = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.14, 0.08), darkTimberMat);
  stringer.position.set((sMinX + sMaxX) * 0.5, MELAHAT_GROUND_Y + riseY * 0.5 - 0.08, 2.04);
  stringer.rotation.z = -diagAngle;
  group.add(stringer);
  const handrail = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.06, 0.07), darkTimberMat);
  handrail.position.set((sMinX + sMaxX) * 0.5, MELAHAT_GROUND_Y + riseY * 0.5 + 0.84, 2.04);
  handrail.rotation.z = -diagAngle;
  group.add(handrail);
  for (let p = 0; p <= 4; p += 1) {
    const pt = p / 4;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.92, 0.065), darkTimberMat);
    post.position.set(sMaxX - pt * runX, MELAHAT_GROUND_Y + pt * riseY + 0.44, 2.04);
    group.add(post);
  }

  // Closed under-stair storage cupboard beneath west upper landing (local -2.2, +2.64)
  const cupboard = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 1.12), darkTimberMat);
  cupboard.position.set(-2.2, MELAHAT_GROUND_Y + 1.2, 2.64);
  cupboard.castShadow = true;
  cupboard.receiveShadow = true;
  group.add(cupboard);
  const cLatch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.08), brassMat);
  cLatch.position.set(-1.69, MELAHAT_GROUND_Y + 1.05, 2.5);
  group.add(cLatch);

  // Minimal warm bounce only (wood stove + oil lamps drive primary warm pockets during blackout)
  const interiorLight = new THREE.PointLight('#e8a354', 0.65, 8.2, 1.7);
  interiorLight.position.set(-0.35, 2.35, -0.3);
  interiorLight.castShadow = false;
  group.add(interiorLight);

  const groundOilLampLight = new THREE.PointLight('#ffaa42', 4.6, 6.8, 1.55);
  groundOilLampLight.position.set(dTableX + 0.3, MELAHAT_GROUND_Y + 1.18, dTableZ + 0.04);
  groundOilLampLight.castShadow = false;
  group.add(groundOilLampLight);

  // =========================================================================
  // 3. UPPER FLOOR (BEDROOM, WARDROBE, CHEST, SEA-VIEW WINDOW & BALUSTRADE)
  // =========================================================================
  const upperFloorGroup = new THREE.Group();
  upperFloorGroup.name = 'melahat_upper_floor';

  // Horizontal exterior timber belt course separating ground and upper story
  const beltN = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.16, 0.14), darkTimberMat);
  beltN.position.set(0, secondY - 0.04, -d * 0.5 - 0.01);
  upperFloorGroup.add(beltN);
  const beltS = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.16, 0.14), darkTimberMat);
  beltS.position.set(0, secondY - 0.04, d * 0.5 + 0.01);
  upperFloorGroup.add(beltS);
  const beltE = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, d + 0.14), darkTimberMat);
  beltE.position.set(w * 0.5 + 0.01, secondY - 0.04, 0);
  upperFloorGroup.add(beltE);
  const beltW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, d + 0.14), darkTimberMat);
  beltW.position.set(-w * 0.5 - 0.01, secondY - 0.04, 0);
  upperFloorGroup.add(beltW);

  // Second-floor timber deck with EXACT stairwell cutout (z: 2.02..3.24, x: -1.70..2.74)
  const mainDeckDepth = MELAHAT_STAIR_CUTOUT_LOCAL.minZ - (-d * 0.5 + wallT * 0.5); // 2.02 - (-3.42) = 5.44
  const mainDeck = new THREE.Mesh(
    new THREE.BoxGeometry(w - wallT * 0.8, 0.18, mainDeckDepth),
    floorWoodMat,
  );
  mainDeck.position.set(0, secondY - 0.09, -d * 0.5 + wallT * 0.5 + mainDeckDepth * 0.5);
  mainDeck.receiveShadow = true;
  upperFloorGroup.add(mainDeck);

  const landingW = MELAHAT_STAIR_CUTOUT_LOCAL.minX - (-w * 0.5 + wallT * 0.5); // -1.7 - (-2.92) = 1.22
  const landingD = d * 0.5 - wallT * 0.5 - MELAHAT_STAIR_CUTOUT_LOCAL.minZ; // 3.42 - 2.02 = 1.4
  const landingDeck = new THREE.Mesh(
    new THREE.BoxGeometry(landingW, 0.18, landingD),
    floorWoodMat,
  );
  landingDeck.position.set(
    -w * 0.5 + wallT * 0.5 + landingW * 0.5,
    secondY - 0.09,
    MELAHAT_STAIR_CUTOUT_LOCAL.minZ + landingD * 0.5,
  );
  landingDeck.receiveShadow = true;
  upperFloorGroup.add(landingDeck);

  // Safety balustrade along upper stairwell opening (z = 2.01, x: -1.68..2.70)
  const balTop = new THREE.Mesh(new THREE.BoxGeometry(4.38, 0.07, 0.09), darkTimberMat);
  balTop.position.set(0.51, secondY + 0.92, 2.01);
  upperFloorGroup.add(balTop);
  for (let bx = -1.62; bx <= 2.68; bx += 0.36) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.055), warmWoodMat);
    bal.position.set(bx, secondY + 0.45, 2.01);
    upperFloorGroup.add(bal);
  }

  // Individual upper wall groups (allows hiding camera-side wall when player is upstairs!)
  const makeUpperWallGroup = (
    gw: number,
    gd: number,
    px: number,
    pz: number,
    linerOffset: [number, number],
    linerSize: [number, number],
  ): THREE.Group => {
    const wg = new THREE.Group();
    const ext = new THREE.Mesh(new THREE.BoxGeometry(gw, uH, gd), extPlasterMat);
    ext.position.set(px, secondY + uH * 0.5, pz);
    ext.castShadow = true;
    ext.receiveShadow = true;
    wg.add(ext);
    const liner = new THREE.Mesh(new THREE.BoxGeometry(linerSize[0], uH - 0.04, linerSize[1]), intWallMat);
    liner.position.set(px + linerOffset[0], secondY + uH * 0.5, pz + linerOffset[1]);
    wg.add(liner);
    upperFloorGroup.add(wg);
    return wg;
  };

  const upperNorth = makeUpperWallGroup(w, wallT, 0, -d * 0.5 + wallT * 0.5, [0, wallT * 0.5 + 0.008], [w - wallT * 2, 0.02]);
  const upperSouth = makeUpperWallGroup(w, wallT, 0, d * 0.5 - wallT * 0.5, [0, -wallT * 0.5 - 0.008], [w - wallT * 2, 0.02]);
  const upperWest = makeUpperWallGroup(wallT, d - wallT * 2, -w * 0.5 + wallT * 0.5, 0, [wallT * 0.5 + 0.008, 0], [0.02, d - wallT * 2]);
  const upperEast = makeUpperWallGroup(wallT, d - wallT * 2, w * 0.5 - wallT * 0.5, 0, [-wallT * 0.5 - 0.008, 0], [0.02, d - wallT * 2]);

  // Upper rain-streaked windows (wide sea-view & neighborhood window on east wall!)
  addExteriorWindow(upperEast, w * 0.5 + 0.02, secondY + 1.48, 0.2, 0, 1.85, 1.24, 4, true);
  addExteriorWindow(upperEast, w * 0.5 + 0.02, secondY + 1.48, -2.15, 0, 0.9, 1.05, 5, true);
  addExteriorWindow(upperSouth, 0.4, secondY + 1.42, d * 0.5 + 0.02, -Math.PI / 2, 1.05, 1.02, 6, true);
  addExteriorWindow(upperNorth, -1.1, secondY + 1.42, -d * 0.5 - 0.02, Math.PI / 2, 1.02, 1.0, 7, true);

  // Bedroom furniture: woven rag rug, wooden bed, nightstand + oil lamp, wardrobe, flue pipe, keepsake chest
  const uRug = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.55), fabricTealMat);
  uRug.rotation.x = -Math.PI / 2;
  uRug.position.set(0.95, secondY + 0.008, 0.2);
  upperFloorGroup.add(uRug);

  // (a) Wooden bed (local -1.42, -2.02, 1.36 x 2.04)
  const bedX = -1.42;
  const bedZ = -2.02;
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.34, 2.04), darkTimberMat);
  bedBase.position.set(bedX, secondY + 0.17, bedZ);
  bedBase.castShadow = true;
  upperFloorGroup.add(bedBase);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.96, 0.1), darkTimberMat);
  headboard.position.set(bedX, secondY + 0.48, bedZ - 0.97);
  upperFloorGroup.add(headboard);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.18, 1.88), linenMat);
  mattress.position.set(bedX, secondY + 0.42, bedZ);
  upperFloorGroup.add(mattress);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.13, 0.38), linenMat);
  pillow.position.set(bedX, secondY + 0.56, bedZ - 0.68);
  upperFloorGroup.add(pillow);
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 1.18), fabricTealMat);
  quilt.position.set(bedX, secondY + 0.52, bedZ + 0.34);
  upperFloorGroup.add(quilt);
  const quiltFold = new THREE.Mesh(new THREE.BoxGeometry(1.29, 0.08, 0.28), fabricOchreMat);
  quiltFold.position.set(bedX, secondY + 0.58, bedZ - 0.18);
  upperFloorGroup.add(quiltFold);

  // (b) Nightstand + bedroom brass oil lamp + personal journal (local -2.4, -2.76)
  const ns = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.5), warmWoodMat);
  ns.position.set(-2.4, secondY + 0.29, -2.76);
  ns.castShadow = true;
  upperFloorGroup.add(ns);
  const nsLamp = makeOilLampMesh(brassMat, ironMat, createFlameMat(), glassChimneyMat);
  nsLamp.position.set(-2.36, secondY + 0.58, -2.76);
  upperFloorGroup.add(nsLamp);
  const journal = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.26), fabricOchreMat);
  journal.position.set(-2.46, secondY + 0.6, -2.6);
  journal.rotation.y = 0.28;
  upperFloorGroup.add(journal);

  // (c) Tall paneled wardrobe (local +0.16, -2.84, 1.32 x 0.6)
  const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.02, 0.6), darkTimberMat);
  wardrobe.position.set(0.16, secondY + 1.01, -2.84);
  wardrobe.castShadow = true;
  upperFloorGroup.add(wardrobe);
  const wCrown = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.66), warmWoodMat);
  wCrown.position.set(0.16, secondY + 2.04, -2.84);
  upperFloorGroup.add(wCrown);
  for (const kx of [-0.08, 0.08]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), brassMat);
    knob.position.set(0.16 + kx, secondY + 1.08, -2.53);
    upperFloorGroup.add(knob);
  }

  // (d) Stove flue pipe continuing up through bedroom corner to the roof chimney (local +1.21, -2.59)
  const flueCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 12), ironMat);
  flueCollar.position.set(1.21, secondY + 0.04, -2.59);
  upperFloorGroup.add(flueCollar);
  const upperFlue = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, uH + 0.2, 10), ironMat);
  upperFlue.position.set(1.21, secondY + uH * 0.5, -2.59);
  upperFloorGroup.add(upperFlue);

  // (e) Keepsake chest beneath the sea-view east window (local +2.24, +0.2)
  const uChest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 1.16), darkTimberMat);
  uChest.position.set(2.24, secondY + 0.26, 0.2);
  uChest.castShadow = true;
  upperFloorGroup.add(uChest);
  const uChestLid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 1.2), warmWoodMat);
  uChestLid.position.set(2.24, secondY + 0.54, 0.2);
  upperFloorGroup.add(uChestLid);
  const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.56, 0.06), ironMat);
  chestStrap.position.set(2.24, secondY + 0.28, -0.18);
  upperFloorGroup.add(chestStrap);
  const chestStrap2 = chestStrap.clone();
  chestStrap2.position.z = 0.58;
  upperFloorGroup.add(chestStrap2);

  // Unlit ceiling electric bulb upstairs (blackout consistency!)
  const upperPendant = makeUnlitElectricPendant(ironMat, darkBulbMat);
  upperPendant.position.set(0.0, secondY + uH - 0.1, -0.35);
  upperFloorGroup.add(upperPendant);

  const upperOilLampLight = new THREE.PointLight('#ffaa42', 4.8, 6.4, 1.55);
  upperOilLampLight.position.set(-2.22, secondY + 1.05, -2.6);
  upperOilLampLight.castShadow = false;
  upperFloorGroup.add(upperOilLampLight);

  group.add(upperFloorGroup);

  // =========================================================================
  // 4. TRADITIONAL CLAY TILE GABLE ROOF, EAVES RAFTERS & STONE CHIMNEY
  // =========================================================================
  const roofGroup = new THREE.Group();
  const roofOverhang = 0.72;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-d * 0.58, 0);
  roofShape.lineTo(0, MELAHAT_ROOF_PEAK_H);
  roofShape.lineTo(d * 0.58, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: w + roofOverhang,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(w + roofOverhang) * 0.5);
  roofGeo.rotateY(Math.PI / 2);
  const roofMesh = new THREE.Mesh(roofGeo, clayRoofMat);
  roofMesh.position.y = MELAHAT_TOTAL_WALL_H - 0.02;
  roofMesh.castShadow = true;
  roofGroup.add(roofMesh);

  // Ridge cap timber + stone chimney stack aligned with wood-stove flue (+1.21, -2.59)
  const ridgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(w + roofOverhang + 0.1, 0.14, 0.22),
    darkTimberMat,
  );
  ridgeCap.position.y = MELAHAT_TOTAL_WALL_H + MELAHAT_ROOF_PEAK_H - 0.04;
  roofGroup.add(ridgeCap);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.44, 0.18, d + 0.44), darkTimberMat);
  trim.position.y = MELAHAT_TOTAL_WALL_H - 0.06;
  roofGroup.add(trim);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.05, 0.68), stonePlinthMat);
  chimney.position.set(1.21, MELAHAT_TOTAL_WALL_H + 1.15, -2.59);
  chimney.castShadow = true;
  roofGroup.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.84), quoinMat);
  chimneyCap.position.set(1.21, MELAHAT_TOTAL_WALL_H + 2.22, -2.59);
  roofGroup.add(chimneyCap);

  group.add(roofGroup);

  // Distant warm amber spill pool outside doorway
  const groundPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#ffaa42',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.6), groundPoolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(w * 0.5 + 2.2, 0.032, 0);
  group.add(pool);

  return {
    root: group,
    roofGroup,
    upperFloorGroup,
    groundWalls: {
      north: groundNorth,
      south: groundSouth,
      east: groundEast,
      west: groundWest,
    },
    upperWalls: {
      north: upperNorth,
      south: upperSouth,
      east: upperEast,
      west: upperWest,
    },
    doorHingePivot,
    winMat: windowMats[0],
    windowMats,
    silhouetteMovers,
    groundPoolMat,
    ambientLight: null,
    interiorLight,
    groundOilLampLight,
    upperOilLampLight,
    oilFlameMats,
    initiallyWarm: true,
  };
}
