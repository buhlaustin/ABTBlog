import * as THREE from "three";
import { WEB_BUDGET } from "@/lib/webBudget";
import { buildMinimapData, subsampleOutline, type MinimapPoint } from "./minimap";
import { RacePhysics } from "./physics";
import { stepAiOnTrack } from "./ai";
import type { AiDebugInfo } from "./aiSplineDriver";
import {
  buildCheckpoints,
  resetRaceProgress,
  updateRaceProgress,
  updateRaceProgressArcLength,
} from "./checkpoints";
import { resolveCarContactsWithAiLanes } from "./carContact";
import { resolveTrackBarrier } from "./barrierResolve";
import { GRID_SLOTS, placeOnGrid } from "./gridLayout";
import { RaceDebugOverlay } from "./raceDebug";
import { projectOnSpline } from "./raceSpline";
import { EngineAudio } from "./audio";
import { createTrack, groundHeightAt, nearestTrackParam, type TrackData } from "./track";
import { StartLightGantry } from "./startLights";
import { TireSmoke } from "./smoke";
import { DustParticles } from "./dust";
import {
  buildNeonCity,
  addNightSky,
  configureNightFog,
  scatterPalms,
  setupNightLighting,
} from "./nightCity";
import { configureRenderer, setupImageBasedLighting } from "./visuals";
import { spawnVehicle, stepArcadeVehicle, syncMesh, type VehicleBody } from "./vehicle";
import { SPEED_UNIT_TO_MPH } from "@/lib/arcadeDash";
import { AI_RIVALS, vehicleConfigFromAiSpec } from "./aiProfiles";
import { standingScore } from "./standings";
import { formatQaTelemetry } from "./qaTelemetry";
import { parseQaMode, type QaMode } from "@/lib/qaMode";
import { TOTAL_LAPS, TRACK_WIDTH, type HudSnapshot, type InputState, type RacePhase } from "./types";

export type HudListener = (snap: HudSnapshot) => void;

const COUNTDOWN_SEC = 3;
const MIN_LAP_MS = 3500;

