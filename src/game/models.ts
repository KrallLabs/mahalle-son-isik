import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import { CharacterGender } from './types';

export interface ExplorerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  lanternLight: THREE.PointLight;
  lanternCoreMat: THREE.MeshStandardMaterial;
  lanternWorldPos: THREE.Vector3;
  lanternAnchor: THREE.Object3D;
}

export interface GeneratorRig {
  root: THREE.Group;
  lever: THREE.Group;
  pilotMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.PointLight;
}

export interface StreetLampRig {
  root: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight | null;
  coneMat: THREE.MeshBasicMaterial;
  groundPoolMat: THREE.MeshBasicMaterial;
}

export interface CoastalHouseRig {
  root: THREE.Group;
  winMat: THREE.MeshStandardMaterial;
  initiallyWarm: boolean;
}

export interface CableNodeMarkerRig {
  root: THREE.Group;
  slitMat: THREE.MeshStandardMaterial;
  guideGlint: THREE.Mesh;
  guideGlintMat: THREE.MeshBasicMaterial;
}

export function createExplorerCharacter(
  textures: ProceduralTexturePack,
  gender: CharacterGender = 'male',
): ExplorerRig {
  const isFemale = gender === 'female';
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const coatMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#284c63' : '#204659',
    roughness: 0.62,
    metalness: 0.06,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#c97e4a' : '#c28b39',
    roughness: 0.88,
    metalness: 0.0,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#1b1918',
    roughness: 0.38,
    metalness: 0.14,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#d8bcab' : '#cfb09a',
    roughness: 0.76,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#3b2820' : '#26201c',
    roughness: 0.88,
    metalness: 0.02,
  });
  const featureMat = new THREE.MeshStandardMaterial({
    color: '#1a1b1f',
    roughness: 0.4,
    metalness: 0.08,
  });
  const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: '#eef4f8' });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#9c5f58' : '#85584d',
    roughness: 0.72,
    metalness: 0.0,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: '#46382b',
    roughness: 0.9,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b88940',
    roughness: 0.28,
    metalness: 0.86,
  });

  const makeLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.68, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.1 : 0.11, isFemale ? 0.088 : 0.095, 0.5, 10),
      coatMat,
    );
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.18 : 0.2, 0.18, 0.29), bootMat);
    boot.position.set(0, -0.59, 0.045);
    boot.castShadow = true;
    leg.add(boot);

    return leg;
  };
  const leftLeg = makeLeg(isFemale ? -0.125 : -0.14);
  const rightLeg = makeLeg(isFemale ? 0.125 : 0.14);
  bodyGroup.add(leftLeg, rightLeg);

  const coatSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.22 : 0.24, isFemale ? 0.39 : 0.35, 0.62, 14),
    coatMat,
  );
  coatSkirt.position.y = 0.92;
  coatSkirt.castShadow = true;
  coatSkirt.receiveShadow = true;
  bodyGroup.add(coatSkirt);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.195 : 0.23, isFemale ? 0.24 : 0.26, 0.42, 14),
    coatMat,
  );
  torso.position.y = 1.32;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.175 : 0.19, 0.055, 8, 16), trimMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.49;
  bodyGroup.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.04), trimMat);
  scarfTail.position.set(0.1, 1.34, 0.18);
  scarfTail.rotation.x = 0.24;
  bodyGroup.add(scarfTail);

  // Head & expressive face facing local -Z (character's forward direction)
  const head = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.172 : 0.18, 16, 14), skinMat);
  head.position.set(0, 1.66, 0.01);
  head.castShadow = true;
  bodyGroup.add(head);

  // Eyes + subtle highlights
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), featureMat);
    eye.position.set(side * 0.058, 1.675, -0.156);
    bodyGroup.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), eyeHighlightMat);
    glint.position.set(side * 0.052, 1.682, -0.173);
    bodyGroup.add(glint);

    // Eyebrows
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(isFemale ? 0.052 : 0.058, isFemale ? 0.012 : 0.017, 0.018),
      hairMat,
    );
    brow.position.set(side * 0.06, isFemale ? 1.716 : 1.71, -0.156);
    brow.rotation.z = side * (isFemale ? -0.14 : -0.05);
    bodyGroup.add(brow);
  }

  // Sculpted nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.048, 6), skinMat);
  nose.rotation.x = -Math.PI * 0.5;
  nose.position.set(0, 1.648, -0.18);
  bodyGroup.add(nose);

  // Gentle mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.058 : 0.064, isFemale ? 0.013 : 0.011, 0.015),
    mouthMat,
  );
  mouth.position.set(0, 1.602, -0.158);
  bodyGroup.add(mouth);

  // Hair styling peeking cleanly beneath the hood (distinct male / female silhouettes)
  if (isFemale) {
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.24, 8), hairMat);
      lock.position.set(side * 0.145, 1.6, -0.045);
      lock.rotation.z = side * -0.14;
      bodyGroup.add(lock);
    }
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.08), hairMat);
    bangs.position.set(0, 1.775, -0.105);
    bangs.rotation.x = 0.25;
    bodyGroup.add(bangs);

    const ponytail = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.03, 0.28, 8), hairMat);
    ponytail.position.set(0, 1.56, 0.215);
    ponytail.rotation.x = 0.42;
    bodyGroup.add(ponytail);
  } else {
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.09), hairMat);
    hairTop.position.set(0, 1.778, -0.098);
    bodyGroup.add(hairTop);

    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.055), hairMat);
      sideburn.position.set(side * 0.156, 1.66, -0.035);
      bodyGroup.add(sideburn);
    }
  }

  // Hood pulled back slightly so the face and hair are clearly visible
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.205 : 0.214, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    coatMat,
  );
  hood.position.set(0, 1.69, 0.045);
  hood.rotation.x = -0.62;
  hood.castShadow = true;
  bodyGroup.add(hood);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), packMat);
  pack.position.set(0, 1.24, 0.27);
  pack.castShadow = true;
  bodyGroup.add(pack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 10), trimMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.5, 0.26);
  bodyGroup.add(bedroll);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.44, 0);
  const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.48, 10), coatMat);
  leftSleeve.position.y = -0.22;
  leftSleeve.rotation.z = 0.1;
  leftSleeve.castShadow = true;
  leftArm.add(leftSleeve);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.44, 0);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.48, 10), coatMat);
  rightSleeve.position.set(0.03, -0.18, -0.14);
  rightSleeve.rotation.x = 0.65;
  rightSleeve.castShadow = true;
  rightArm.add(rightSleeve);

  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.05, -0.35, -0.34);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 14, Math.PI), brassMat);
  handle.position.y = 0.15;
  lanternGroup.add(handle);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.125, 0.09, 6), brassMat);
  cap.position.y = 0.1;
  lanternGroup.add(cap);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.055, 6), brassMat);
  base.position.y = -0.13;
  lanternGroup.add(base);

  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffe4a3',
    emissive: '#f59e0b',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.05,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.19, 6), lanternCoreMat);
  core.position.y = -0.015;
  lanternGroup.add(core);

  const lanternAnchor = new THREE.Object3D();
  lanternAnchor.position.set(0, 0, 0);
  lanternGroup.add(lanternAnchor);

  const lanternLight = new THREE.PointLight('#fbbf24', 18, 14.5, 1.55);
  lanternLight.position.set(0, 0.05, -0.1);
  lanternLight.castShadow = false;
  lanternGroup.add(lanternLight);

  rightArm.add(lanternGroup);
  bodyGroup.add(rightArm);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    lanternLight,
    lanternCoreMat,
    lanternWorldPos: new THREE.Vector3(),
    lanternAnchor,
  };
}

