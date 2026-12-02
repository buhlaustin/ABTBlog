import * as THREE from "three";
import { buildMinimapData, subsampleOutline, type MinimapPoint } from "./minimap";
import { RacePhysics } from "./physics";
import { createTrack, nearestTrackParam, type TrackData } from "./track";
import { DustParticles } from "./dust";
import { RaceComposer } from "./postfx";
import {
  addClouds,
  addSkyDome,
  configureRenderer,
  configureSceneFog,
  scatterForest,
  setupImageBasedLighting,
} from "./visuals";
import { spawnVehicle, stepAiVehicle, stepArcadeVehicle, syncMesh, type VehicleBody } from "./vehicle";
import { TOTAL_LAPS, TRACK_WIDTH, type HudSnapshot, type InputState, type RacePhase } from "./types";

export type HudListener = (snap: HudSnapshot) => void;

const COUNTDOWN_SEC = 3;

export class RaceRuntime {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private track: TrackData;
  private player: VehicleBody;
  private rivals: VehicleBody[];
  private raf = 0;
  private lastFrame = 0;
  private phase: RacePhase = "menu";
  private countdownLeft = COUNTDOWN_SEC;
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private raceStartMs = 0;
  private lapStartMs = 0;
  private raceTimeMs = 0;
  private lapTimeMs = 0;
  private lastLapMs: number | null = null;
  private bestLapMs: number | null = null;
  private hudListener: HudListener | null = null;
  private input: InputState = { throttle: 0, brake: 0, steer: 0 };
  private keys = new Set<string>();
  private resizeObs: ResizeObserver;
  private physics = new RacePhysics();
  private minimapOutline: MinimapPoint[] = [];
  private composer: RaceComposer;
  private pmrem: THREE.PMREMGenerator;
  private dust: DustParticles;
  private baseFov = 52;

  static async create(el: HTMLElement): Promise<RaceRuntime> {
    const rt = new RaceRuntime(el);
    await rt.initPhysics();
    return rt;
  }

