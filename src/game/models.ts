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
  headGroup: THREE.Group;
  hairPivot: THREE.Group | null;
  gender: CharacterGender;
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
  jumperWire: THREE.Mesh;
  portBMat: THREE.MeshStandardMaterial;
  sparkLight: THREE.PointLight;
}

export interface StreetLampRig {
  root: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight | null;
  coneMat: THREE.MeshBasicMaterial;
  groundPoolMat: THREE.MeshBasicMaterial;
}

export interface WindowSilhouetteMover {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  axis: 'x' | 'z';
  phase: number;
  amp: number;
}

export interface CoastalHouseRig {
  root: THREE.Group;
  winMat: THREE.MeshStandardMaterial;
  windowMats: THREE.MeshStandardMaterial[];
  silhouetteMovers: WindowSilhouetteMover[];
  groundPoolMat: THREE.MeshBasicMaterial | null;
  ambientLight: THREE.PointLight | null;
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
    new THREE.PlaneGeometry(isFemale ? 1.38 : 1.52, isFemale ? 1.38 : 1.52),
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

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Distinct everyday coastal palettes & strong PBR roughness variance (>= 0.25 between adjacent parts)
  const outerMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#2d3a3c' : '#1e3044', // Female: dark wool coat | Male: navy work jacket
    roughness: isFemale ? 0.88 : 0.78,
    metalness: 0.03,
  });
  const outerTrimMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#232e30' : '#172535',
    roughness: 0.9,
    metalness: 0.04,
  });
  const innerTopMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#cfc4b0' : '#6c767e', // Female: cream knit sweater | Male: gray crew top
    roughness: 0.95,
    metalness: 0.0,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#1c2329' : '#192027',
    roughness: 0.86,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#35241c' : '#231d19',
    roughness: isFemale ? 0.54 : 0.5,
    metalness: 0.1,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#141312',
    roughness: 0.92,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#dbbeab' : '#cca992',
    roughness: 0.72,
    metalness: 0.0,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#9c605a' : '#85584e',
    roughness: 0.68,
    metalness: 0.0,
  });
  const stubbleMat = new THREE.MeshStandardMaterial({
    color: '#5b4b41',
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.34,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#3e291f' : '#201b18',
    roughness: 0.86,
    metalness: 0.04,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#4a3525' : '#312b26',
    roughness: 0.25,
    metalness: 0.08,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#111214' });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#e6e8ea' });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#5a3d28' : '#4a3829',
    roughness: 0.62,
    metalness: 0.06,
  });
  const notebookCoverMat = new THREE.MeshStandardMaterial({
    color: isFemale ? '#6e523a' : '#4a3c30',
    roughness: 0.82,
    metalness: 0.03,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: '#e1d7c4',
    roughness: 0.94,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#be9145',
    roughness: 0.26,
    metalness: 0.88,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#262f36',
    roughness: 0.42,
    metalness: 0.8,
  });

  // Ground-flush anatomical legs (hip height tuned for realistic female 1.72m vs male 1.81m proportions)
  const hipY = isFemale ? 0.72 : 0.76;
  const hipHalfX = isFemale ? 0.115 : 0.135;

  const makeLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, hipY, 0);

    const upperLen = isFemale ? 0.34 : 0.36;
    const lowerLen = isFemale ? 0.28 : 0.3;

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.09 : 0.098, isFemale ? 0.075 : 0.084, upperLen, 10),
      trouserMat,
    );
    thigh.position.y = -upperLen * 0.5;
    thigh.castShadow = true;
    leg.add(thigh);

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.072 : 0.081, isFemale ? 0.056 : 0.064, lowerLen, 10),
      trouserMat,
    );
    calf.position.y = -upperLen - lowerLen * 0.46;
    calf.castShadow = true;
    leg.add(calf);

    // Worn coastal lace-up boot resting strictly flush on y=0
    const bootShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.062 : 0.07, isFemale ? 0.064 : 0.074, 0.11, 10),
      bootMat,
    );
    bootShaft.position.set(0, -hipY + 0.105, -0.005);
    bootShaft.castShadow = true;
    leg.add(bootShaft);

    const bootFoot = new THREE.Mesh(
      new THREE.BoxGeometry(isFemale ? 0.112 : 0.132, 0.085, isFemale ? 0.245 : 0.275),
      bootMat,
    );
    bootFoot.position.set(0, -hipY + 0.062, -0.048);
    bootFoot.castShadow = true;
    leg.add(bootFoot);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(isFemale ? 0.118 : 0.138, 0.028, isFemale ? 0.255 : 0.285),
      soleMat,
    );
    sole.position.set(0, -hipY + 0.014, -0.048);
    leg.add(sole);

    return leg;
  };
  const leftLeg = makeLeg(-hipHalfX);
  const rightLeg = makeLeg(hipHalfX);
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis & Torso silhouette — distinctly tailored for each character
  const shoulderY = isFemale ? 1.38 : 1.47;
  const headY = isFemale ? 1.61 : 1.71;

  if (isFemale) {
    // Long tailored dark wool coat hem flaring softly over hips
    const coatHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.285, 0.44, 16),
      outerMat,
    );
    coatHem.scale.set(1.06, 1, 0.82);
    coatHem.position.set(0, 0.9, 0);
    coatHem.castShadow = true;
    coatHem.receiveShadow = true;
    bodyGroup.add(coatHem);

    // Narrow waist + belted coat band
    const waistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.182, 0.055, 16), outerTrimMat);
    waistBelt.scale.set(1.05, 1, 0.82);
    waistBelt.position.set(0, 1.07, 0);
    bodyGroup.add(waistBelt);

    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.046, 0.022), brassMat);
    beltBuckle.position.set(0, 1.07, -0.15);
    bodyGroup.add(beltBuckle);

    // Fitted upper wool coat torso
    const upperTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.168, 0.36, 16),
      outerMat,
    );
    upperTorso.scale.set(1.08, 1, 0.78);
    upperTorso.position.set(0, 1.24, 0);
    upperTorso.castShadow = true;
    bodyGroup.add(upperTorso);

    // Cream knit turtleneck sweater clearly peeking at chest & collar
    const sweaterV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.06), innerTopMat);
    sweaterV.position.set(0, 1.32, -0.125);
    bodyGroup.add(sweaterV);

    const turtleneck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.11, 14), innerTopMat);
    turtleneck.position.set(0, 1.45, 0.0);
    bodyGroup.add(turtleneck);

    // Shaped wool coat lapels
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.042), outerTrimMat);
      lapel.position.set(side * 0.078, 1.33, -0.13);
      lapel.rotation.z = side * 0.22;
      lapel.rotation.y = side * -0.18;
      bodyGroup.add(lapel);
    }

    // Subtle matte coat buttons down front
    for (const by of [1.15, 0.98]) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 8), darkMetalMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0.042, by, -0.145 - (by < 1.05 ? 0.035 : 0));
      bodyGroup.add(btn);
    }

    // Crossbody leather shoulder bag with field notebook visibly tucked in outer pocket
    const bagStrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 6, 20), leatherMat);
    bagStrap.position.set(0.0, 1.18, 0.0);
    bagStrap.rotation.y = 0.0;
    bagStrap.rotation.z = -0.62;
    bagStrap.scale.set(1.06, 1.18, 0.78);
    bodyGroup.add(bagStrap);

    const bagGroup = new THREE.Group();
    bagGroup.position.set(-0.245, 0.94, 0.08);
    bagGroup.rotation.y = 0.22;
    bagGroup.rotation.z = 0.06;

    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.23, 0.25), leatherMat);
    bagBody.castShadow = true;
    bagGroup.add(bagBody);

    const bagFlap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.26), leatherMat);
    bagFlap.position.set(-0.008, 0.065, 0);
    bagGroup.add(bagFlap);

    const bagClasp = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.038), brassMat);
    bagClasp.position.set(-0.065, 0.02, 0);
    bagGroup.add(bagClasp);

    // Protruding field notebook clearly visible inside her bag pocket
    const fNote = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.11), notebookCoverMat);
    fNote.position.set(-0.02, 0.13, 0.035);
    fNote.rotation.x = -0.14;
    bagGroup.add(fNote);
    const fPages = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.13, 0.098), paperMat);
    fPages.position.set(-0.02, 0.134, 0.037);
    fPages.rotation.x = -0.14;
    bagGroup.add(fPages);

    bodyGroup.add(bagGroup);
  } else {
    // Male: sturdy navy utility work jacket over gray crew-neck shirt
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.19, 0.2, 14), trouserMat);
    pelvis.scale.set(1.06, 1, 0.8);
    pelvis.position.set(0, 0.84, 0);
    pelvis.castShadow = true;
    bodyGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.202, 0.052, 14), leatherMat);
    belt.scale.set(1.06, 1, 0.8);
    belt.position.set(0, 0.94, 0);
    bodyGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.024), brassMat);
    buckle.position.set(0, 0.94, -0.165);
    bodyGroup.add(buckle);

    const jacketBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.235, 0.205, 0.56, 16),
      outerMat,
    );
    jacketBody.scale.set(1.12, 1, 0.8);
    jacketBody.position.set(0, 1.21, 0);
    jacketBody.castShadow = true;
    jacketBody.receiveShadow = true;
    bodyGroup.add(jacketBody);

    // Reinforced shoulder yoke across back (strong everyday jacket silhouette from behind)
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.11, 0.28), outerTrimMat);
    yoke.position.set(0, 1.43, 0.01);
    yoke.castShadow = true;
    bodyGroup.add(yoke);

    // Heathered gray crew-neck shirt visible inside open jacket front
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.48, 0.05), innerTopMat);
    shirtFront.position.set(0, 1.22, -0.155);
    bodyGroup.add(shirtFront);

    // Jacket storm collar & chest pocket flaps
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.036, 8, 16, Math.PI * 1.45), outerTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = -Math.PI * 0.22;
    collar.position.set(0, 1.495, 0.015);
    bodyGroup.add(collar);

    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.025), outerTrimMat);
      pocket.position.set(side * 0.125, 1.29, -0.165);
      bodyGroup.add(pocket);
      const snap = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), brassMat);
      snap.position.set(side * 0.125, 1.315, -0.18);
      bodyGroup.add(snap);
    }

    // Small hip utility pouch at back-left waist
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.075), leatherMat);
    pouch.position.set(-0.22, 0.94, 0.09);
    pouch.rotation.y = 0.35;
    pouch.castShadow = true;
    bodyGroup.add(pouch);
  }

  // Head & Neck assembly (distinct anatomical proportions, jaw shape, hair & face)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, headY, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.056 : 0.068, isFemale ? 0.062 : 0.076, 0.13, 12),
    skinMat,
  );
  neck.position.set(0, -0.13, 0.005);
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.145 : 0.156, 20, 16), skinMat);
  skull.scale.set(isFemale ? 0.92 : 0.98, isFemale ? 1.06 : 1.02, isFemale ? 0.95 : 0.99);
  skull.castShadow = true;
  headGroup.add(skull);

  // Sculpted jaw/chin difference (softer oval vs broader square)
  const jaw = new THREE.Mesh(
    isFemale
      ? new THREE.CylinderGeometry(0.112, 0.065, 0.1, 14)
      : new THREE.BoxGeometry(0.195, 0.095, 0.15),
    skinMat,
  );
  jaw.position.set(0, isFemale ? -0.078 : -0.076, isFemale ? -0.025 : -0.032);
  headGroup.add(jaw);

  if (!isFemale) {
    // Subtle natural stubble shading over lower jaw
    const stubble = new THREE.Mesh(new THREE.BoxGeometry(0.192, 0.055, 0.146), stubbleMat);
    stubble.position.set(0, -0.096, -0.034);
    headGroup.add(stubble);
  }

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.024 : 0.027, 8, 8), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(side * (isFemale ? 0.132 : 0.15), -0.005, 0.0);
    headGroup.add(ear);
  }

  // Eyes (whites, irises, pupils, catchlights) + brows facing local -Z
  const eyeZ = isFemale ? -0.128 : -0.142;
  const eyeX = isFemale ? 0.052 : 0.058;
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), eyeWhiteMat);
    sclera.scale.set(1.15, 0.85, 0.55);
    sclera.position.set(side * eyeX, 0.015, eyeZ);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), irisMat);
    iris.scale.set(1, 1, 0.5);
    iris.position.set(side * eyeX, 0.014, eyeZ - 0.008);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), pupilMat);
    pupil.position.set(side * eyeX, 0.014, eyeZ - 0.012);
    headGroup.add(pupil);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 6), eyeWhiteMat);
    catchlight.position.set(side * eyeX + 0.004, 0.02, eyeZ - 0.015);
    headGroup.add(catchlight);

    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(isFemale ? 0.05 : 0.058, isFemale ? 0.009 : 0.016, 0.014),
      hairMat,
    );
    brow.position.set(side * eyeX, isFemale ? 0.052 : 0.048, eyeZ - 0.005);
    brow.rotation.z = side * (isFemale ? -0.12 : -0.04);
    headGroup.add(brow);
  }

  // Nose bridge & gentle mouth
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(isFemale ? 0.016 : 0.021, isFemale ? 0.048 : 0.054, 6),
    skinMat,
  );
  nose.rotation.x = -Math.PI * 0.52;
  nose.position.set(0, -0.018, eyeZ - 0.022);
  headGroup.add(nose);

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.052 : 0.058, isFemale ? 0.013 : 0.01, 0.012),
    lipMat,
  );
  mouth.position.set(0, -0.064, eyeZ - 0.004);
  headGroup.add(mouth);

  // Distinct full hair silhouettes (clearly visible from back/3-4 mobile camera!)
  let hairPivot: THREE.Group | null = null;
  if (isFemale) {
    // Full chestnut crown + parted front strands + side framing locks + animated low ponytail
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.156, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      hairMat,
    );
    crown.scale.set(0.96, 1.06, 1.0);
    crown.position.set(0, 0.022, 0.015);
    crown.rotation.x = -0.28;
    crown.castShadow = true;
    headGroup.add(crown);

    for (const side of [-1, 1]) {
      const bang = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.055, 0.058), hairMat);
      bang.position.set(side * 0.055, 0.112, -0.098);
      bang.rotation.z = side * -0.26;
      bang.rotation.x = 0.34;
      headGroup.add(bang);

      const cheekStrand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.24, 8), hairMat);
      cheekStrand.position.set(side * 0.125, -0.05, -0.035);
      cheekStrand.rotation.z = side * -0.1;
      headGroup.add(cheekStrand);
    }

    hairPivot = new THREE.Group();
    hairPivot.position.set(0, -0.02, 0.145);

    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.011, 6, 12), leatherMat);
    hairTie.rotation.x = Math.PI * 0.36;
    hairPivot.add(hairTie);

    const tailUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.16, 10), hairMat);
    tailUpper.position.set(0, -0.08, 0.04);
    tailUpper.rotation.x = 0.28;
    tailUpper.castShadow = true;
    hairPivot.add(tailUpper);

    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16, 10), hairMat);
    tailTip.position.set(0, -0.22, 0.072);
    tailTip.rotation.x = Math.PI + 0.18;
    hairPivot.add(tailTip);

    headGroup.add(hairPivot);
  } else {
    // Textured short dark-ash swept hair (open, crisp silhouette with layered crown & tapered back)
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.164, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    crown.scale.set(1.0, 0.96, 1.04);
    crown.position.set(0, 0.028, 0.012);
    crown.rotation.x = -0.14;
    crown.castShadow = true;
    headGroup.add(crown);

    const backCrop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.09), hairMat);
    backCrop.position.set(0, -0.01, 0.12);
    headGroup.add(backCrop);

    // Swept front tufts
    for (const [fx, fy, rz] of [
      [-0.06, 0.135, 0.22],
      [0.01, 0.148, -0.12],
      [0.075, 0.132, -0.28],
    ]) {
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.048, 0.085), hairMat);
      tuft.position.set(fx, fy, -0.095);
      tuft.rotation.z = rz;
      tuft.rotation.x = 0.25;
      headGroup.add(tuft);
    }

    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.052), hairMat);
      sideburn.position.set(side * 0.146, 0.0, -0.025);
      headGroup.add(sideburn);
    }
  }

  // Arms — female holds strap/side naturally; male carries weathered leather field notebook in left hand!
  const armOffsetX = isFemale ? 0.225 : 0.295;
  const leftArm = new THREE.Group();
  leftArm.position.set(-armOffsetX, shoulderY - 0.03, 0);

  const leftSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.058 : 0.072, isFemale ? 0.05 : 0.062, isFemale ? 0.48 : 0.52, 10),
    outerMat,
  );
  leftSleeve.position.set(isFemale ? -0.015 : -0.018, isFemale ? -0.23 : -0.25, 0);
  leftSleeve.rotation.z = isFemale ? 0.08 : 0.06;
  leftSleeve.castShadow = true;
  leftArm.add(leftSleeve);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.042 : 0.048, 10, 8), skinMat);
  leftHand.position.set(isFemale ? -0.035 : -0.035, isFemale ? -0.47 : -0.51, -0.02);
  leftArm.add(leftHand);

  if (!isFemale) {
    // Male naturally carries his weathered field notebook in his left hand
    const handBook = new THREE.Group();
    handBook.position.set(-0.045, -0.53, -0.06);
    handBook.rotation.set(0.32, 0.25, 0.14);

    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.175, 0.13), notebookCoverMat);
    cover.castShadow = true;
    handBook.add(cover);

    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.165, 0.118), paperMat);
    pages.position.x = 0.008;
    handBook.add(pages);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.134), brassMat);
    strap.position.y = -0.02;
    handBook.add(strap);

    leftArm.add(handBook);
  }
  bodyGroup.add(leftArm);

  // Right arm holding the weathered brass Anı Feneri (Memory Lantern)
  const rightArm = new THREE.Group();
  rightArm.position.set(armOffsetX, shoulderY - 0.03, 0);

  const rightSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.058 : 0.072, isFemale ? 0.05 : 0.062, isFemale ? 0.46 : 0.5, 10),
    outerMat,
  );
  rightSleeve.position.set(0.02, -0.18, -0.14);
  rightSleeve.rotation.x = isFemale ? 0.72 : 0.62;
  rightSleeve.castShadow = true;
  rightArm.add(rightSleeve);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.042 : 0.048, 10, 8), skinMat);
  rightHand.position.set(0.035, -0.32, -0.29);
  rightArm.add(rightHand);

  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.04, isFemale ? -0.45 : -0.47, -0.32);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.013, 8, 14, Math.PI), brassMat);
  handle.position.y = 0.145;
  lanternGroup.add(handle);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.125, 0.088, 6), brassMat);
  cap.position.y = 0.1;
  lanternGroup.add(cap);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.128, 0.052, 6), brassMat);
  base.position.y = -0.13;
  lanternGroup.add(base);

  // Protective vertical brass cage ribs framing the amber lantern glass
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.21, 6), darkMetalMat);
    rib.position.set(Math.cos(a) * 0.095, -0.015, Math.sin(a) * 0.095);
    lanternGroup.add(rib);
  }

  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffe4a3',
    emissive: '#f59e0b',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.05,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.19, 8), lanternCoreMat);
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
    headGroup,
    hairPivot,
    gender,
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
  withStreetSpillLight = false,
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

  const windowTextures = [
    textures.windowCurtainMap,
    textures.windowSilhouetteAMap,
    textures.windowSilhouetteBMap,
  ];
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const silhouetteMovers: WindowSilhouetteMover[] = [];
  const silhouetteMat = new THREE.MeshBasicMaterial({
    color: '#2d1a0d',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const rows = height > 5 ? 2 : 1;
  let winIdx = 0;
  for (let r = 0; r < rows; r++) {
    const wy = 2.1 + r * 2.55;
    for (let z = -depth * 0.28; z <= depth * 0.29; z += depth * 0.56) {
      const tex = windowTextures[winIdx % windowTextures.length];
      const wMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: hasWarmWindow ? '#ffd894' : '#101d28',
        emissive: '#e69a2c',
        emissiveMap: tex,
        emissiveIntensity: hasWarmWindow ? 0.5 : 0,
        roughness: 0.22,
        metalness: 0.25,
      });
      windowMats.push(wMat);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.32, 1.06), woodMat);
      frame.position.set(width * 0.5 + 0.03, wy, z);
      group.add(frame);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.08, 0.82), wMat);
      pane.position.set(width * 0.5 + 0.05, wy, z);
      group.add(pane);

      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 1.14), woodMat);
      sill.position.set(width * 0.5 + 0.06, wy - 0.62, z);
      group.add(sill);

      // Soft moving curtain/indoor shadow strip across the warm glass
      if (winIdx % 2 === 0) {
        const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.96), silhouetteMat);
        drape.rotation.y = Math.PI / 2;
        drape.position.set(width * 0.5 + 0.145, wy, z);
        group.add(drape);
        silhouetteMovers.push({
          mesh: drape,
          baseX: width * 0.5 + 0.145,
          baseZ: z,
          axis: 'z',
          phase: winIdx * 1.45,
          amp: 0.09,
        });
      }

      winIdx += 1;
    }
  }

  let groundPoolMat: THREE.MeshBasicMaterial | null = null;
  let ambientLight: THREE.PointLight | null = null;
  if (withStreetSpillLight) {
    groundPoolMat = new THREE.MeshBasicMaterial({
      map: textures.lightPool,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 7.6), groundPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(width * 0.5 + 2.1, 0.032, 0);
    group.add(pool);

    ambientLight = new THREE.PointLight('#f2ad42', 0, 12, 1.6);
    ambientLight.position.set(width * 0.5 + 1.6, 2.7, 0);
    ambientLight.castShadow = false;
    group.add(ambientLight);
  }

  return {
    root: group,
    winMat: windowMats[0],
    windowMats,
    silhouetteMovers,
    groundPoolMat,
    ambientLight,
    initiallyWarm: hasWarmWindow,
  };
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
    new THREE.PlaneGeometry(2.05, 1.65),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#34414a',
    roughness: 0.9,
    metalness: 0.04,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1f2830',
    roughness: 0.52,
    metalness: 0.76,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#2b3942',
    roughness: 0.62,
    metalness: 0.45,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#2d4d59',
    roughness: 0.58,
    metalness: 0.34,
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

  // Compact concrete service pad matching collider (1.46 x 1.10)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 1.1), concreteMat);
  pad.position.y = 0.07;
  pad.castShadow = true;
  pad.receiveShadow = true;
  root.add(pad);

  // Corner steel posts for the weathered rain shelter
  const postCoords: Array<[number, number, number]> = [
    [-0.66, -0.48, 1.56],
    [0.66, -0.48, 1.56],
    [-0.66, 0.48, 1.7],
    [0.66, 0.48, 1.7],
  ];
  for (const [px, pz, h] of postCoords) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, h, 0.065), frameMat);
    post.position.set(px, 0.14 + h * 0.5, pz);
    post.castShadow = true;
    root.add(post);
  }

  // Sheltered corrugated rain hood sloping slightly backward so rain clears the front panel
  const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 1.22), roofMat);
  shelterRoof.position.set(0, 1.74, 0.02);
  shelterRoof.rotation.x = -0.11;
  shelterRoof.castShadow = true;
  shelterRoof.receiveShadow = true;
  root.add(shelterRoof);

  // Subtle ribbed corrugation bars along the rain hood
  for (let i = -2; i <= 2; i += 1) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 1.2), frameMat);
    rib.position.set(i * 0.28, 1.78, 0.02);
    rib.rotation.x = -0.11;
    root.add(rib);
  }

  // Partial rear & west wind baffle panels keeping east/front clear for inspection
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.92, 0.05), roofMat);
  backPanel.position.set(0, 1.0, -0.48);
  backPanel.castShadow = true;
  root.add(backPanel);

  const westBaffle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.88, 0.9), roofMat);
  westBaffle.position.set(-0.66, 1.0, -0.02);
  root.add(westBaffle);

  // Compact inner generator unit
  const skid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.7), frameMat);
  skid.position.set(-0.14, 0.19, -0.04);
  root.add(skid);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.62), bodyMat);
  housing.position.set(-0.16, 0.6, -0.05);
  housing.castShadow = true;
  housing.receiveShadow = true;
  root.add(housing);

  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.89, 12, 1, false, 0, Math.PI),
    bodyMat,
  );
  topCap.rotation.z = Math.PI / 2;
  topCap.rotation.x = -Math.PI / 2;
  topCap.position.set(-0.16, 0.96, -0.05);
  root.add(topCap);

  // Exhaust riser tucked inside the north-west shelter edge
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.82, 10), frameMat);
  pipe.position.set(-0.46, 1.38, -0.24);
  pipe.castShadow = true;
  root.add(pipe);

  const pipeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.06, 10), brassMat);
  pipeCap.position.set(-0.46, 1.81, -0.24);
  root.add(pipeCap);

  // Overhead drop mast connector aligned with the north utility pole wire
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.24, 8), frameMat);
  mast.position.set(0, 1.85, -0.02);
  root.add(mast);

  // Steel ground conduit receiving the single cable line at east-south corner
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.65, 0.08, 0.28),
    new THREE.Vector3(0.58, 0.14, 0.16),
    new THREE.Vector3(0.46, 0.44, 0.16),
  ]);
  const conduit = new THREE.Mesh(new THREE.TubeGeometry(conduitCurve, 10, 0.032, 6, false), frameMat);
  root.add(conduit);

  // Front terminal distribution box with 3 neutral shape-stamped sockets (no color spoilers)
  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.24), frameMat);
  termBox.position.set(0.32, 0.54, 0.24);
  termBox.castShadow = true;
  root.add(termBox);

  const neutralSocketMat = new THREE.MeshStandardMaterial({
    color: '#46545f',
    roughness: 0.48,
    metalness: 0.72,
  });
  const portBMat = new THREE.MeshStandardMaterial({
    color: '#46545f',
    emissive: '#f59e0b',
    emissiveIntensity: 0.0,
    roughness: 0.42,
    metalness: 0.75,
  });

  // Socket A: Triangle emblem (neutral steel)
  const sockA = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 3), neutralSocketMat);
  sockA.rotation.x = Math.PI / 2;
  sockA.rotation.y = Math.PI / 6;
  sockA.position.set(0.16, 0.52, 0.375);
  root.add(sockA);

  // Socket B: Circle emblem (neutral steel until properly connected)
  const sockB = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.045, 16), portBMat);
  sockB.rotation.x = Math.PI / 2;
  sockB.position.set(0.32, 0.52, 0.375);
  root.add(sockB);

  // Socket C: Square emblem (neutral steel)
  const sockC = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.084, 0.045), neutralSocketMat);
  sockC.position.set(0.48, 0.52, 0.375);
  root.add(sockC);

  // Repairable copper jumper wire (hidden until circle port B is connected)
  const jumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.52, 0.41),
    new THREE.Vector3(0.34, 0.36, 0.49),
    new THREE.Vector3(0.42, 0.22, 0.38),
  ]);
  const jumperMat = new THREE.MeshStandardMaterial({
    color: '#c28336',
    emissive: '#f59e0b',
    emissiveIntensity: 0.38,
    roughness: 0.32,
    metalness: 0.85,
  });
  const jumperWire = new THREE.Mesh(new THREE.TubeGeometry(jumperCurve, 12, 0.022, 6, false), jumperMat);
  jumperWire.visible = false;
  root.add(jumperWire);

  // Pilot lamp & start lever on the front face of the housing
  const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.055, 12), pilotMat);
  pilot.rotation.x = Math.PI / 2;
  pilot.position.set(-0.26, 0.78, 0.28);
  root.add(pilot);

  const lever = new THREE.Group();
  lever.position.set(-0.02, 0.66, 0.3);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), frameMat);
  arm.position.y = 0.17;
  lever.add(arm);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), brassMat);
  knob.position.y = 0.35;
  lever.add(knob);
  lever.rotation.x = -0.45;
  root.add(lever);

  const beaconLight = new THREE.PointLight('#f59e0b', 1.25, 6.2, 1.8);
  beaconLight.position.set(-0.18, 0.96, 0.68);
  root.add(beaconLight);

  const sparkLight = new THREE.PointLight('#fb923c', 0, 5.5, 2.0);
  sparkLight.position.set(0.32, 0.56, 0.56);
  root.add(sparkLight);

  return { root, lever, pilotMat, beaconLight, jumperWire, portBMat, sparkLight };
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