export function createCoastalHouse(
  width: number,
  depth: number,
  height: number,
  wallTint: string,
  textures: ProceduralTexturePack,
  hasWarmWindow = false,
): CoastalHouseRig {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: wallTint,
    roughness: 0.9,
    metalness: 0.03,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#1a2730',
    roughness: 0.85,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#1b2229',
    roughness: 0.65,
    metalness: 0.18,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#4c3a2d',
    roughness: 0.82,
    metalness: 0.05,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.65, depth + 0.2), plinthMat);
  plinth.position.y = 0.325;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = 0.65 + height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-depth * 0.58, 0);
  roofShape.lineTo(0, 1.85);
  roofShape.lineTo(depth * 0.58, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: width + 0.5,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(width + 0.5) * 0.5);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.62 + height;
  roof.castShadow = true;
  group.add(roof);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.16, depth + 0.35), woodMat);
  trim.position.y = 0.6 + height;
  group.add(trim);

  const winMat = new THREE.MeshStandardMaterial({
    color: hasWarmWindow ? '#f2c172' : '#101d28',
    emissive: hasWarmWindow ? '#b46918' : '#000000',
    emissiveIntensity: hasWarmWindow ? 0.55 : 0,
    roughness: 0.22,
    metalness: 0.35,
  });

  const rows = height > 5 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const wy = 2.1 + r * 2.55;
    for (let z = -depth * 0.28; z <= depth * 0.29; z += depth * 0.56) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.28, 1.02), woodMat);
      frame.position.set(width * 0.5 + 0.03, wy, z);
      group.add(frame);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.78), winMat);
      pane.position.set(width * 0.5 + 0.05, wy, z);
      group.add(pane);
    }
  }

  return { root: group, winMat, initiallyWarm: hasWarmWindow };
}

