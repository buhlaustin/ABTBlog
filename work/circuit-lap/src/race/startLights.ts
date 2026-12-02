import * as THREE from "three";

export class StartLightGantry {
  readonly group = new THREE.Group();
  private lamps: THREE.Mesh[] = [];
  private onMat: THREE.MeshStandardMaterial;
  private offMat: THREE.MeshStandardMaterial;
  private greenMat: THREE.MeshStandardMaterial;

  constructor(startPos: THREE.Vector3, tangent: THREE.Vector3, trackWidth: number) {
    const yaw = Math.atan2(tangent.x, tangent.z);
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const gantry = new THREE.Mesh(
      new THREE.BoxGeometry(trackWidth + 4, 0.35, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.6, roughness: 0.4 })
    );
    gantry.position.copy(startPos).add(new THREE.Vector3(0, 5.2, 0));
    gantry.rotation.y = yaw;
    this.group.add(gantry);

    const poleL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 5.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.5, roughness: 0.5 })
    );
    poleL.position.copy(startPos).addScaledVector(right, -(trackWidth / 2 + 1.8)).setY(2.7);
    const poleR = poleL.clone();
    poleR.position.copy(startPos).addScaledVector(right, trackWidth / 2 + 1.8).setY(2.7);
    this.group.add(poleL, poleR);

    this.offMat = new THREE.MeshStandardMaterial({ color: 0x331111, emissive: 0x220000, emissiveIntensity: 0.2 });
    this.onMat = new THREE.MeshStandardMaterial({ color: 0xff4444, emissive: 0xff2222, emissiveIntensity: 1.1 });
    this.greenMat = new THREE.MeshStandardMaterial({ color: 0x44ff88, emissive: 0x22ff66, emissiveIntensity: 1.2 });

    const lampGeom = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 16);
    for (let i = 0; i < 5; i++) {
      const lamp = new THREE.Mesh(lampGeom, this.offMat.clone());
      const u = (i - 2) * 1.15;
      lamp.position
        .copy(startPos)
        .addScaledVector(right, u)
        .add(new THREE.Vector3(0, 5.35, 0));
      lamp.rotation.x = Math.PI / 2;
      this.lamps.push(lamp);
      this.group.add(lamp);
    }
    this.setCountdown(null, "menu");
  }

  setCountdown(count: number | null, phase: string): void {
    const racing = phase === "racing";
    const showGreen = racing || count === 0;
    const redsOn = count !== null && count > 0 && !racing;
    const litCount = redsOn ? Math.min(5, Math.max(1, count)) : 0;

    this.lamps.forEach((lamp, i) => {
      const mat = lamp.material as THREE.MeshStandardMaterial;
      if (showGreen) {
        mat.color.copy(this.greenMat.color);
        mat.emissive.copy(this.greenMat.emissive);
        mat.emissiveIntensity = this.greenMat.emissiveIntensity;
      } else if (redsOn && i < litCount) {
        mat.color.copy(this.onMat.color);
        mat.emissive.copy(this.onMat.emissive);
        mat.emissiveIntensity = this.onMat.emissiveIntensity;
      } else {
        mat.color.copy(this.offMat.color);
        mat.emissive.copy(this.offMat.emissive);
        mat.emissiveIntensity = this.offMat.emissiveIntensity;
      }
    });
  }
}