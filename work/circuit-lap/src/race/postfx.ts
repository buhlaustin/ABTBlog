import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { SSRPass } from "three/examples/jsm/postprocessing/SSRPass.js";
import type { ReflectorForSSRPass } from "three/examples/jsm/objects/ReflectorForSSRPass.js";
import type { QualityProfile } from "@/lib/graphicsQuality";

const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    exposure: { value: 1.08 },
    saturation: { value: 1.12 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float exposure;
    uniform float saturation;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 color = c.rgb * exposure;
      float l = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(vec3(l), color, saturation);
      color = pow(color, vec3(0.95));
      color.b *= 1.04;
      color.r *= 1.02;
      gl_FragColor = vec4(color, c.a);
    }
  `,
};

export interface ComposerOptions {
  profile: QualityProfile;
  groundReflector: ReflectorForSSRPass | null;
}

export class RaceComposer {
  readonly composer: EffectComposer;
  private grade: ShaderPass | null;
  private ssrPass: SSRPass | null = null;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    options: ComposerOptions
  ) {
    const { profile, groundReflector } = options;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    if (profile.useSsr && groundReflector) {
      this.ssrPass = new SSRPass({
        renderer,
        scene,
        camera,
        width,
        height,
        groundReflector,
        selects: null,
      });
      this.ssrPass.thickness = 0.018;
      this.ssrPass.maxDistance = 52;
      this.ssrPass.opacity = 0.58;
      this.composer.addPass(this.ssrPass);
    }

    if (profile.bloomStrength > 0.001) {
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        profile.bloomStrength,
        profile.bloomRadius,
        profile.bloomThreshold
      );
      this.composer.addPass(bloom);
    }

    if (profile.colorGrade) {
      this.grade = new ShaderPass(ColorGradeShader);
      this.composer.addPass(this.grade);
    } else {
      this.grade = null;
    }

    this.composer.addPass(new OutputPass());
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
    if (this.ssrPass) this.ssrPass.setSize(width, height);
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
  }
}