export function createBarrierWall(
  width: number,
  height: number,
  depth: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.wallBrickMap,
    color: '#6b7b86',
    roughness: 0.88,
    metalness: 0.05,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#46545f',
    roughness: 0.72,
    metalness: 0.1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#76573a',
    roughness: 0.85,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#252e36',
    roughness: 0.42,
    metalness: 0.78,
  });

  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), brickMat);
  wall.position.y = height * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.18, depth + 0.2), capMat);
  cap.position.y = height + 0.09;
  cap.castShadow = true;
  group.add(cap);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, height + 0.28, depth + 0.24), capMat);
    pillar.position.set(side * (width * 0.5 - 0.15), (height + 0.28) * 0.5, 0);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const plank = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.26, 0.1), woodMat);
  plank.position.set(0, 1.05, depth * 0.5 + 0.08);
  plank.rotation.z = -0.06;
  group.add(plank);

  const boltL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 8), ironMat);
  boltL.rotation.x = Math.PI / 2;
  boltL.position.set(-width * 0.34, 1.05, depth * 0.5 + 0.09);
  group.add(boltL);

  const boltR = boltL.clone();
  boltR.position.x = width * 0.34;
  group.add(boltR);

  return group;
}

export function createGenerator(textures: ProceduralTexturePack): GeneratorRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const skidMat = new THREE.MeshStandardMaterial({
    color: '#1b2229',
    roughness: 0.48,
    metalness: 0.78,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#2c4c57',
    roughness: 0.56,
    metalness: 0.36,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c29244',
    roughness: 0.28,
    metalness: 0.86,
  });
  const pilotMat = new THREE.MeshStandardMaterial({
    color: '#734d1d',
    emissive: '#f59e0b',
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 1.25), skidMat);
  base.position.y = 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.96, 0.92), bodyMat);
  housing.position.set(-0.08, 0.68, 0);
  housing.castShadow = true;
  housing.receiveShadow = true;
  root.add(housing);

  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.38, 14, 1, false, 0, Math.PI), bodyMat);
  hood.rotation.z = Math.PI / 2;
  hood.rotation.x = -Math.PI / 2;
  hood.position.set(-0.08, 1.16, 0);
  hood.castShadow = true;
  root.add(hood);

  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.032, 8, 20), skidMat);
  rail.position.set(0.66, 0.72, 0);
  rail.rotation.y = Math.PI / 2;
  rail.scale.set(0.85, 1.0, 1);
  root.add(rail);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.78, 10), skidMat);
  pipe.position.set(-0.48, 1.56, -0.24);
  pipe.castShadow = true;
  root.add(pipe);

  const pipeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.08, 10), brassMat);
  pipeCap.position.set(-0.48, 1.97, -0.24);
  root.add(pipeCap);

  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.5), skidMat);
  termBox.position.set(0.68, 0.62, 0);
  termBox.castShadow = true;
  root.add(termBox);

  const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), pilotMat);
  pilot.rotation.x = Math.PI / 2;
  pilot.position.set(0.15, 0.92, 0.48);
  root.add(pilot);

  const lever = new THREE.Group();
  lever.position.set(0.45, 0.76, 0.5);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), skidMat);
  arm.position.y = 0.21;
  lever.add(arm);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), brassMat);
  knob.position.y = 0.44;
  lever.add(knob);
  lever.rotation.x = -0.45;
  root.add(lever);

  const beaconLight = new THREE.PointLight('#f59e0b', 1.2, 6, 1.8);
  beaconLight.position.set(0.15, 1.0, 0.75);
  root.add(beaconLight);

  return { root, lever, pilotMat, beaconLight };
}

