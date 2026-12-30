import * as THREE from 'three';

export interface ProceduralTexturePack {
  cobbleMap: THREE.CanvasTexture;
  cobbleRoughness: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  wallBrickMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  skyBackdrop: THREE.CanvasTexture;
  repairMarkDecal: THREE.CanvasTexture;
  chalkArrowDecal: THREE.CanvasTexture;
  pierCorrosionDecal: THREE.CanvasTexture;
  houseLegendDecal: THREE.CanvasTexture;
  relayTraceDecal: THREE.CanvasTexture;
  maintenanceSign: THREE.CanvasTexture;
  windowCurtainMap: THREE.CanvasTexture;
  windowSilhouetteAMap: THREE.CanvasTexture;
  windowSilhouetteBMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  rainGlassMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeWetCobbleTextures(anisotropy: number) {
  const size = 512;
  const rand = seededRandom(42071);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  aCtx.fillStyle = '#0e1d27';
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const rowH = size / rows;

  for (let row = 0; row < rows; row++) {
    const cols = 7 + (row % 2);
    const offset = row % 2 === 0 ? 0 : size / (cols * 2);
    const cellW = size / cols;

    for (let col = -1; col <= cols; col++) {
      const gap = 3 + rand() * 2;
      const x = col * cellW + offset + gap * 0.5;
      const y = row * rowH + gap * 0.5;
      const w = cellW - gap;
      const h = rowH - gap;

      const shade = 0.8 + rand() * 0.42;
      const r = Math.round(24 * shade + rand() * 6);
      const g = Math.round(42 * shade + rand() * 8);
      const b = Math.round(56 * shade + rand() * 10);

      aCtx.fillStyle = `rgb(${r},${g},${b})`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 7);
      aCtx.fill();

      const grad = aCtx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, 'rgba(130, 170, 195, 0.14)');
      grad.addColorStop(1, 'rgba(6, 14, 22, 0.28)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 7);
      aCtx.fill();

      const roughVal = Math.round(115 + rand() * 68);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 7);
      rCtx.fill();

      const bumpVal = Math.round(150 + rand() * 75);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x, y, w, h, 7);
      bCtx.fill();
    }
  }

  for (let i = 0; i < 6; i++) {
    const px = 60 + rand() * (size - 120);
    const py = 60 + rand() * (size - 120);
    const pr = 42 + rand() * 68;

    const puddleGrad = rCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    puddleGrad.addColorStop(0, 'rgba(18, 18, 18, 0.92)');
    puddleGrad.addColorStop(0.7, 'rgba(36, 36, 36, 0.7)');
    puddleGrad.addColorStop(1, 'rgba(110, 110, 110, 0)');
    rCtx.fillStyle = puddleGrad;
    rCtx.beginPath();
    rCtx.ellipse(px, py, pr, pr * (0.65 + rand() * 0.3), rand() * Math.PI, 0, Math.PI * 2);
    rCtx.fill();

    const tintGrad = aCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
    tintGrad.addColorStop(0, 'rgba(10, 24, 34, 0.42)');
    tintGrad.addColorStop(1, 'rgba(10, 24, 34, 0)');
    aCtx.fillStyle = tintGrad;
    aCtx.beginPath();
    aCtx.ellipse(px, py, pr, pr * 0.8, 0, 0, Math.PI * 2);
    aCtx.fill();
  }

  return {
    cobbleMap: configureTexture(new THREE.CanvasTexture(albedoCanvas), true, anisotropy, 6, 12),
    cobbleRoughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false, anisotropy, 6, 12),
    cobbleBump: configureTexture(new THREE.CanvasTexture(bumpCanvas), false, anisotropy, 6, 12),
  };
}

function makePlasterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(12345);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#20313d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 54;
    const h = 10 + rand() * 30;
    const alpha = 0.03 + rand() * 0.06;
    ctx.fillStyle = rand() > 0.5 ? `rgba(110, 145, 165, ${alpha})` : `rgba(8, 16, 24, ${alpha * 1.4})`;
    ctx.fillRect(x, y, w, h);
  }

  const damp = ctx.createLinearGradient(0, size * 0.65, 0, size);
  damp.addColorStop(0, 'rgba(8, 18, 25, 0)');
  damp.addColorStop(1, 'rgba(6, 14, 20, 0.5)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, 0, size, size);

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 2, 2);
}

function makeBarrierWallTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(9981);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#33414c';
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = r % 2 === 0 ? 0 : size / (cols * 2);
    for (let c = -1; c <= cols; c++) {
      const x = c * (size / cols) + offset + 2;
      const y = r * rowH + 2;
      const w = size / cols - 4;
      const h = rowH - 4;
      const v = 54 + Math.round(rand() * 26);
      ctx.fillStyle = `rgb(${v},${v + 8},${v + 14})`;
      ctx.fillRect(x, y, w, h);
    }
  }

  ctx.strokeStyle = 'rgba(130, 148, 160, 0.25)';
  ctx.lineWidth = 2;
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(size, r * rowH);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 2, 1);
}

function makeWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(7731);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2d22';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(92, 68, 48, 0.28)' : 'rgba(20, 14, 10, 0.32)';
    ctx.fillRect(0, y, size, 1 + rand() * 3);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 1, 1);
}

function makeRadialGradientTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSkyBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#050d16');
  grad.addColorStop(0.48, '#0c1f2e');
  grad.addColorStop(0.76, '#183242');
  grad.addColorStop(1, '#1d303d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRepairMarkDecal(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(55213);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle dark scorch / oil patch under the old repair spot
  const scorch = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size * 0.44);
  scorch.addColorStop(0, 'rgba(205, 165, 108, 0.55)');
  scorch.addColorStop(0.55, 'rgba(130, 98, 62, 0.25)');
  scorch.addColorStop(1, 'rgba(40, 32, 24, 0)');
  ctx.fillStyle = scorch;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
  ctx.fill();

  // Weathered chalk ring segments (incomplete so it feels hand-drawn and faded)
  ctx.strokeStyle = 'rgba(232, 206, 162, 0.85)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.setLineDash([28, 16, 14, 22]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.31, 0.2, Math.PI * 2 - 0.15);
  ctx.stroke();

  ctx.setLineDash([12, 18]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.2, 0.6, Math.PI * 1.9);
  ctx.stroke();

  // Hand-scratched crosshairs
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(232, 206, 162, 0.6)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i += 1) {
    const a = rand() * Math.PI * 2;
    const r0 = size * (0.28 + rand() * 0.12);
    ctx.fillStyle = `rgba(215, 188, 140, ${0.25 + rand() * 0.35})`;
    ctx.fillRect(size / 2 + Math.cos(a) * r0, size / 2 + Math.sin(a) * r0, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeChalkArrowDecal(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(88412);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(226, 202, 162, 0.78)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([22, 14]);
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.88);
  ctx.lineTo(size * 0.5, size * 0.18);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(size * 0.28, size * 0.38);
  ctx.lineTo(size * 0.5, size * 0.14);
  ctx.lineTo(size * 0.72, size * 0.38);
  ctx.stroke();

  // Chalk dust speckles
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(220, 198, 160, ${0.15 + rand() * 0.3})`;
    ctx.fillRect(size * (0.25 + rand() * 0.5), size * (0.12 + rand() * 0.78), 3 + rand() * 3, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makePierCorrosionDecal(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(41907);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Damp salt-water halo around the marine junction base
  const brine = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size * 0.45);
  brine.addColorStop(0, 'rgba(186, 206, 214, 0.34)');
  brine.addColorStop(0.5, 'rgba(116, 148, 162, 0.22)');
  brine.addColorStop(1, 'rgba(40, 62, 74, 0)');
  ctx.fillStyle = brine;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Faded salt crust rim specks
  ctx.strokeStyle = 'rgba(218, 228, 232, 0.62)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 18, 8, 14]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.34, 0.1, Math.PI * 2 - 0.15);
  ctx.stroke();

  // Old corroded cable scuff line hinting the main amber cable departs westward
  ctx.setLineDash([18, 10]);
  ctx.strokeStyle = 'rgba(232, 168, 56, 0.84)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.5);
  ctx.quadraticCurveTo(size * 0.34, size * 0.54, size * 0.1, size * 0.48);
  ctx.stroke();

  // Salt & rust flecks
  ctx.setLineDash([]);
  for (let i = 0; i < 38; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = size * (0.14 + rand() * 0.32);
    ctx.fillStyle =
      i % 3 === 0 ? `rgba(176, 104, 48, ${0.28 + rand() * 0.28})` : `rgba(218, 226, 228, ${0.25 + rand() * 0.3})`;
    ctx.fillRect(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r, 3 + rand() * 4, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeHouseLegendDecal(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(66341);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle faded workshop chalk ring under the wall-mounted maintenance label
  const base = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.45);
  base.addColorStop(0, 'rgba(218, 192, 146, 0.26)');
  base.addColorStop(1, 'rgba(40, 32, 24, 0)');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Neutral chalk outlines of △, ○, □ (no color spoil — directs player to the wall chart!)
  ctx.strokeStyle = 'rgba(232, 210, 168, 0.8)';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Triangle (left)
  ctx.beginPath();
  ctx.moveTo(size * 0.24, size * 0.36);
  ctx.lineTo(size * 0.14, size * 0.56);
  ctx.lineTo(size * 0.34, size * 0.56);
  ctx.closePath();
  ctx.stroke();

  // Circle (center)
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.47, size * 0.1, 0, Math.PI * 2);
  ctx.stroke();

  // Square (right)
  ctx.strokeRect(size * 0.68, size * 0.37, size * 0.19, size * 0.19);

  // Small horizontal brush divider + weathered chalk flecks
  ctx.setLineDash([16, 12]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.16, size * 0.69);
  ctx.lineTo(size * 0.84, size * 0.69);
  ctx.stroke();

  ctx.setLineDash([]);
  for (let i = 0; i < 28; i += 1) {
    ctx.fillStyle = `rgba(220, 198, 160, ${0.18 + rand() * 0.26})`;
    ctx.fillRect(size * (0.12 + rand() * 0.76), size * (0.24 + rand() * 0.54), 3, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeRelayTraceDecal(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(73129);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Four weathered parallel conduit channels representing linked roadside relays 1-2-3-4
  const xs = [size * 0.2, size * 0.4, size * 0.6, size * 0.8];
  ctx.strokeStyle = 'rgba(226, 184, 102, 0.78)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const x of xs) {
    ctx.setLineDash([20, 10]);
    ctx.beginPath();
    ctx.moveTo(x, size * 0.86);
    ctx.lineTo(x, size * 0.14);
    ctx.stroke();

    // Terminal collar ring near center
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, size * 0.5, 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle dashed bridge bars hinting adjacent relays are coupled (1↔2, 2↔3, 3↔4)
  ctx.strokeStyle = 'rgba(214, 190, 146, 0.62)';
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 6]);
  for (let i = 0; i < 3; i += 1) {
    const y = i % 2 === 0 ? size * 0.34 : size * 0.66;
    ctx.beginPath();
    ctx.moveTo(xs[i], y);
    ctx.lineTo(xs[i + 1], y);
    ctx.stroke();
  }

  // Weathered copper dust flecks
  ctx.setLineDash([]);
  for (let i = 0; i < 24; i += 1) {
    ctx.fillStyle = `rgba(198, 134, 62, ${0.2 + rand() * 0.24})`;
    ctx.fillRect(size * (0.14 + rand() * 0.72), size * (0.14 + rand() * 0.72), 3 + rand() * 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeMaintenanceSignTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 320;
  const h = 216;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b2c36';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#b69458';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Subtle weathered coastal rust stains along edges
  ctx.fillStyle = 'rgba(116, 68, 36, 0.28)';
  ctx.fillRect(10, 10, 48, 22);
  ctx.fillRect(w - 64, h - 30, 52, 20);

  ctx.fillStyle = '#e5cf9e';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BAKIM ETİKETİ', w / 2, 38);

  // Thin divider under heading
  ctx.strokeStyle = 'rgba(158, 129, 80, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 58);
  ctx.lineTo(w - 28, 58);
  ctx.stroke();

  const rows: Array<{
    y: number;
    shape: 'triangle' | 'circle' | 'square';
    color: string;
    label: string;
  }> = [
    { y: 88, shape: 'triangle', color: '#4c96d8', label: 'Mavi' },
    { y: 132, shape: 'circle', color: '#e6a32e', label: 'Kehribar' },
    { y: 176, shape: 'square', color: '#49a870', label: 'Yeşil' },
  ];

  for (const row of rows) {
    const sx = 72;
    ctx.fillStyle = row.color;
    ctx.strokeStyle = '#dce6ed';
    ctx.lineWidth = 2;

    if (row.shape === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(sx, row.y - 13);
      ctx.lineTo(sx - 14, row.y + 11);
      ctx.lineTo(sx + 14, row.y + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (row.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(sx, row.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(sx - 11, row.y - 11, 22, 22);
      ctx.strokeRect(sx - 11, row.y - 11, 22, 22);
    }

    ctx.fillStyle = '#edf3f7';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, 118, row.y + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const { cobbleMap, cobbleRoughness, cobbleBump } = makeWetCobbleTextures(anisotropy);
  const plasterMap = makePlasterTexture(anisotropy);
  const wallBrickMap = makeBarrierWallTexture(anisotropy);
  const woodMap = makeWoodTexture(anisotropy);
  const contactShadow = makeRadialGradientTexture(
    'rgba(0, 0, 0, 0.55)',
    'rgba(0, 0, 0, 0.25)',
    'rgba(0, 0, 0, 0)',
  );
  const lightPool = makeRadialGradientTexture(
    'rgba(255, 206, 108, 0.62)',
    'rgba(245, 158, 11, 0.22)',
    'rgba(245, 158, 11, 0)',
  );
  const mistPuff = makeRadialGradientTexture(
    'rgba(128, 162, 184, 0.34)',
    'rgba(82, 116, 138, 0.16)',
    'rgba(16, 36, 52, 0)',
  );
  const skyBackdrop = makeSkyBackdrop();
  const repairMarkDecal = makeRepairMarkDecal(anisotropy);
  const chalkArrowDecal = makeChalkArrowDecal(anisotropy);
  const pierCorrosionDecal = makePierCorrosionDecal(anisotropy);
  const houseLegendDecal = makeHouseLegendDecal(anisotropy);
  const relayTraceDecal = makeRelayTraceDecal(anisotropy);
  const maintenanceSign = makeMaintenanceSignTexture(anisotropy);
  const windowCurtainMap = makeWarmWindowTexture(anisotropy, 'curtain');
  const windowSilhouetteAMap = makeWarmWindowTexture(anisotropy, 'lamp_plant');
  const windowSilhouetteBMap = makeWarmWindowTexture(anisotropy, 'figure_hint');
  const roofTileMap = makeClayRoofTileTexture(anisotropy);
  const rainGlassMap = makeRainGlassTexture(anisotropy);

  return {
    cobbleMap,
    cobbleRoughness,
    cobbleBump,
    plasterMap,
    wallBrickMap,
    woodMap,
    contactShadow,
    lightPool,
    mistPuff,
    skyBackdrop,
    repairMarkDecal,
    chalkArrowDecal,
    pierCorrosionDecal,
    houseLegendDecal,
    relayTraceDecal,
    maintenanceSign,
    windowCurtainMap,
    windowSilhouetteAMap,
    windowSilhouetteBMap,
    roofTileMap,
    rainGlassMap,
    dispose: () => {
      cobbleMap.dispose();
      cobbleRoughness.dispose();
      cobbleBump.dispose();
      plasterMap.dispose();
      wallBrickMap.dispose();
      woodMap.dispose();
      contactShadow.dispose();
      lightPool.dispose();
      mistPuff.dispose();
      skyBackdrop.dispose();
      repairMarkDecal.dispose();
      chalkArrowDecal.dispose();
      pierCorrosionDecal.dispose();
      houseLegendDecal.dispose();
      relayTraceDecal.dispose();
      maintenanceSign.dispose();
      windowCurtainMap.dispose();
      windowSilhouetteAMap.dispose();
      windowSilhouetteBMap.dispose();
      roofTileMap.dispose();
      rainGlassMap.dispose();
    },
  };
}

function makeWarmWindowTexture(
  anisotropy: number,
  variant: 'curtain' | 'lamp_plant' | 'figure_hint',
): THREE.CanvasTexture {
  const w = 160;
  const h = 220;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm interior amber tungsten gradient (brighter toward center/top lamp)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, h * 0.65);
  bg.addColorStop(0, '#ffe3a3');
  bg.addColorStop(0.45, '#f0ae4c');
  bg.addColorStop(0.85, '#b66920');
  bg.addColorStop(1, '#6f3a12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle indoor silhouettes behind sheer curtains
  ctx.fillStyle = 'rgba(54, 30, 14, 0.52)';
  if (variant === 'lamp_plant') {
    // Table lamp shade + potted windowsill plant
    ctx.fillRect(w * 0.34, h * 0.42, w * 0.32, h * 0.08);
    ctx.beginPath();
    ctx.moveTo(w * 0.3, h * 0.44);
    ctx.lineTo(w * 0.7, h * 0.44);
    ctx.lineTo(w * 0.62, h * 0.29);
    ctx.lineTo(w * 0.38, h * 0.29);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(w * 0.48, h * 0.44, w * 0.04, h * 0.34);
    ctx.fillRect(w * 0.22, h * 0.72, w * 0.14, h * 0.16);
    ctx.beginPath();
    ctx.ellipse(w * 0.29, h * 0.66, 18, 12, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'figure_hint') {
    // Soft distant domestic silhouette behind frosted lace (subtle head & shoulders)
    ctx.fillStyle = 'rgba(48, 28, 14, 0.44)';
    ctx.beginPath();
    ctx.arc(w * 0.58, h * 0.46, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.58, h * 0.76, 32, 46, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.34, h * 0.76, w * 0.48, h * 0.24);
  } else {
    // Warm bookshelf / quiet room horizon
    ctx.fillStyle = 'rgba(66, 36, 16, 0.32)';
    ctx.fillRect(w * 0.2, h * 0.68, w * 0.6, h * 0.32);
    ctx.fillRect(w * 0.26, h * 0.56, w * 0.12, h * 0.12);
    ctx.fillRect(w * 0.62, h * 0.52, w * 0.14, h * 0.16);
  }

  // Sheer pleated curtains draped down left & right edges
  for (const side of ['left', 'right'] as const) {
    const startX = side === 'left' ? 0 : w;
    const dir = side === 'left' ? 1 : -1;
    const curtainW = variant === 'curtain' ? w * 0.26 : w * 0.21;
    const grad = ctx.createLinearGradient(startX, 0, startX + dir * curtainW, 0);
    grad.addColorStop(0, 'rgba(72, 48, 28, 0.68)');
    grad.addColorStop(0.65, 'rgba(130, 92, 52, 0.36)');
    grad.addColorStop(1, 'rgba(170, 128, 76, 0.08)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + dir * curtainW * 1.05, 0);
    ctx.quadraticCurveTo(
      startX + dir * curtainW * 0.62,
      h * 0.55,
      startX + dir * curtainW * 1.18,
      h,
    );
    ctx.lineTo(startX, h);
    ctx.closePath();
    ctx.fill();

    // Soft vertical pleat lines
    ctx.strokeStyle = 'rgba(42, 24, 12, 0.28)';
    ctx.lineWidth = 2;
    for (let p = 1; p <= 2; p += 1) {
      const px = startX + dir * (curtainW * (0.28 * p));
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.quadraticCurveTo(px - dir * 5, h * 0.55, px + dir * 4, h);
      ctx.stroke();
    }
  }

  // Crisp wooden window cross mullions
  ctx.fillStyle = '#2d2118';
  ctx.fillRect(w * 0.5 - 3, 0, 6, h);
  ctx.fillRect(0, h * 0.48 - 3, w, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeClayRoofTileTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(88421);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b201b';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : cw * 0.5;
    for (let c = -1; c <= cols; c += 1) {
      const x = c * cw + offset;
      const y = r * rh;
      const v = 0.8 + rand() * 0.4;
      const cr = Math.round(108 * v);
      const cg = Math.round(52 * v);
      const cb = Math.round(40 * v);
      const g = ctx.createLinearGradient(x, y, x + cw, y);
      g.addColorStop(0, `rgb(${Math.round(cr * 0.65)},${Math.round(cg * 0.65)},${Math.round(cb * 0.65)})`);
      g.addColorStop(0.5, `rgb(${Math.min(255, Math.round(cr * 1.15))},${Math.round(cg * 1.05)},${Math.round(cb * 1.0)})`);
      g.addColorStop(1, `rgb(${Math.round(cr * 0.6)},${Math.round(cg * 0.6)},${Math.round(cb * 0.6)})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, cw - 2, rh - 1, [3, 3, 6, 6]);
      ctx.fill();

      // Subtle coastal damp moss/salt shadow along bottom overlap
      if (rand() > 0.58) {
        ctx.fillStyle = 'rgba(26, 40, 32, 0.24)';
        ctx.fillRect(x + 2, y + rh - 5, cw - 4, 4);
      }
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), true, anisotropy, 3, 2);
}

function makeRainGlassTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const rand = seededRandom(55913);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Subtle misted condensation around edges
  const edge = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.22, size * 0.5, size * 0.5, size * 0.68);
  edge.addColorStop(0, 'rgba(180, 210, 228, 0.0)');
  edge.addColorStop(1, 'rgba(170, 204, 224, 0.34)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);

  // Vertical curved rain streaks & beads
  for (let i = 0; i < 42; i += 1) {
    const sx = 6 + rand() * (size - 12);
    const sy = rand() * size * 0.7;
    const len = 24 + rand() * 90;
    const drift = (rand() - 0.5) * 10;
    ctx.strokeStyle = `rgba(215, 236, 250, ${0.18 + rand() * 0.25})`;
    ctx.lineWidth = 1 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + drift * 0.5, sy + len * 0.5, sx + drift, sy + len);
    ctx.stroke();

    ctx.fillStyle = 'rgba(235, 246, 255, 0.42)';
    ctx.beginPath();
    ctx.arc(sx + drift, sy + len, 1.4 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 55; i += 1) {
    const dx = 6 + rand() * (size - 12);
    const dy = 6 + rand() * (size - 12);
    ctx.fillStyle = `rgba(220, 238, 250, ${0.14 + rand() * 0.26})`;
    ctx.beginPath();
    ctx.arc(dx, dy, 1 + rand() * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