/**
 * Node 1 — İskele: Salt-weathered marine junction box mounted on a timber pier post
 * with brass cable gland and coiled marine conduit descending to deck level.
 */
export function createPierJunctionBox(textures: ProceduralTexturePack): CableNodeMarkerRig {
  const root = new THREE.Group();

  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#4f4033',
    roughness: 0.92,
    metalness: 0.03,
  });
  const saltMetalMat = new THREE.MeshStandardMaterial({
    color: '#3c4e57',
    roughness: 0.66,
    metalness: 0.58,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#9e7a3c',
    roughness: 0.42,
    metalness: 0.8,
  });
  const conduitMat = new THREE.MeshStandardMaterial({
    color: '#1f2830',
    roughness: 0.78,
    metalness: 0.25,
  });
  const slitMat = new THREE.MeshStandardMaterial({
    color: '#4a4332',
    emissive: '#f59e0b',
    emissiveIntensity: 0.14,
    roughness: 0.28,
    metalness: 0.12,
  });

  // Heavy pier timber post
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.16, 0.24), timberMat);
  post.position.y = 0.58;
  post.castShadow = true;
  post.receiveShadow = true;
  root.add(post);

  const postCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.28), timberMat);
  postCap.position.y = 1.18;
  root.add(postCap);

  // Side-mounted salt-weathered marine box facing south toward the pier deck (+Z)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.2), saltMetalMat);
  box.position.set(0, 0.84, 0.18);
  box.castShadow = true;
  root.add(box);

  // Brass latch & cable gland
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.04), brassMat);
  latch.position.set(0.14, 0.84, 0.29);
  root.add(latch);

  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.08, 8), brassMat);
  gland.position.set(0, 0.64, 0.2);
  root.add(gland);

  // Status slit on box front
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.04), slitMat);
  slit.position.set(-0.02, 0.91, 0.285);
  root.add(slit);

  // Coiled marine cable sweeping from gland down onto the pier deck
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.62, 0.2),
    new THREE.Vector3(-0.08, 0.34, 0.32),
    new THREE.Vector3(0.04, 0.11, 0.42),
    new THREE.Vector3(0, 0.08, 0.62),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.032, 6, false), conduitMat);
  root.add(cable);

  // Subtle guiding glint strictly used while Node 1 is undiscovered
  const guideGlintMat = new THREE.MeshBasicMaterial({
    color: '#fcd34d',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const guideGlint = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), guideGlintMat);
  guideGlint.position.set(0, 1.36, 0.12);
  guideGlint.visible = false;
  root.add(guideGlint);

  return { root, slitMat, guideGlint, guideGlintMat };
}