export function createStreetLamp(
  textures: ProceduralTexturePack,
  withPointLight = true,
): StreetLampRig {
  const root = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#182128',
    roughness: 0.4,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b9893d',
    roughness: 0.3,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#344957',
    emissive: '#fbbf24',
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#5a503f',
    emissive: '#fde68a',
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.05,
  });

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.32, 8), ironMat);
  base1.position.y = 0.16;
  base1.castShadow = true;
  base1.receiveShadow = true;
  root.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.85, 8), ironMat);
  base2.position.y = 0.74;
  base2.castShadow = true;
  root.add(base2);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.125, 3.85, 10), ironMat);
  pole.position.y = 3.05;
  pole.castShadow = true;
  root.add(pole);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 12), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 4.92;
  root.add(collar);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 6), ironMat);
  tray.position.y = 5.05;
  root.add(tray);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.56, 6), glassMat);
  glass.position.y = 5.38;
  root.add(glass);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), bulbMat);
  bulb.position.y = 5.36;
  root.add(bulb);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 6), ironMat);
  cap.position.y = 5.83;
  cap.castShadow = true;
  root.add(cap);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), brassMat);
  finial.position.y = 6.02;
  root.add(finial);

  let lampLight: THREE.PointLight | null = null;
  if (withPointLight) {
    lampLight = new THREE.PointLight('#fbbf24', 0, 22, 1.35);
    lampLight.position.set(0, 5.2, 0);
    lampLight.castShadow = false;
    root.add(lampLight);
  }

  const coneMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 3.6, 5.2, 20, 1, true), coneMat);
  cone.position.y = 2.65;
  root.add(cone);

  const groundPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const groundPool = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), groundPoolMat);
  groundPool.rotation.x = -Math.PI / 2;
  groundPool.position.y = 0.032;
  root.add(groundPool);

  return { root, bulbMat, glassMat, lampLight, coneMat, groundPoolMat };
}

export function createCableNodeMarker(): CableNodeMarkerRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#22313b',
    roughness: 0.72,
    metalness: 0.35,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#344754',
    roughness: 0.55,
    metalness: 0.65,
  });
  const slitMat = new THREE.MeshStandardMaterial({
    color: '#3f3b32',
    emissive: '#f59e0b',
    emissiveIntensity: 0.1,
    roughness: 0.25,
    metalness: 0.1,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), bodyMat);
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  root.add(plinth);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.32), bodyMat);
  post.position.y = 0.44;
  post.castShadow = true;
  root.add(post);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.38), capMat);
  cap.position.y = 0.78;
  root.add(cap);

  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.35), slitMat);
  slit.position.y = 0.55;
  root.add(slit);

  // Subtle guiding glint used only for the next undiscovered starting clue
  const guideGlintMat = new THREE.MeshBasicMaterial({
    color: '#fcd34d',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const guideGlint = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), guideGlintMat);
  guideGlint.position.y = 0.98;
  guideGlint.visible = false;
  root.add(guideGlint);

  return { root, slitMat, guideGlint, guideGlintMat };
}

export function createPierBollard(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b2630',
    roughness: 0.52,
    metalness: 0.65,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 10), ironMat);
  base.position.y = 0.06;
  group.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.52, 10), ironMat);
  stem.position.y = 0.36;
  stem.castShadow = true;
  group.add(stem);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.14, 10), ironMat);
  crown.position.y = 0.66;
  crown.castShadow = true;
  group.add(crown);

  return group;
}

export interface LockedHouseRig {
  root: THREE.Group;
  winMat: THREE.MeshStandardMaterial;
  porchBulbMat: THREE.MeshStandardMaterial;
  porchLight: THREE.PointLight;
  porchPoolMat: THREE.MeshBasicMaterial;
}

export interface PierLampRig {
  root: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight | null;
  deckPoolMat: THREE.MeshBasicMaterial;
  seaReflectionMat: THREE.MeshBasicMaterial;
}