function setCastShadow(root: THREE.Object3D, on: boolean): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) obj.castShadow = on;
  });
}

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
  private disposed = false;
  private sceneryScheduled = false;
  private dust: DustParticles;
  private tireSmoke: TireSmoke;
  private startLights: StartLightGantry;
  private engine = new EngineAudio();
  private baseFov = 52;
  private checkpoints: ReturnType<typeof buildCheckpoints> = [];
  private raceDebug = new RaceDebugOverlay();
  private aiDebug: AiDebugInfo[] = [];
  private qa: QaMode = parseQaMode();
  private qaOverlay: HTMLDivElement | null = null;
  private qaPrevS = new Map<VehicleBody, number>();
  private finishOrderCounter = 0;

  static async create(el: HTMLElement): Promise<RaceRuntime> {
    const rt = new RaceRuntime(el);
    await rt.initPhysics();
    rt.startRenderLoop();
    return rt;
  }

  private startRenderLoop(): void {
    const frameMs = 1000 / WEB_BUDGET.targetFps;
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const elapsed = now - this.lastFrame;
      if (elapsed < frameMs) return;
      const dt = Math.min(0.05, elapsed / 1000);
      this.lastFrame = now - (elapsed % frameMs);
      this.tick(dt * this.qa.timeScale);
      this.render();
    };
    this.raf = requestAnimationFrame(loop);
  }

  getQaMode(): QaMode {
    return this.qa;
  }

  constructor(el: HTMLElement) {
    this.qa = parseQaMode();
    const w = el.clientWidth || 640;
    const h = el.clientHeight || 480;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
      depth: true,
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, WEB_BUDGET.pixelRatioCap));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    configureRenderer(this.renderer);
    el.appendChild(this.renderer.domElement);
    if (this.qa.enabled) {
      this.qaOverlay = document.createElement("div");
      this.qaOverlay.className = "cl-qa-overlay";
      el.appendChild(this.qaOverlay);
    }

    this.scene = new THREE.Scene();
    configureNightFog(this.scene);
    addNightSky(this.scene);
    setupNightLighting(this.scene);

    this.camera = new THREE.PerspectiveCamera(this.baseFov, w / h, 0.5, 400);
    this.camera.position.set(0, 7, 13);

    const moon = new THREE.DirectionalLight(0xaabbdd, 0.32);
    moon.position.set(55, 95, 40);
    moon.castShadow = true;
    moon.shadow.mapSize.set(WEB_BUDGET.shadowMapSize, WEB_BUDGET.shadowMapSize);
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.02;
    moon.shadow.camera.left = -70;
    moon.shadow.camera.right = 70;
    moon.shadow.camera.top = 70;
    moon.shadow.camera.bottom = -70;
    moon.shadow.camera.near = 12;
    moon.shadow.camera.far = 180;
    this.scene.add(moon);

    this.track = createTrack(this.scene, this.renderer);
    this.checkpoints = buildCheckpoints(this.track);
    this.raceDebug.buildStatic(this.track, this.checkpoints);
    this.scene.add(this.raceDebug.group);

    const ibl = setupImageBasedLighting(this.renderer, this.scene);
    ibl.pmrem.dispose();

    const startPos = this.track.curve.getPointAt(0);
    const startTan = this.track.curve.getTangentAt(0).normalize();
    const playerGrid = placeOnGrid(this.track, GRID_SLOTS[0]!);
    this.startLights = new StartLightGantry(startPos, startTan, TRACK_WIDTH);
    this.track.group.add(this.startLights.group);

    this.dust = new DustParticles();
    this.scene.add(this.dust.object);
    this.tireSmoke = new TireSmoke();
    this.scene.add(this.tireSmoke.object);

    const gy0 = startPos.y;
    this.player = spawnVehicle(
      {
        color: 0xd8dde6,
        emissive: 0x334455,
        maxSpeed: 42,
        accel: 28,
        blueprint: "gt_coupe",
        useHeroGlb: false,
      },
      playerGrid.x,
      playerGrid.z,
      playerGrid.heading,
      playerGrid.lateral
    );
    this.player.gridSlotIndex = 0;
    this.scene.add(this.player.group);
    syncMesh(this.player, gy0);
    setCastShadow(this.player.group, true);
    if (this.qa.aiOnly) this.player.group.visible = false;

    this.rivals = AI_RIVALS.map((spec, i) => {
      const slot = GRID_SLOTS[i + 1] ?? GRID_SLOTS[1]!;
      const g = placeOnGrid(this.track, slot);
      const v = spawnVehicle(
        vehicleConfigFromAiSpec(spec),
        g.x,
        g.z,
        g.heading,
        spec.laneOffset
      );
      v.gridSlotIndex = i + 1;
      return v;
    });
    for (const r of this.rivals) {
      this.scene.add(r.group);
      syncMesh(r, gy0);
      setCastShadow(r.group, true);
    }

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);

    this.resizeObs = new ResizeObserver(() => this.onResize(el));
    this.resizeObs.observe(el);

    this.lastFrame = performance.now();

    this.minimapOutline = subsampleOutline(
      this.track.samples.map((p) => ({ x: p.x, z: p.z })),
      6
    );
    this.emitHud();
    this.deferSceneryAndIbl();
  }

  /** After the first paint, add city + IBL so the menu stays responsive. */
  private deferSceneryAndIbl(): void {
    if (this.sceneryScheduled) return;
    this.sceneryScheduled = true;
    const load = () => {
      if (this.disposed) return;
      buildNeonCity(this.scene, this.track.samples, this.track.tangents);
      scatterPalms(this.scene, this.track.samples, WEB_BUDGET.palmCount);
    };
    const ric = (globalThis as { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    if (ric) {
      ric(load, { timeout: 1500 });
    } else {
      requestAnimationFrame(() => requestAnimationFrame(load));
    }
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
    this.engine.resume();
    this.finishOrderCounter = 0;
    this.resetPositions();
    this.phase = "countdown";
    this.countdownLeft = COUNTDOWN_SEC;
    this.resetAllRaceState();
    this.raceStartMs = performance.now();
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
        this.lapStartMs = 0;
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
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.resizeObs.disconnect();
    this.physics.dispose();
    this.scene.environment?.dispose();
    this.engine.dispose();
    this.raceDebug.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private resetAllRaceState() {
    for (const v of [this.player, ...this.rivals]) {
      const proj = projectOnSpline(this.track, v.x, v.z);
      v.raceProgress = resetRaceProgress(proj.s);
      v.lap = 0;
      v.finished = false;
      v.finishOrder = undefined;
      v.aiCoastTimer = undefined;
      v.aiStrandedSec = 0;
      v.aiProgressStall = 0;
      v.aiDriveS = proj.s;
      v.aiLateral = v.laneOffset ?? 0;
      v.aiLastS = proj.s;
      v.aiStuckSec = 0;
      v.curveT = proj.s / this.track.totalLength;
    }
    this.qaPrevS.clear();
  }

  private applyProgressUpdate(
    v: VehicleBody,
    lapCompleted: boolean,
    isPlayer: boolean
  ) {
    v.lap = v.raceProgress.completedLaps;
    v.finished = v.raceProgress.finished;
    if (v.raceProgress.finished && v.finishOrder === undefined) {
      v.finishOrder = this.finishOrderCounter++;
      v.aiCoastTimer = 0;
    }
    v.curveT = v.raceProgress.splineS / this.track.totalLength;
    v.trackProgress = v.curveT;
    if (!lapCompleted || !isPlayer) return;
    const now = performance.now();
    const lapMs = now - this.lapStartMs;
    if (lapMs < MIN_LAP_MS) return;
    this.lastLapMs = lapMs;
    if (this.bestLapMs === null || lapMs < this.bestLapMs) this.bestLapMs = lapMs;
    this.lapStartMs = now;
    if (v.raceProgress.finished) this.phase = "finished";
  }

  private resetPositions() {
    const gy = this.track.curve.getPointAt(0).y;
    const all = [this.player, ...this.rivals];
    all.forEach((v, i) => {
      const slot = GRID_SLOTS[i] ?? GRID_SLOTS[0]!;
      const g = placeOnGrid(this.track, slot);
      v.x = g.x;
      v.z = g.z;
      v.heading = g.heading;
      v.speed = 0;
      v.steer = 0;
      v.trackProgress = 0;
      v.aiStrandedSec = 0;
      v.aiLaunchTimer = 0;
      syncMesh(v, gy);
      v.raceProgress = resetRaceProgress(g.splineS);
      v.raceProgress.lastSplineS = g.splineS;
      v.lap = 0;
      v.finished = false;
      v.finishOrder = undefined;
      v.aiCoastTimer = undefined;
      v.aiBlockedSec = 0;
      v.aiStrandedSec = 0;
      v.aiProgressStall = 0;
      v.aiBehavior = "racing";
      v.aiDriveS = g.splineS;
      v.aiLateral = slot.lateral;
      v.aiLastS = g.splineS;
      v.aiStuckSec = 0;
      v.trackProgress = g.splineS / this.track.totalLength;
      v.curveT = v.trackProgress;
    });
    if (this.physics.isReady()) {
      this.physics.createPlayerBody(this.player.x, this.player.z, this.player.heading);
    }
    const freezePlayer = this.qa.freezePlayer;
    resolveCarContactsWithAiLanes(this.rivals, this.track, freezePlayer ? null : this.player);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Backquote") {
      this.raceDebug.toggle();
      return;
    }
    if (e.code === "KeyR" && (this.phase === "racing" || this.phase === "countdown")) {
      this.startRace();
      return;
    }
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
      this.lapTimeMs = this.lapStartMs > 0 ? performance.now() - this.lapStartMs : 0;
    } else if (this.phase === "countdown") {
      this.raceTimeMs = 0;
      this.lapTimeMs = 0;
    }

    const inp = this.phase === "racing" ? this.readKeyboard() : { throttle: 0, brake: 0, steer: 0 };

    const playerNear = nearestTrackParam(
      this.player.x,
      this.player.z,
      this.track.samples,
      this.track.tangents
    );
    const offPlayer = Math.abs(playerNear.lateral) > this.trackHalf || playerNear.dist > this.trackHalf + 2;

    const freezePlayer = this.qa.freezePlayer && this.phase === "racing";

    if (this.phase === "racing" && !this.player.finished && !freezePlayer) {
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
        this.alignVehicle(this.player, dt);
      } else {
        this.alignVehicle(this.player, dt);
      }
      const drift = Math.abs(inp.steer) > 0.35 && Math.abs(this.player.speed) > 8;
      const py = groundHeightAt(this.player.x, this.player.z, this.track.samples);
      if (offPlayer || drift) {
        const rate = offPlayer ? 3 : 1;
        this.dust.emit(
          this.player.x,
          py,
          this.player.z,
          this.player.heading,
          Math.abs(this.player.speed),
          rate
        );
      }
      if (drift) {
        this.tireSmoke.emitDrift(this.player.x, py, this.player.z, this.player.heading, inp.steer, Math.abs(this.player.speed));
      }

      resolveTrackBarrier(this.player, this.track);

      const prog = updateRaceProgress(
        this.player.raceProgress,
        this.track,
        this.checkpoints,
        this.player.x,
        this.player.z,
        this.player.heading,
        this.player.speed,
        dt
      );
      if (this.player.raceProgress.lapTimingArmed && this.lapStartMs <= 0) {
        this.lapStartMs = performance.now();
      }
      this.applyProgressUpdate(this.player, prog.lapCompleted, true);
    }

    this.dust.update(dt);
    this.tireSmoke.update(dt);

    this.aiDebug.length = 0;
    const allRivals = this.rivals;

    const simAi = this.phase === "racing" || this.phase === "finished";

    for (let i = 0; i < allRivals.length; i++) {
      const ai = allRivals[i]!;
      if (!simAi) continue;
      if (this.phase === "finished" && !ai.raceProgress.finished) continue;
      const dbg: AiDebugInfo = {
        behavior: "racing",
        targetS: 0,
        targetX: ai.x,
        targetZ: ai.z,
        targetSpeed: 0,
      };
      stepAiOnTrack(ai, this.track, dt, true, allRivals, freezePlayer ? null : this.player, dbg);
      this.aiDebug.push(dbg);
      this.alignVehicle(ai, dt);
      const near = nearestTrackParam(ai.x, ai.z, this.track.samples, this.track.tangents);
      if (this.phase === "racing" && !ai.raceProgress.finished) {
        const aiProg = updateRaceProgressArcLength(
          ai.raceProgress,
          this.track,
          this.checkpoints,
          ai.aiDriveS,
          ai.speed,
          dt
        );
        this.applyProgressUpdate(ai, aiProg.lapCompleted, false);
        if (aiProg.lapCompleted && this.qa.logFinishes) {
          console.log(`[circuit-lap qa] AI ${i} finished lap ${ai.raceProgress.completedLaps}`);
        }
      }

      const prev = this.qaPrevS.get(ai) ?? ai.aiLastS;
      const ds = ai.aiDriveS - prev;
      if (!ai.raceProgress.finished) {
        if (ds < 0.25 * dt) ai.aiStuckSec += dt;
        else ai.aiStuckSec = Math.max(0, ai.aiStuckSec - dt * 2);
      } else {
        ai.aiStuckSec = 0;
      }
      this.qaPrevS.set(ai, ai.aiDriveS);
      if (this.qa.enabled && ai.aiStuckSec > 3) {
        console.warn(`[circuit-lap qa] ${i} stuck ${ai.aiStuckSec.toFixed(1)}s at s=${ai.aiDriveS.toFixed(0)}`);
      }
      if (ai.speed < -0.1 && this.qa.logFinishes) {
        console.warn(`[circuit-lap qa] AI ${i} backward speed ${ai.speed.toFixed(2)}`);
      }
      if (Math.abs(ai.speed) > 12) {
        const ay = groundHeightAt(ai.x, ai.z, this.track.samples);
        this.tireSmoke.emitDrift(ai.x, ay, ai.z, ai.heading, near.lateral * 0.08, Math.abs(ai.speed));
      }
    }

    const playerForContact =
      this.phase === "countdown" || this.phase === "racing" || this.phase === "finished"
        ? freezePlayer
          ? null
          : this.player
        : null;
    if (this.phase === "countdown" || simAi) {
      resolveCarContactsWithAiLanes(allRivals, this.track, playerForContact);
    }

    if (this.raceDebug.isEnabled()) {
      this.raceDebug.updateDynamics(
        allRivals,
        this.aiDebug.map((d) => ({ x: d.targetX, z: d.targetZ }))
      );
    }

    if (this.phase === "racing") {
      if (this.qa.aiOnly && this.rivals.every((r) => r.finished)) {
        this.phase = "finished";
      } else if (
        this.player.finished &&
        this.rivals.every((r) => r.finished || r.lap < TOTAL_LAPS)
      ) {
        const stillRacing = this.rivals.some((r) => !r.finished);
        if (!stillRacing) this.phase = "finished";
      }
    }

    this.updateCamera(dt);
    const throttle = this.phase === "racing" ? this.readKeyboard().throttle : 0;
    this.engine.setRacing(this.phase === "racing" || this.phase === "countdown", this.player.speed, throttle);
    this.startLights.setCountdown(
      this.phase === "countdown" ? this.countdownLeft : null,
      this.phase
    );
    if (this.phase === "countdown") {
      for (const v of [this.player, ...this.rivals]) {
        const proj = projectOnSpline(this.track, v.x, v.z);
        v.raceProgress.lastSplineS = proj.s;
        v.raceProgress.splineS = proj.s;
        v.curveT = proj.s / this.track.totalLength;
      }
    }

    if (this.phase === "racing" || this.phase === "countdown" || this.phase === "finished") {
      this.emitHud();
    }
  }

  private carBetweenCameraAndTarget(
    camX: number,
    camZ: number,
    targetX: number,
    targetZ: number,
    carX: number,
    carZ: number,
    radius: number
  ): boolean {
    const pdx = targetX - camX;
    const pdz = targetZ - camZ;
    const lenSq = pdx * pdx + pdz * pdz;
    if (lenSq < 0.01) return false;
    const t = ((carX - camX) * pdx + (carZ - camZ) * pdz) / lenSq;
    if (t < 0.08 || t > 0.95) return false;
    const lx = camX + pdx * t;
    const lz = camZ + pdz * t;
  return Math.hypot(carX - lx, carZ - lz) < radius;
  }

  private alignVehicle(v: VehicleBody, dt: number) {
    const y = groundHeightAt(v.x, v.z, this.track.samples);
    syncMesh(v, y, dt);
  }

  private updateCamera(dt: number) {
    const follow = this.player;
    let dist = 8.5 + Math.min(4.5, follow.speed * 0.085);
    const height = 4.2 + follow.speed * 0.038;
    for (const r of this.rivals) r.group.visible = true;

    let behindX = follow.x - Math.sin(follow.heading) * dist;
    let behindZ = follow.z - Math.cos(follow.heading) * dist;
    for (let pass = 0; pass < 2; pass++) {
      for (const r of this.rivals) {
        if (this.carBetweenCameraAndTarget(behindX, behindZ, follow.x, follow.z, r.x, r.z, 2.85)) {
          dist = Math.max(5.25, dist * 0.68);
          r.group.visible = false;
          behindX = follow.x - Math.sin(follow.heading) * dist;
          behindZ = follow.z - Math.cos(follow.heading) * dist;
        }
      }
    }
    const tx = behindX;
    const ty = height;
    const tz = behindZ;
    const lerp = 1 - 0.92 ** (dt * 60);
    this.camera.position.x += (tx - this.camera.position.x) * lerp;
    this.camera.position.y += (ty - this.camera.position.y) * lerp;
    this.camera.position.z += (tz - this.camera.position.z) * lerp;
    const camY = groundHeightAt(follow.x, follow.z, this.track.samples);
    this.camera.lookAt(follow.x, camY + 1.35, follow.z);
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
  }

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  private racePosition(): number {
    const all = [this.player, ...this.rivals];
    const score = (v: VehicleBody) => standingScore(v, this.track, this.checkpoints);
    const sorted = [...all].sort((a, b) => score(b) - score(a));
    return sorted.indexOf(this.player) + 1;
  }

  private emitHud() {
    if (!this.hudListener) return;
    const snap: HudSnapshot = {
      phase: this.phase,
      countdown: this.phase === "countdown" ? this.countdownLeft : null,
      lap: Math.min(Math.max(1, this.player.raceProgress.completedLaps + 1), TOTAL_LAPS),
      totalLaps: TOTAL_LAPS,
      lapTimeMs: this.lapTimeMs,
      raceTimeMs: this.raceTimeMs,
      lastLapMs: this.lastLapMs,
      bestLapMs: this.bestLapMs,
      position: this.phase === "menu" ? 1 : this.racePosition(),
      racerCount: 1 + this.rivals.length,
      speedMph: Math.round(Math.abs(this.player.speed) * SPEED_UNIT_TO_MPH),
      throttle: this.phase === "racing" ? this.input.throttle : 0,
      braking: this.phase === "racing" && this.input.brake > 0.1,
      minimap:
        this.phase === "menu"
          ? null
          : buildMinimapData(this.minimapOutline, this.player, this.rivals),
    };
    this.hudListener(snap);
    if (this.qaOverlay) {
      const cars = this.qa.aiOnly
        ? this.rivals.map((r, i) => ({ id: `AI${i + 1}`, v: r }))
        : [
            { id: "P", v: this.player },
            ...this.rivals.map((r, i) => ({ id: `AI${i + 1}`, v: r })),
          ];
      this.qaOverlay.textContent = formatQaTelemetry(cars, this.qa.timeScale, this.phase).join("\n");
    }
  }
}