/**
 * Node 2 — Ev Duvarı: Wall-mounted junction box flush against the locked house south wall
 * with vertical steel conduit down to ground and the color-to-shape Bakım Etiketi plate.
 */
export function createHouseWallJunctionBox(textures: ProceduralTexturePack): CableNodeMarkerRig {
  const root = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#2d3c47',
    roughness: 0.56,
    metalness: 0.68,
  });
  const conduitMat = new THREE.MeshStandardMaterial({
    color: '#46545f',
    roughness: 0.46,
    metalness: 0.78,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.maintenanceSign,
    roughness: 0.48,
    metalness: 0.14,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: '#9e7a3c',
    roughness: 0.42,
    metalness: 0.72,
  });
  const slitMat = new THREE.MeshStandardMaterial({
    color: '#4a4332',
    emissive: '#f59e0b',
    emissiveIntensity: 0.12,
    roughness: 0.28,
    metalness: 0.12,
  });

  // Wall-mounted weatherproof housing facing +Z (courtyard south)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.16), steelMat);
  box.position.set(0, 1.18, 0.08);
  box.castShadow = true;
  root.add(box);

  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.04), slitMat);
  slit.position.set(0, 1.36, 0.175);
  root.add(slit);

  // Vertical steel conduit running straight down to courtyard ground cable
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.94, 8), conduitMat);
  pipe.position.set(0, 0.48, 0.08);
  root.add(pipe);

  const elbowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, 0.08),
    new THREE.Vector3(0, 0.08, 0.28),
    new THREE.Vector3(0, 0.08, 0.85),
  ]);
  const elbow = new THREE.Mesh(new THREE.TubeGeometry(elbowCurve, 10, 0.034, 6, false), conduitMat);
  root.add(elbow);

  // Wall straps anchoring conduit to masonry
  for (const sy of [0.35, 0.72]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.08), conduitMat);
    strap.position.set(0, sy, 0.07);
    root.add(strap);
  }

  // Crisp Bakım Etiketi plate (color ↔ shape legend ONLY) mounted beside the wall box
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.04), steelMat);
  signBack.position.set(0.02, 1.84, 0.05);
  signBack.castShadow = true;
  root.add(signBack);

  const signBezel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.5, 0.018), bezelMat);
  signBezel.position.set(0.02, 1.84, 0.066);
  root.add(signBezel);

  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.46), signMat);
  signFace.position.set(0.02, 1.84, 0.078);
  root.add(signFace);

  const guideGlintMat = new THREE.MeshBasicMaterial({
    color: '#fcd34d',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const guideGlint = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), guideGlintMat);
  guideGlint.position.set(0, 2.22, 0.16);
  guideGlint.visible = false;
  root.add(guideGlint);

  return { root, slitMat, guideGlint, guideGlintMat };
}