export function createLockedHouse(
  width: number,
  depth: number,
  height: number,
  textures: ProceduralTexturePack,
): LockedHouseRig {
  const root = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: '#6b808d',
    roughness: 0.9,
    metalness: 0.03,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#1f2d38',
    roughness: 0.86,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#1d2730',
    roughness: 0.68,
    metalness: 0.16,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#5a4332',
    roughness: 0.84,
    metalness: 0.05,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#3f2e22',
    roughness: 0.78,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1f2830',
    roughness: 0.42,
    metalness: 0.78,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: '#13222e',
    emissive: '#d98a24',
    emissiveIntensity: 0.0,
    roughness: 0.24,
    metalness: 0.3,
  });

  // Stone plinth foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, 0.58, depth), plinthMat);
  plinth.position.y = 0.29;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Main house volume (matches collider width x depth tightly)
  const body = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, height, depth - 0.1), wallMat);
  body.position.y = 0.58 + height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Pitched roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-depth * 0.55, 0);
  roofShape.lineTo(0, 1.75);
  roofShape.lineTo(depth * 0.55, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: width + 0.45,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(width + 0.45) * 0.5);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.54 + height;
  roof.castShadow = true;
  root.add(roof);

  // Front locked timber door facing the street (+X side)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.25, 1.32), woodMat);
  doorFrame.position.set(width * 0.5 - 0.02, 1.48, 0);
  root.add(doorFrame);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.08, 1.04), doorMat);
  door.position.set(width * 0.5 + 0.02, 1.45, 0);
  root.add(door);

  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), ironMat);
  handle.position.set(width * 0.5 + 0.12, 1.38, 0.34);
  root.add(handle);

  const porchStep = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 1.9), plinthMat);
  porchStep.position.set(width * 0.5 + 0.26, 0.11, 0);
  porchStep.receiveShadow = true;
  root.add(porchStep);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 2.2), woodMat);
  canopy.position.set(width * 0.5 + 0.3, 2.75, 0);
  canopy.rotation.z = -0.18;
  canopy.castShadow = true;
  root.add(canopy);

  // Exterior porch lamp (Zone 2 primary light)
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), ironMat);
  bracket.position.set(width * 0.5 + 0.16, 2.38, 0.92);
  root.add(bracket);

  const porchBulbMat = new THREE.MeshStandardMaterial({
    color: '#5a503f',
    emissive: '#fbbf24',
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.08,
  });
  const porchLampHead = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.24, 6), porchBulbMat);
  porchLampHead.position.set(width * 0.5 + 0.28, 2.24, 0.92);
  root.add(porchLampHead);

  const porchLight = new THREE.PointLight('#fbbf24', 0, 14, 1.45);
  porchLight.position.set(width * 0.5 + 0.85, 2.35, 0.92);
  porchLight.castShadow = false;
  root.add(porchLight);

  const porchPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const porchPool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), porchPoolMat);
  porchPool.rotation.x = -Math.PI / 2;
  porchPool.position.set(width * 0.5 + 1.4, 0.032, 0.4);
  root.add(porchPool);

  // Windows on all 4 sides so walking around the house feels crafted and interactive-ready
  const addWindow = (x: number, y: number, z: number, rotY: number) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 0.96), woodMat);
    wg.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.94, 0.74), winMat);
    wg.add(pane);
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    root.add(wg);
  };

  // Front (east)
  addWindow(width * 0.5, 2.15, -1.9, 0);
  addWindow(width * 0.5, 2.15, 1.9, 0);
  // Rear (west)
  addWindow(-width * 0.5, 2.15, -1.6, Math.PI);
  addWindow(-width * 0.5, 2.15, 1.6, Math.PI);
  // Side walls (north & south)
  addWindow(0, 2.25, -depth * 0.5, Math.PI / 2);
  addWindow(0, 2.25, depth * 0.5, -Math.PI / 2);

  return { root, winMat, porchBulbMat, porchLight, porchPoolMat };
}

export function createUtilityPole(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#3c2f25',
    roughness: 0.9,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#25313a',
    roughness: 0.45,
    metalness: 0.7,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 6.2, 8), woodMat);
  pole.position.y = 3.1;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.8), woodMat);
  arm.position.set(0.25, 5.75, 0);
  group.add(arm);

  for (const offset of [-0.7, 0, 0.7]) {
    const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 6), ironMat);
    insulator.position.set(0.25, 5.88, offset);
    group.add(insulator);
  }

  return group;
}

export function createPierStructure(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();

  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#5a4534',
    roughness: 0.76,
    metalness: 0.06,
  });
  const postMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#3a2c22',
    roughness: 0.88,
    metalness: 0.04,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#8f7754',
    roughness: 0.95,
    metalness: 0.0,
  });

  // Main walkable wooden deck spanning x=[5.2, 23.0], z=[-9.9, -4.5], flush at y=0
  const length = 17.8;
  const width = 5.4;
  const centerX = 5.2 + length * 0.5;
  const centerZ = -7.2;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.28, width), deckMat);
  deck.position.set(centerX, -0.14, centerZ);
  deck.receiveShadow = true;
  group.add(deck);

  // Subtle plank edge strip at street connection
  const transition = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, width - 0.1), postMat);
  transition.position.set(5.35, -0.01, centerZ);
  group.add(transition);

  // Deep timber pilings descending into the sea for vertical visual depth
  for (let x = 6.8; x <= 22.4; x += 3.1) {
    for (const z of [-9.65, -4.75]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 2.75, 8), postMat);
      piling.position.set(x, -1.25, z);
      group.add(piling);

      // Above-deck railing post
      const railPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 0.18), postMat);
      railPost.position.set(x, 0.49, z);
      railPost.castShadow = true;
      group.add(railPost);
    }
  }

  // Horizontal rope rails along north and south edges
  for (const z of [-9.65, -4.75]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 15.8, 6), ropeMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(14.6, 0.84, z);
    group.add(rail);
  }

  // End safety rail & mooring bollards at sea tip
  for (const z of [-8.8, -5.6]) {
    const bollard = createPierBollard();
    bollard.position.set(22.4, 0, z);
    group.add(bollard);
  }
  const endRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 4.9), postMat);
  endRail.position.set(22.75, 0.72, centerZ);
  group.add(endRail);

  return group;
}

