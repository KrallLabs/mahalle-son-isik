import * as THREE from 'three';
import { SPATIAL_MEMORY_ANCHORS, SpatialEchoFrame } from './spatialMemory';

interface AnchorVisualItem {
  id: string;
  baseX: number;
  baseZ: number;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  silhouetteGroup: THREE.Group;
  silhouetteMat: THREE.MeshBasicMaterial;
}

/**
 * Minimal, restrained Three.js visual representation for Layer 2 Spatial Memory anchors.
 * Shares geometries across all anchors and reuses a single dynamic echo PointLight
 * to remain lightweight on mobile GPUs — zero neon/sci-fi FX.
 */
export class SpatialMemoryRig {
  public readonly root = new THREE.Group();
  private readonly items: AnchorVisualItem[] = [];
  private readonly sharedEchoLight: THREE.PointLight;
  private readonly sharedGeos: THREE.BufferGeometry[] = [];

  constructor() {
    this.root.name = 'spatial_memory_anchors';

    const ringGeo = new THREE.RingGeometry(0.42, 0.56, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const skirtGeo = new THREE.CylinderGeometry(0.18, 0.27, 0.92, 10);
    const torsoGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.56, 10);
    const shouldersGeo = new THREE.SphereGeometry(0.22, 10, 8);
    const headGeo = new THREE.SphereGeometry(0.125, 10, 10);
    this.sharedGeos.push(ringGeo, skirtGeo, torsoGeo, shouldersGeo, headGeo);

    this.sharedEchoLight = new THREE.PointLight('#d8c196', 0, 5.5, 1.8);
    this.sharedEchoLight.castShadow = false;
    this.sharedEchoLight.visible = false;
    this.root.add(this.sharedEchoLight);

    for (const def of SPATIAL_MEMORY_ANCHORS) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#d4be92',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(def.x, 0.082, def.z);
      ringMesh.visible = false;
      this.root.add(ringMesh);

      const silhouetteGroup = new THREE.Group();
      silhouetteGroup.position.set(def.x + 0.5, 0.04, def.z - 0.1);
      silhouetteGroup.rotation.y = -Math.PI * 0.42;
      silhouetteGroup.visible = false;

      const silhouetteMat = new THREE.MeshBasicMaterial({
        color: '#d2c7af',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      const skirt = new THREE.Mesh(skirtGeo, silhouetteMat);
      skirt.position.set(0, 0.46, 0);
      silhouetteGroup.add(skirt);

      const torso = new THREE.Mesh(torsoGeo, silhouetteMat);
      torso.position.set(0, 1.18, 0);
      silhouetteGroup.add(torso);

      const shoulders = new THREE.Mesh(shouldersGeo, silhouetteMat);
      shoulders.scale.set(1.18, 0.52, 0.72);
      shoulders.position.set(0, 1.44, 0);
      silhouetteGroup.add(shoulders);

      const head = new THREE.Mesh(headGeo, silhouetteMat);
      head.position.set(0, 1.66, 0);
      silhouetteGroup.add(head);

      this.root.add(silhouetteGroup);

      this.items.push({
        id: def.id,
        baseX: def.x,
        baseZ: def.z,
        ringMesh,
        ringMat,
        silhouetteGroup,
        silhouetteMat,
      });
    }
  }

  public update(frame: SpatialEchoFrame, elapsedSec: number): void {
    const gentleBreath = 0.85 + Math.sin(elapsedSec * 2.2) * 0.15;
    let activeLightShown = false;

    for (const item of this.items) {
      const isNearby = frame.nearbyAnchorId === item.id;
      const isEchoing = frame.activeAnchorId === item.id && frame.envelope > 0.01;

      if (isNearby || isEchoing) {
        item.ringMesh.visible = true;
        item.ringMat.opacity = isEchoing
          ? 0.34 * frame.envelope
          : 0.24 * frame.nearbyShimmer * gentleBreath;
        const pulseScale = isEchoing
          ? 1 + frame.envelope * 0.14
          : 0.98 + Math.sin(elapsedSec * 2.4) * 0.03;
        item.ringMesh.scale.setScalar(pulseScale);
      } else {
        item.ringMesh.visible = false;
        item.ringMat.opacity = 0;
      }

      if (isEchoing) {
        const sx = item.baseX + 0.5 + (1 - frame.envelope) * 0.08;
        const sy = 0.04 + (1 - frame.envelope) * 0.06;
        const sz = item.baseZ - 0.1;
        item.silhouetteGroup.visible = true;
        item.silhouetteMat.opacity = 0.36 * frame.envelope;
        item.silhouetteGroup.position.set(sx, sy, sz);
        item.silhouetteGroup.rotation.y = -Math.PI * 0.42 + Math.sin(elapsedSec * 0.9) * 0.08;

        this.sharedEchoLight.visible = true;
        this.sharedEchoLight.position.set(sx, sy + 1.35, sz + 0.15);
        this.sharedEchoLight.intensity = 3.6 * frame.envelope;
        activeLightShown = true;
      } else {
        item.silhouetteGroup.visible = false;
        item.silhouetteMat.opacity = 0;
      }
    }

    if (!activeLightShown) {
      this.sharedEchoLight.visible = false;
      this.sharedEchoLight.intensity = 0;
    }
  }

  public reset(): void {
    this.sharedEchoLight.visible = false;
    this.sharedEchoLight.intensity = 0;
    for (const item of this.items) {
      item.ringMesh.visible = false;
      item.ringMat.opacity = 0;
      item.silhouetteGroup.visible = false;
      item.silhouetteMat.opacity = 0;
    }
  }

  public dispose(): void {
    for (const geo of this.sharedGeos) {
      geo.dispose();
    }
    this.sharedGeos.length = 0;
    for (const item of this.items) {
      item.ringMat.dispose();
      item.silhouetteMat.dispose();
    }
    this.items.length = 0;
  }
}