/**
 * Node 3 — Yol Kenarı: Low ground-level recessed concrete collar with a ribbed cast-iron
 * inspection hatch cover tucked neatly beside the coastal street curb.
 */
export function createRoadsideAccessBox(): CableNodeMarkerRig {
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#3c4a54',
    roughness: 0.92,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#202b33',
    roughness: 0.55,
    metalness: 0.78,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#9e6832',
    roughness: 0.4,
    metalness: 0.82,
  });
  const slitMat = new THREE.MeshStandardMaterial({
    color: '#57482f',
    emissive: '#f59e0b',
    emissiveIntensity: 0.14,
    roughness: 0.25,
    metalness: 0.15,
  });

  // Low flush concrete collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.72), concreteMat);
  collar.position.y = 0.06;
  collar.receiveShadow = true;
  root.add(collar);

  // Ribbed cast-iron inspection hatch slightly angled open
  const hatch = new THREE.Group();
  hatch.position.set(-0.02, 0.13, 0.02);
  hatch.rotation.y = 0.14;
  hatch.rotation.z = -0.06;

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.56), ironMat);
  plate.castShadow = true;
  hatch.add(plate);

  for (let i = -2; i <= 2; i += 1) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.035), ironMat);
    rib.position.set(0, 0.03, i * 0.1);
    hatch.add(rib);
  }
  root.add(hatch);

  // Exposed copper duct edge peeking from beneath the ajar hatch
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.18, 8), copperMat);
  sleeve.rotation.x = Math.PI / 2;
  sleeve.position.set(0.22, 0.09, -0.34);
  root.add(sleeve);

  // Low-profile amber reflector strip flush on curb collar
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.06), slitMat);
  slit.position.set(0, 0.13, 0.34);
  root.add(slit);

  const guideGlintMat = new THREE.MeshBasicMaterial({
    color: '#fcd34d',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const guideGlint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), guideGlintMat);
  guideGlint.position.set(0, 0.42, 0);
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
  windowMats: THREE.MeshStandardMaterial[];
  silhouetteMovers: WindowSilhouetteMover[];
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

  // Windows on all 4 sides with individual warm curtain/silhouette textures & gentle shadow drift
  const windowTextures = [
    textures.windowSilhouetteAMap,
    textures.windowCurtainMap,
    textures.windowSilhouetteBMap,
    textures.windowCurtainMap,
    textures.windowSilhouetteAMap,
    textures.windowSilhouetteBMap,
  ];
  const windowMats: THREE.MeshStandardMaterial[] = [];
  const silhouetteMovers: WindowSilhouetteMover[] = [];
  const silhouetteMat = new THREE.MeshBasicMaterial({
    color: '#2d1a0d',
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });

  let winIdx = 0;
  const addWindow = (x: number, y: number, z: number, rotY: number) => {
    const tex = windowTextures[winIdx % windowTextures.length];
    const wMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#13222e',
      emissive: '#e69a2c',
      emissiveMap: tex,
      emissiveIntensity: 0.0,
      roughness: 0.22,
      metalness: 0.24,
    });
    windowMats.push(wMat);

    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.22, 0.98), woodMat);
    wg.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.98, 0.76), wMat);
    wg.add(pane);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1.06), woodMat);
    sill.position.y = -0.58;
    wg.add(sill);

    if (winIdx < 4) {
      const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.88), silhouetteMat);
      drape.rotation.y = Math.PI / 2;
      drape.position.set(0.092, 0, 0);
      wg.add(drape);
      silhouetteMovers.push({
        mesh: drape,
        baseX: 0.092,
        baseZ: 0,
        axis: 'z',
        phase: winIdx * 1.8 + 0.5,
        amp: 0.08,
      });
    }

    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    root.add(wg);
    winIdx += 1;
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

  return {
    root,
    winMat: windowMats[0],
    windowMats,
    silhouetteMovers,
    porchBulbMat,
    porchLight,
    porchPoolMat,
  };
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