export function createPierLamp(
  textures: ProceduralTexturePack,
  withPointLight: boolean,
): PierLampRig {
  const root = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b2630',
    roughness: 0.42,
    metalness: 0.8,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#5a503f',
    emissive: '#fbbf24',
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.05,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.4, 8), ironMat);
  base.position.y = 0.2;
  root.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 3.3, 8), ironMat);
  pole.position.y = 1.85;
  pole.castShadow = true;
  root.add(pole);

  const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 6), bulbMat);
  lampGlass.position.y = 3.65;
  root.add(lampGlass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 6), ironMat);
  cap.position.y = 3.92;
  root.add(cap);

  let lampLight: THREE.PointLight | null = null;
  if (withPointLight) {
    lampLight = new THREE.PointLight('#fbbf24', 0, 20, 1.35);
    lampLight.position.set(0, 3.55, 0);
    lampLight.castShadow = false;
    root.add(lampLight);
  }

  const deckPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const deckPool = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.0), deckPoolMat);
  deckPool.rotation.x = -Math.PI / 2;
  deckPool.position.y = 0.032;
  root.add(deckPool);

  // Sea-surface warm shimmer reflection strip (mobile-friendly additive plane)
  const seaReflectionMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    color: '#f5b041',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const seaRefl = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.5), seaReflectionMat);
  seaRefl.rotation.x = -Math.PI / 2;
  seaRefl.position.set(0, -1.16, 0);
  root.add(seaRefl);

  return { root, bulbMat, lampLight, deckPoolMat, seaReflectionMat };
}

export function createFishingBoat(hullColor: string, isBeached = false): THREE.Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.68,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#3f2e22',
    roughness: 0.85,
    metalness: 0.04,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.56, 3.0), hullMat);
  hull.position.y = 0.28;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.1, 4), hullMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.0, 0.6, 0.42);
  bow.position.set(0, 0.34, -1.95);
  group.add(bow);

  const interior = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 2.5), trimMat);
  interior.position.y = 0.5;
  group.add(interior);

  for (const bz of [-0.65, 0.25, 0.95]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.28), trimMat);
    bench.position.set(0, 0.56, bz);
    group.add(bench);
  }

  if (isBeached) {
    group.rotation.z = 0.14;
    group.rotation.y = 0.08;
  }

  return group;
}

export function createFallenPlanksCluster(
  width: number,
  depth: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#6b4f36',
    roughness: 0.86,
    metalness: 0.04,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.wallBrickMap,
    color: '#5a6a75',
    roughness: 0.9,
    metalness: 0.04,
  });

  // Low weathered stone base matching obstacle depth
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.56, depth * 0.82), brickMat);
  base.position.y = 0.28;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Diagonal storm-fallen planks resting on top
  const plank1 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.14, 0.32), woodMat);
  plank1.position.set(0, 0.72, 0.08);
  plank1.rotation.z = -0.14;
  plank1.rotation.y = 0.08;
  plank1.castShadow = true;
  group.add(plank1);

  const plank2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.12, 0.26), woodMat);
  plank2.position.set(-0.1, 0.95, -0.05);
  plank2.rotation.z = 0.11;
  plank2.rotation.y = -0.12;
  plank2.castShadow = true;
  group.add(plank2);

  return group;
}

export function createRubbleCluster(
  width: number,
  depth: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.wallBrickMap,
    color: '#5a6872',
    roughness: 0.94,
    metalness: 0.03,
  });

  const blocks: Array<[number, number, number, number, number, number]> = [
    [-0.25, 0.28, -0.2, width * 0.55, 0.56, depth * 0.55],
    [0.32, 0.2, 0.3, width * 0.42, 0.4, depth * 0.45],
    [0.05, 0.55, -0.08, width * 0.32, 0.35, depth * 0.34],
  ];
  for (const [x, y, z, w, h, d] of blocks) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
    b.position.set(x, y, z);
    b.rotation.y = x * 0.8;
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);
  }
  return group;
}