  constructor(el: HTMLElement) {
    const w = el.clientWidth || 640;
    const h = el.clientHeight || 480;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    configureRenderer(this.renderer);
    el.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    configureSceneFog(this.scene);
    addSkyDome(this.scene);
    const ibl = setupImageBasedLighting(this.renderer, this.scene);
    this.pmrem = ibl.pmrem;
    addClouds(this.scene);

    this.camera = new THREE.PerspectiveCamera(this.baseFov, w / h, 0.5, 400);
    this.camera.position.set(0, 8, 14);

    const hemi = new THREE.HemisphereLight(0xc8e4ff, 0x3d6b45, 0.62);
    const sun = new THREE.DirectionalLight(0xffecd2, 1.45);
    sun.position.set(55, 95, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.camera.left = -90;
    sun.shadow.camera.right = 90;
    sun.shadow.camera.top = 90;
    sun.shadow.camera.bottom = -90;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 220;
    const fill = new THREE.DirectionalLight(0x8eb8ff, 0.35);
    fill.position.set(-40, 30, -20);
    this.scene.add(hemi, sun, fill);

    this.track = createTrack(this.scene, this.renderer);
    scatterForest(this.scene, this.track.curve);

    this.dust = new DustParticles();
    this.scene.add(this.dust.object);

    this.composer = new RaceComposer(this.renderer, this.scene, this.camera, w, h);

    const start = this.track.curve.getPointAt(0);
    const tan = this.track.curve.getTangentAt(0).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    this.player = spawnVehicle(
      { color: 0x1d9bf0, emissive: 0x0a3d66, maxSpeed: 42, accel: 28 },
      start.x,
      start.z - 2,
      yaw
    );
    this.scene.add(this.player.group);

    this.rivals = [
      spawnVehicle(
        { color: 0xf4a261, ai: true, maxSpeed: 38, accel: 24 },
        start.x + 3,
        start.z - 5,
        yaw
      ),
      spawnVehicle(
        { color: 0x9b5de5, ai: true, maxSpeed: 36, accel: 23 },
        start.x - 3,
        start.z - 8,
        yaw
      ),
      spawnVehicle(
        { color: 0x2ec4b6, ai: true, maxSpeed: 37, accel: 24 },
        start.x + 5,
        start.z - 10,
        yaw
      ),
    ];
    for (const r of this.rivals) this.scene.add(r.group);

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);

    this.resizeObs = new ResizeObserver(() => this.onResize(el));
    this.resizeObs.observe(el);

    this.lastFrame = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.tick(dt);
      this.render();
    };
    this.raf = requestAnimationFrame(loop);
    this.minimapOutline = subsampleOutline(
      this.track.samples.map((p) => ({ x: p.x, z: p.z })),
      6
    );
    this.emitHud();
  }

  private async initPhysics(): Promise<void> {
    await this.physics.init();
    this.physics.buildBarrierWalls(this.track.samples, this.track.tangents);
    this.physics.createPlayerBody(this.player.x, this.player.z, this.player.heading);
  }

  setHudListener(fn: HudListener | null) {
    this.hudListener = fn;
    this.emitHud();
  }

  setTouchInput(partial: Partial<InputState>) {
    if (partial.throttle !== undefined) this.input.throttle = partial.throttle;
    if (partial.brake !== undefined) this.input.brake = partial.brake;
    if (partial.steer !== undefined) this.input.steer = partial.steer;
  }

  startRace() {
    this.resetPositions();
    this.phase = "countdown";
    this.countdownLeft = COUNTDOWN_SEC;
    this.player.lap = 0;
    this.player.finished = false;
    this.player.lastT = 0;
    for (const r of this.rivals) {
      r.lap = 0;
      r.finished = false;
      r.lastT = 0;
      r.curveT = Math.random() * 0.05;
    }
    this.raceTimeMs = 0;
    this.lapTimeMs = 0;
    this.lastLapMs = null;
    this.bestLapMs = null;
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.emitHud();
    this.countdownTimer = setInterval(() => {
      this.countdownLeft -= 1;
      if (this.countdownLeft <= 0) {
        if (this.countdownTimer) clearInterval(this.countdownTimer);
        this.countdownTimer = null;
        this.phase = "racing";
        this.raceStartMs = performance.now();
        this.lapStartMs = this.raceStartMs;
      }
      this.emitHud();
    }, 1000);
  }

  backToMenu() {
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.countdownTimer = null;
    this.phase = "menu";
    this.emitHud();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.resizeObs.disconnect();
    this.physics.dispose();
    this.composer.dispose();
    this.pmrem.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resetPositions() {
    const start = this.track.curve.getPointAt(0);
    const tan = this.track.curve.getTangentAt(0).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    const right = new THREE.Vector3(-tan.z, 0, tan.x);
    const slots = [
      [0, -2],
      [3, -5],
      [-3, -8],
      [5, -10],
    ];
    const all = [this.player, ...this.rivals];
    all.forEach((v, i) => {
      const [lat, back] = slots[i] ?? [0, -2];
      v.x = start.x + right.x * lat;
      v.z = start.z + right.z * lat + back;
      v.heading = yaw;
      v.speed = 0;
      v.steer = 0;
      syncMesh(v);
    });
    if (this.physics.isReady()) {
      this.physics.createPlayerBody(this.player.x, this.player.z, this.player.heading);
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readKeyboard(): InputState {
    let throttle = this.input.throttle;
    let brake = this.input.brake;
    let steer = this.input.steer;
    const up = this.keys.has("ArrowUp") || this.keys.has("KeyW");
    const down = this.keys.has("ArrowDown") || this.keys.has("KeyS");
    const left = this.keys.has("ArrowLeft") || this.keys.has("KeyA");
    const right = this.keys.has("ArrowRight") || this.keys.has("KeyD");
    if (up) throttle = 1;
    else if (this.input.throttle === 1 && !up) throttle = 0;
    if (down) brake = 1;
    else if (this.input.brake === 1 && !down) brake = 0;
    let kSteer = 0;
    if (left) kSteer -= 1;
    if (right) kSteer += 1;
    if (kSteer !== 0) steer = kSteer;
    else if (steer !== 0 && this.input.steer === steer && !left && !right) {
      /* keep touch steer */
    } else if (!left && !right && Math.abs(this.input.steer) < 0.01) steer = 0;
    else if (!left && !right) steer = this.input.steer;
    return { throttle, brake, steer };
  }

  private trackHalf = TRACK_WIDTH / 2;

  private tick(dt: number) {
    if (this.phase === "racing") {
      this.raceTimeMs = performance.now() - this.raceStartMs;
      this.lapTimeMs = performance.now() - this.lapStartMs;
    }

    const inp = this.phase === "racing" ? this.readKeyboard() : { throttle: 0, brake: 0, steer: 0 };

    const playerNear = nearestTrackParam(this.player.x, this.player.z, this.track.samples);
    const offPlayer = Math.abs(playerNear.lateral) > this.trackHalf || playerNear.dist > this.trackHalf + 2;
    this.updateLap(this.player, playerNear.t);

    if (this.phase === "racing" && !this.player.finished) {
      const usePhysics = this.physics.isReady();
      stepArcadeVehicle(
        this.player,
        dt,
        inp.throttle,
        inp.brake,
        inp.steer,
        offPlayer,
        !usePhysics
      );
      if (usePhysics) {
        this.physics.stepPlayer(this.player);
        this.physics.simulate(dt);
        this.physics.pullPlayer(this.player);
        syncMesh(this.player);
      }
      const drift = Math.abs(inp.steer) > 0.35 && Math.abs(this.player.speed) > 8;
      if (offPlayer || drift) {
        const rate = offPlayer ? 3 : 1;
        this.dust.emit(
          this.player.x,
          0,
          this.player.z,
          this.player.heading,
          Math.abs(this.player.speed),
          rate
        );
      }
    }

    this.dust.update(dt);

    for (const ai of this.rivals) {
      if (this.phase !== "racing" || ai.finished) continue;
      ai.curveT = (ai.curveT + dt * 0.014 + ai.config.maxSpeed * 0.00002) % 1;
      const idx = Math.floor(ai.curveT * this.track.samples.length) % this.track.samples.length;
      const target = this.track.samples[idx]!;
      const tan = this.track.tangents[idx]!;
      const tanH = Math.atan2(tan.x, tan.z);
      const near = nearestTrackParam(ai.x, ai.z, this.track.samples);
      ai.offTrack = Math.abs(near.lateral) > this.trackHalf;
      this.updateLap(ai, near.t);
      stepAiVehicle(ai, dt, target.x, target.z, tanH);
    }

    if (this.phase === "racing" && this.player.finished && this.rivals.every((r) => r.finished || r.lap < TOTAL_LAPS)) {
      const stillRacing = this.rivals.some((r) => !r.finished);
      if (!stillRacing) this.phase = "finished";
    }

    this.updateCamera(dt);
    if (this.phase === "racing" || this.phase === "countdown" || this.phase === "finished") {
      this.emitHud();
    }
  }

  private updateLap(v: VehicleBody, t: number) {
    const crossed = v.lastT > 0.82 && t < 0.18 && v.speed > 4;
    if (crossed) {
      if (v === this.player && this.phase === "racing") {
        const now = performance.now();
        const lapMs = now - this.lapStartMs;
        this.lastLapMs = lapMs;
        if (this.bestLapMs === null || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
        this.lapStartMs = now;
      }
      v.lap += 1;
      if (v.lap >= TOTAL_LAPS) {
        v.finished = true;
        v.speed *= 0.4;
        if (v === this.player) this.phase = "finished";
      }
    }
    v.lastT = t;
    v.curveT = t;
  }

  private updateCamera(dt: number) {
    const follow = this.player;
    const dist = 9 + Math.min(4, follow.speed * 0.08);
    const height = 5 + follow.speed * 0.04;
    const behindX = follow.x - Math.sin(follow.heading) * dist;
    const behindZ = follow.z - Math.cos(follow.heading) * dist;
    const tx = behindX;
    const ty = height;
    const tz = behindZ;
    const lerp = 1 - 0.92 ** (dt * 60);
    this.camera.position.x += (tx - this.camera.position.x) * lerp;
    this.camera.position.y += (ty - this.camera.position.y) * lerp;
    this.camera.position.z += (tz - this.camera.position.z) * lerp;
    this.camera.lookAt(follow.x, 1.35, follow.z);
    const targetFov = this.baseFov + Math.min(11, Math.abs(follow.speed) * 0.22);
    this.camera.fov += (targetFov - this.camera.fov) * lerp;
    this.camera.updateProjectionMatrix();
  }

  private onResize(el: HTMLElement) {
    const w = el.clientWidth || 640;
    const h = el.clientHeight || 480;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  private render() {
    this.composer.render();
  }

  private racePosition(): number {
    const all = [this.player, ...this.rivals];
    const score = (v: VehicleBody) => v.lap * 1000 + v.curveT * 100 - (v.finished ? 0 : 0);
    const sorted = [...all].sort((a, b) => score(b) - score(a));
    return sorted.indexOf(this.player) + 1;
  }

  private emitHud() {
    if (!this.hudListener) return;
    const snap: HudSnapshot = {
      phase: this.phase,
      countdown: this.phase === "countdown" ? this.countdownLeft : null,
      lap: Math.min(this.player.lap + 1, TOTAL_LAPS),
      totalLaps: TOTAL_LAPS,
      lapTimeMs: this.lapTimeMs,
      raceTimeMs: this.raceTimeMs,
      lastLapMs: this.lastLapMs,
      bestLapMs: this.bestLapMs,
      position: this.phase === "menu" ? 1 : this.racePosition(),
      racerCount: 1 + this.rivals.length,
      speedKmh: Math.round(Math.abs(this.player.speed) * 6.5),
      minimap:
        this.phase === "menu"
          ? null
          : buildMinimapData(this.minimapOutline, this.player, this.rivals),
    };
    this.hudListener(snap);
  }
}