/**
 * Grounded weathered metal maintenance plate stand placed beside the first clue node.
 */
export function createMaintenancePlateStand(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: '#25313a',
    roughness: 0.62,
    metalness: 0.72,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#34424d',
    roughness: 0.55,
    metalness: 0.5,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.maintenanceSign,
    roughness: 0.78,
    metalness: 0.16,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 8), postMat);
  base.position.y = 0.04;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.02, 8), postMat);
  pole.position.y = 0.55;
  pole.castShadow = true;
  group.add(pole);

  const backing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.38, 0.045), frameMat);
  backing.position.set(0, 1.06, 0);
  backing.rotation.x = -0.22;
  backing.castShadow = true;
  group.add(backing);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), signMat);
  face.position.set(0, 1.065, 0.025);
  face.rotation.x = -0.22;
  group.add(face);

  return group;
}

/**
 * Storm-damaged outdoor cable junction prop with snapped copper ends beside node 2.
 */
export function createDamagedJunctionProp(): THREE.Group {
  const group = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: '#24313b',
    roughness: 0.72,
    metalness: 0.42,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#9e6832',
    roughness: 0.42,
    metalness: 0.78,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: '#181e24',
    roughness: 0.85,
    metalness: 0.12,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.34), boxMat);
  box.position.y = 0.13;
  box.rotation.y = 0.25;
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  // Tilted lid knocked loose by the storm
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.34), boxMat);
  lid.position.set(0.28, 0.04, 0.22);
  lid.rotation.set(0.08, 0.65, -0.1);
  group.add(lid);

  // Snapped cable stubs curling outward
  const stub1Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.14, 0.05),
    new THREE.Vector3(-0.42, 0.1, 0.22),
    new THREE.Vector3(-0.56, 0.05, 0.35),
  ]);
  const stub1 = new THREE.Mesh(new THREE.TubeGeometry(stub1Curve, 8, 0.028, 6, false), sleeveMat);
  group.add(stub1);

  const tip1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.08, 6), copperMat);
  tip1.position.set(-0.58, 0.05, 0.37);
  tip1.rotation.z = Math.PI * 0.48;
  group.add(tip1);

  const stub2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.15, 0.12, -0.1),
    new THREE.Vector3(0.35, 0.09, -0.28),
    new THREE.Vector3(0.44, 0.04, -0.34),
  ]);
  const stub2 = new THREE.Mesh(new THREE.TubeGeometry(stub2Curve, 8, 0.026, 6, false), sleeveMat);
  group.add(stub2);

  return group;
}