export function createBrokenFence(
  width: number,
  depth: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#574333',
    roughness: 0.9,
    metalness: 0.04,
  });

  const postPositions = [-depth * 0.42, 0, depth * 0.42];
  for (const z of postPositions) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.14, width * 0.36), 1.15, 0.14), woodMat);
    post.position.set(0, 0.575, z);
    post.rotation.z = z === 0 ? 0.08 : -0.03;
    post.castShadow = true;
    group.add(post);
  }
  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, depth * 0.96), woodMat);
  rail1.position.set(0.04, 0.84, 0);
  rail1.rotation.x = 0.06;
  group.add(rail1);

  const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, depth * 0.72), woodMat);
  rail2.position.set(-0.04, 0.42, -depth * 0.1);
  group.add(rail2);

  return group;
}

export function createCrateAndBarrelCluster(
  kind: 'crates' | 'barrels' | 'pier_crates',
  width: number,
  depth: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#634832',
    roughness: 0.85,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#28343d',
    roughness: 0.5,
    metalness: 0.7,
  });

  if (kind === 'barrels') {
    for (const [ox, oz, h] of [
      [-width * 0.22, -depth * 0.16, 0.92],
      [width * 0.22, depth * 0.16, 0.84],
    ]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, h, 10), woodMat);
      barrel.position.set(ox, h * 0.5, oz);
      barrel.castShadow = true;
      barrel.receiveShadow = true;
      group.add(barrel);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 10), ironMat);
      band.position.set(ox, h * 0.75, oz);
      group.add(band);
    }
  } else {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.72, depth * 0.82), woodMat);
    c1.position.set(-width * 0.18, 0.36, 0);
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);

    const c2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, 0.52, depth * 0.66), woodMat);
    c2.position.set(width * 0.24, 0.26, depth * 0.08);
    c2.castShadow = true;
    c2.receiveShadow = true;
    group.add(c2);
  }
  return group;
}

export function createRopeOrNetPile(
  kind: 'rope_pile' | 'net_pile',
  width: number,
  depth: number,
): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: kind === 'rope_pile' ? '#917854' : '#3a595c',
    roughness: 0.95,
    metalness: 0.02,
  });

  const coil1 = new THREE.Mesh(new THREE.TorusGeometry(Math.min(width, depth) * 0.34, 0.14, 8, 16), mat);
  coil1.rotation.x = Math.PI / 2;
  coil1.position.set(-width * 0.15, 0.15, 0);
  coil1.castShadow = true;
  group.add(coil1);

  const mound = new THREE.Mesh(
    new THREE.DodecahedronGeometry(Math.min(width, depth) * 0.42, 0),
    mat,
  );
  mound.scale.set(width / Math.max(depth, 0.5), 0.52, 0.88);
  mound.position.set(width * 0.14, 0.26, 0);
  mound.castShadow = true;
  group.add(mound);

  return group;
}

export function createPerimeterStoneWall(
  length: number,
  height: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.wallBrickMap,
    color: '#4e5f6b',
    roughness: 0.92,
    metalness: 0.04,
  });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(length, height, 0.48), brickMat);
  wall.position.y = height * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);
  return group;
}

export interface CoastalTreeRig {
  root: THREE.Group;
  branches: Array<{ pivot: THREE.Group; baseRotX: number; baseRotZ: number; phase: number }>;
}

/**
 * Stylized low-poly coastal tree with hinged branches that bend in wind gusts.
 */
