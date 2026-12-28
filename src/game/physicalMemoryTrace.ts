import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';
import { GENERATOR_POS, HERO_STREETLAMP_POS, ROUTE_NODE_DEFS } from './worldLayout';

interface TraceItem {
  id: string;
  worldPos: THREE.Vector3;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  baseOpacity: number;
}

/**
 * PhysicalMemoryTrace renders subtle, grounded historical maintenance traces
 * (faded chalk repair arrows, scorch/solder scuffs, stencil rings, and worn cable paths)
 * flush on wet cobblestone surfaces. They stay invisible until the Anı Feneri illuminates
 * them and softly fade away when the lantern turns off.
 */
export class PhysicalMemoryTrace {
  public readonly root = new THREE.Group();
  private readonly items: TraceItem[] = [];
  private readonly revealVec = new THREE.Vector3();

  constructor(textures: ProceduralTexturePack) {
    this.root.name = 'physical_memory_traces';

    const createTraceMat = (
      map: THREE.CanvasTexture,
      tintHex: string,
      maxOpacity: number,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: map },
          uTint: { value: new THREE.Color(tintHex) },
          uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
          uRevealRadius: { value: 5.8 },
          uLanternActive: { value: 1 },
          uMaxOpacity: { value: maxOpacity },
          uBoost: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform vec3 uTint;
          uniform vec3 uLanternPos;
          uniform float uRevealRadius;
          uniform float uLanternActive;
          uniform float uMaxOpacity;
          uniform float uBoost;

          varying vec2 vUv;
          varying vec3 vWorldPos;

          void main() {
            float dist = distance(vWorldPos, uLanternPos);
            float reveal = (1.0 - smoothstep(uRevealRadius * 0.25, uRevealRadius, dist)) * uLanternActive;
            float mask = max(reveal, uBoost * 0.42);
            if (mask < 0.01) discard;

            vec4 tex = texture2D(uMap, vUv);
            float alpha = tex.a * uMaxOpacity * mask;
            if (alpha < 0.01) discard;

            gl_FragColor = vec4(tex.rgb * uTint, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

    const addDecal = (
      id: string,
      x: number,
      z: number,
      width: number,
      depth: number,
      rotY: number,
      map: THREE.CanvasTexture,
      tintHex: string,
      maxOpacity: number,
    ) => {
      const geo = new THREE.PlaneGeometry(width, depth);
      geo.rotateX(-Math.PI / 2);
      const material = createTraceMat(map, tintHex, maxOpacity);
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(x, 0.042, z);
      mesh.rotation.y = rotY;
      this.root.add(mesh);

      this.items.push({
        id,
        worldPos: new THREE.Vector3(x, 0.08, z),
        mesh,
        material,
        baseOpacity: maxOpacity,
      });
    };

    const n1 = ROUTE_NODE_DEFS[0];
    const n2 = ROUTE_NODE_DEFS[1];
    const n3 = ROUTE_NODE_DEFS[2];

    // 1) Salt-weathered repair stencil near İskele box leading west onto street
    addDecal('trace_pier_mark', n1.x, n1.z + 0.65, 2.0, 2.0, 0.25, textures.repairMarkDecal, '#d49a38', 0.72);
    addDecal('trace_arrow_1', 6.4, -8.1, 1.2, 1.65, -Math.PI * 0.46, textures.chalkArrowDecal, '#d8a64e', 0.65);
    addDecal('trace_arrow_2', 1.6, -4.6, 1.25, 1.7, -Math.PI * 0.24, textures.chalkArrowDecal, '#d8a64e', 0.62);

    // 2) Courtyard chalk cues directing toward Ev Duvarı maintenance label (south wall)
    addDecal('trace_arrow_3', -4.2, 0.15, 1.25, 1.7, -Math.PI * 0.5, textures.chalkArrowDecal, '#d8a64e', 0.62);
    addDecal('trace_house_wall', n2.x, n2.z + 0.2, 2.2, 2.2, -0.25, textures.repairMarkDecal, '#d49a38', 0.78);
    addDecal('trace_arrow_4', -6.85, -4.5, 1.25, 1.7, -0.45, textures.chalkArrowDecal, '#d8a64e', 0.64);

    // 3) Ground trace at Yol Kenarı access hatch leading straight north to sheltered generator
    addDecal('trace_roadside_box', n3.x, n3.z, 2.15, 2.15, 0.12, textures.repairMarkDecal, '#d49a38', 0.76);
    addDecal('trace_arrow_5', -3.35, -11.4, 1.25, 1.7, -0.05, textures.chalkArrowDecal, '#d8a64e', 0.66);
    addDecal('trace_gen_skid', GENERATOR_POS.x + 1.0, GENERATOR_POS.z + 0.75, 1.55, 1.55, 0.22, textures.chalkArrowDecal, '#e0a538', 0.68);

    // 4) Faint old trench line between sheltered generator & hero street lamp
    const feedStartX = GENERATOR_POS.x + 0.68;
    const feedStartZ = GENERATOR_POS.z - 0.05;
    const midX = (feedStartX + HERO_STREETLAMP_POS.x) * 0.5;
    const midZ = (feedStartZ + HERO_STREETLAMP_POS.z) * 0.5;
    const angleToLamp = Math.atan2(HERO_STREETLAMP_POS.x - feedStartX, HERO_STREETLAMP_POS.z - feedStartZ);
    addDecal('trace_lamp_trench', midX, midZ, 1.2, 2.2, angleToLamp, textures.chalkArrowDecal, '#d49a38', 0.64);
  }

  /**
   * Updates lantern-gated fade visibility and returns true when at least one
   * physical memory trace is actively illuminated inside the Anı Feneri beam.
   */
  public update(
    lanternWorldPos: THREE.Vector3,
    revealRadius: number,
    lanternActiveFloat: number,
    repairedBoost: number,
  ): boolean {
    let anyIlluminated = false;
    this.revealVec.copy(lanternWorldPos);

    for (const item of this.items) {
      const u = item.material.uniforms;
      u.uLanternPos.value.copy(this.revealVec);
      u.uRevealRadius.value = revealRadius;
      u.uLanternActive.value = lanternActiveFloat;

      // Boost only the repaired generator-to-streetlamp trench subtly once B is connected
      const isLampTrace = item.id === 'trace_lamp_trench' || item.id === 'trace_roadside_box';
      u.uBoost.value = isLampTrace ? repairedBoost : 0;

      if (lanternActiveFloat > 0.35 && item.worldPos.distanceTo(this.revealVec) <= revealRadius * 0.92) {
        anyIlluminated = true;
      }
    }

    return anyIlluminated;
  }

  public clearTemporaryVisibility(): void {
    for (const item of this.items) {
      item.material.uniforms.uLanternActive.value = 0;
      item.material.uniforms.uBoost.value = 0;
    }
  }

  public dispose(): void {
    for (const item of this.items) {
      item.mesh.geometry.dispose();
      item.material.dispose();
    }
    this.items.length = 0;
  }
}