export interface ExposedCableStubRig {
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
}

/**
 * Curved exposed cable segment arching out of cracked cobblestone along the hidden buried route.
 * Includes small iron ground collars and a soft warm-amber ground halo underneath when energized.
 */
export function createExposedCableStub(
  startPos: THREE.Vector3,
  endPos: THREE.Vector3,
  tubeMat: THREE.Material,
  archHeight = 0.19,
): ExposedCableStubRig {
  const group = new THREE.Group();

  const mid = new THREE.Vector3().lerpVectors(startPos, endPos, 0.5);
  mid.y = Math.max(startPos.y, endPos.y) + archHeight;

  const q1 = new THREE.Vector3().lerpVectors(startPos, endPos, 0.25);
  q1.y = Math.max(startPos.y, endPos.y) + archHeight * 0.72;

  const q3 = new THREE.Vector3().lerpVectors(startPos, endPos, 0.75);
  q3.y = Math.max(startPos.y, endPos.y) + archHeight * 0.72;

  const s = startPos.clone();
  s.y = Math.min(s.y, 0.01);
  const e = endPos.clone();
  e.y = Math.min(e.y, 0.01);

  const curve = new THREE.CatmullRomCurve3([s, q1, mid, q3, e]);
  const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.082, 8, false);
  const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
  group.add(tubeMesh);

  // Small weathered iron collars where the cable bursts through stone/decking
  const collarMat = new THREE.MeshStandardMaterial({
    color: '#222f38',
    roughness: 0.78,
    metalness: 0.55,
  });
  const collarGeo = new THREE.CylinderGeometry(0.135, 0.168, 0.065, 8);
  const c1 = new THREE.Mesh(collarGeo, collarMat);
  c1.position.set(s.x, 0.03, s.z);
  const c2 = new THREE.Mesh(collarGeo, collarMat);
  c2.position.set(e.x, 0.03, e.z);
  group.add(c1, c2);

  // Soft low ground glow pool strictly hidden until that stub lights up in the wave
  const dir = new THREE.Vector3().subVectors(e, s);
  const span = Math.max(0.85, dir.length() + 0.85);
  const angle = Math.atan2(dir.x, dir.z);

  const haloMat = new THREE.MeshBasicMaterial({
    color: '#f5ad2e',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloGeo = new THREE.PlaneGeometry(0.95, span);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.set(mid.x, 0.04, mid.z);
  haloMesh.rotation.y = angle;
  group.add(haloMesh);

  return { group, tubeMesh, haloMesh, haloMat };
}

