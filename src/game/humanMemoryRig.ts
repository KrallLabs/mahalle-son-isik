import * as THREE from 'three';
import { HUMAN_MEMORY_ENCOUNTERS, HumanMemoryFrame } from './humanMemory';

interface ResidentVisualItem {
  id: string;
  root: THREE.Group;
  headPivot: THREE.Group;
  shouldersPivot: THREE.Group;
  softLight: THREE.PointLight;
}

/**
 * Restrained stylized coastal resident figure for Stage 4 Human Memory encounter.
 * Stands naturally on the street near the pier approach; performs subtle breathing
 * and a brief head bow/nod during the quiet_remembrance emotional reaction.
 */
export class HumanMemoryRig {
  public readonly root = new THREE.Group();
  private readonly items: ResidentVisualItem[] = [];

  constructor() {
    this.root.name = 'human_memory_residents';

    const trousersMat = new THREE.MeshStandardMaterial({
      color: '#1b2229',
      roughness: 0.9,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#c8a58c',
      roughness: 0.78,
    });
    const palettes: Array<{ coat: string; scarf: string; beanie: string; yaw: number }> = [
      { coat: '#2d3f4c', scarf: '#7d6c53', beanie: '#3c312b', yaw: Math.PI * 0.62 },
      { coat: '#33453d', scarf: '#6e5c4a', beanie: '#2d3338', yaw: Math.PI * 0.2 },
      { coat: '#453835', scarf: '#7a705b', beanie: '#2f2926', yaw: Math.PI * 0.85 },
      { coat: '#2b3944', scarf: '#825d42', beanie: '#362e29', yaw: -Math.PI * 0.52 },
    ];

    HUMAN_MEMORY_ENCOUNTERS.forEach((enc, idx) => {
      const style = palettes[idx % palettes.length];
      const coatMat = new THREE.MeshStandardMaterial({
        color: style.coat,
        roughness: 0.88,
        metalness: 0.04,
      });
      const scarfMat = new THREE.MeshStandardMaterial({
        color: style.scarf,
        roughness: 0.92,
      });
      const beanieMat = new THREE.MeshStandardMaterial({
        color: style.beanie,
        roughness: 0.94,
      });

      const fig = new THREE.Group();
      fig.position.set(enc.x, 0, enc.z);
      fig.rotation.y = style.yaw;

      // Legs / boots
      const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.074, 0.78, 8), trousersMat);
      leftLeg.position.set(-0.1, 0.39, 0);
      leftLeg.castShadow = true;
      fig.add(leftLeg);

      const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.074, 0.78, 8), trousersMat);
      rightLeg.position.set(0.1, 0.39, 0);
      rightLeg.castShadow = true;
      fig.add(rightLeg);

      const shouldersPivot = new THREE.Group();
      shouldersPivot.position.set(0, 0.78, 0);
      fig.add(shouldersPivot);

      // Long weathered wool coat
      const coatLower = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.44, 10), coatMat);
      coatLower.position.set(0, 0.05, 0);
      coatLower.castShadow = true;
      shouldersPivot.add(coatLower);

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.56, 10), coatMat);
      torso.position.set(0, 0.42, 0);
      torso.castShadow = true;
      shouldersPivot.add(torso);

      // Folded resting arms
      const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.54, 8), coatMat);
      leftArm.position.set(-0.24, 0.38, 0.03);
      leftArm.rotation.z = 0.14;
      shouldersPivot.add(leftArm);

      const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.54, 8), coatMat);
      rightArm.position.set(0.24, 0.38, 0.03);
      rightArm.rotation.z = -0.14;
      shouldersPivot.add(rightArm);

      // Muted knit scarf
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.048, 7, 14), scarfMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.69, 0);
      shouldersPivot.add(scarf);

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.76, 0);
      shouldersPivot.add(headPivot);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), skinMat);
      head.position.set(0, 0.11, 0);
      head.castShadow = true;
      headPivot.add(head);

      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        beanieMat,
      );
      beanie.position.set(0, 0.14, 0);
      headPivot.add(beanie);

      // Very gentle warm shoulder glow when recalling the memory
      const softLight = new THREE.PointLight('#d6b98b', 0.45, 4.2, 1.8);
      softLight.position.set(0, 1.45, 0.4);
      softLight.castShadow = false;
      fig.add(softLight);

      this.root.add(fig);
      this.items.push({
        id: enc.id,
        root: fig,
        headPivot,
        shouldersPivot,
        softLight,
      });
    });
  }

  public update(frame: HumanMemoryFrame, elapsedSec: number): void {
    const breath = Math.sin(elapsedSec * 1.45) * 0.014;
    for (const item of this.items) {
      const reacting = frame.activeResidentId === item.id && frame.reactionEnvelope > 0.01;
      item.shouldersPivot.position.y = 0.78 + breath;
      item.headPivot.rotation.x = reacting
        ? 0.22 * frame.reactionEnvelope
        : Math.sin(elapsedSec * 0.8) * 0.025;
      item.headPivot.rotation.y = reacting
        ? -0.26 * frame.reactionEnvelope
        : Math.sin(elapsedSec * 0.45) * 0.06;
      item.softLight.intensity = reacting
        ? 0.45 + 1.45 * frame.reactionEnvelope
        : frame.nearbyResidentId === item.id
          ? 0.85
          : 0.35;
    }
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
    this.items.length = 0;
  }
}