export function createCoastalTree(
  textures: ProceduralTexturePack,
  scale = 1,
  seed = 1,
): CoastalTreeRig {
  const root = new THREE.Group();
  const branches: CoastalTreeRig['branches'] = [];

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#3f3126',
    roughness: 0.92,
    metalness: 0.02,
  });
  const leafColors = ['#203b3e', '#264546', '#2c4f49'];

  // Slightly tapered trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.3 * scale, 3.6 * scale, 8),
    barkMat,
  );
  trunk.position.y = 1.8 * scale;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  root.add(trunk);

  // 4 hinged swaying branches with layered stylized coastal foliage clusters
  const branchConfigs: Array<[number, number, number, number, number]> = [
    [2.75, 0.0, 0.35, 0.42, 0.25],
    [3.15, 2.0, 0.28, -0.36, 1.4],
    [3.35, 4.1, -0.3, 0.34, 2.6],
    [3.65, 5.4, 0.14, -0.18, 3.8],
  ];

  branchConfigs.forEach(([yFrac, yaw, tiltX, tiltZ, phaseOff], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, yFrac * scale, 0);
    pivot.rotation.y = yaw + seed * 0.7;

    const boughLen = (idx === 3 ? 1.05 : 1.55) * scale;
    const bough = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * scale, 0.1 * scale, boughLen, 6),
      barkMat,
    );
    bough.position.set(0, boughLen * 0.46, 0.25 * scale);
    bough.rotation.x = 0.55;
    bough.castShadow = true;
    pivot.add(bough);

    const leafMat = new THREE.MeshStandardMaterial({
      color: leafColors[(idx + Math.round(seed)) % leafColors.length],
      roughness: 0.86,
      metalness: 0.02,
    });

    const cluster1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry((idx === 3 ? 1.05 : 0.92) * scale, 1),
      leafMat,
    );
    cluster1.scale.set(1.22, 0.76, 1.15);
    cluster1.position.set(0, boughLen * 0.92, 0.55 * scale);
    cluster1.castShadow = true;
    cluster1.receiveShadow = true;
    pivot.add(cluster1);

    const cluster2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.68 * scale, 0),
      leafMat,
    );
    cluster2.scale.set(1.15, 0.68, 1.1);
    cluster2.position.set((idx % 2 === 0 ? 0.52 : -0.48) * scale, boughLen * 0.78, 0.88 * scale);
    pivot.add(cluster2);

    pivot.rotation.x = tiltX;
    pivot.rotation.z = tiltZ;
    root.add(pivot);

    branches.push({
      pivot,
      baseRotX: tiltX,
      baseRotZ: tiltZ,
      phase: phaseOff + seed * 1.1,
    });
  });

  return { root, branches };
}

export interface MistBankItem {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  speed: number;
  phase: number;
}

/**
 * Low-lying drifting mist bank planes enhancing coastal depth and fog feel.
 */
export function createMistBanks(textures: ProceduralTexturePack): MistBankItem[] {
  const items: MistBankItem[] = [];
  const specs: Array<[number, number, number, number, number, number]> = [
    [-2.0, 1.35, 6.0, 18, 12, 0.45],
    [1.5, 1.5, -7.5, 22, 14, 0.36],
    [-12.0, 1.3, -5.0, 20, 16, 0.4],
    [14.5, 0.45, -7.2, 22, 15, 0.55],
    [22.0, 0.6, -16.0, 26, 18, 0.3],
    [-6.0, 1.8, -18.5, 24, 15, 0.42],
  ];

  specs.forEach(([x, y, z, w, h, speed], idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: textures.mistPuff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    items.push({ mesh, baseX: x, baseZ: z, speed, phase: idx * 1.37 });
  });

  return items;
}

export interface FallenLeafParticle {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  speed: number;
  phase: number;
}

export interface FallenLeavesRig {
  mesh: THREE.InstancedMesh;
  items: FallenLeafParticle[];
}

/**
 * Lightweight instanced ground leaves blown across the street and courtyard by coastal wind.
 */
export function createFallenLeaves(count = 110): FallenLeavesRig {
  const geo = new THREE.PlaneGeometry(0.19, 0.12);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.85,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const palette = [
    new THREE.Color('#8c6234'),
    new THREE.Color('#6f4e2a'),
    new THREE.Color('#4a5f4d'),
    new THREE.Color('#a6783c'),
    new THREE.Color('#5a5337'),
  ];

  const items: FallenLeafParticle[] = [];
  let seed = 9187;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < count; i += 1) {
    const inCourtyard = i < 32;
    const x = inCourtyard ? -17.0 + rand() * 11.0 : -5.3 + rand() * 10.0;
    const z = inCourtyard ? -13.0 + rand() * 16.0 : -19.2 + rand() * 34.0;
    const item: FallenLeafParticle = {
      x,
      y: 0.035 + rand() * 0.04,
      z,
      rotX: (rand() - 0.5) * 0.35,
      rotY: rand() * Math.PI * 2,
      rotZ: (rand() - 0.5) * 0.3,
      scale: 0.72 + rand() * 0.65,
      speed: 0.45 + rand() * 0.85,
      phase: rand() * Math.PI * 2,
    };
    items.push(item);
    mesh.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  }
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }

  return { mesh, items };
}
