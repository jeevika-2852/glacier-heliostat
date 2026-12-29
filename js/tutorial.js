/* Glacier Heliostat - Level 1 Guided Tutorial Room (Phase 14) */

(function (global) {
  "use strict";

  const TUTORIAL_STEPS = Object.freeze([
    Object.freeze({
      id: "rotate",
      title: "1. Rotate a Heliostat Mirror",
      instruction: "Click & drag mirror M1 (or walk near it and press E + WASD / Arrows) to adjust its angle.",
      keyHint: "DRAG or E + WASD",
      target: { kind: "mirror", id: "M1" },
    }),
    Object.freeze({
      id: "reflect",
      title: "2. Reflect Sunlight onto C1",
      instruction: "Use the dashed alignment arc to bounce a beam onto receiver C1 and lock it.",
      keyHint: "AIM → C1",
      target: { kind: "collector", id: "C1" },
    }),
    Object.freeze({
      id: "bridge",
      title: "3. Cross the Crevasse Bridge",
      instruction: "Walk or jump right across the arched ice bridge to reach the central island.",
      keyHint: "D / →  &  SPACE",
      target: { kind: "bridge", id: "west-arch-bridge", x: 415, y: 498 },
    }),
    Object.freeze({
      id: "moving",
      title: "4. Track Moving Collector C4",
      instruction: "Adjust a mirror continuously to keep sunlight locked on moving shuttle C4 along its track.",
      keyHint: "HOLD BEAM → C4",
      target: { kind: "collector", id: "C4" },
    }),
    Object.freeze({
      id: "complete",
      title: "Tutorial Complete!",
      instruction: "Wind gusts & shearing snow cornices activate in Level 2+. You're ready for the glacier!",
      keyHint: "NEXT LEVEL READY",
      target: null,
    }),
  ]);

  const TutorialSystem = {
    active: false,
    hidden: false,
    stepIndex: 0,
    completed: false,
    hazardsEnabled: true,
    crossedBridge: false,
    rotatedAnyMirror: false,
    stepBannerTimer: 0,

    init() {
      this.configureForLevel(global.GAME_STATE.level || 1);
      return this;
    },

    configureForLevel(levelId) {
      const isTutorialLevel = levelId === 1;
      this.active = isTutorialLevel;
      this.hidden = false;
      this.stepIndex = 0;
      this.completed = false;
      this.hazardsEnabled = !isTutorialLevel;
      this.crossedBridge = false;
      this.rotatedAnyMirror = false;
      this.stepBannerTimer = isTutorialLevel ? 2.5 : 0;
      this.syncToState();
    },

    reset() {
      this.configureForLevel(global.GAME_STATE.level || 1);
    },

    toggleVisible() {
      if (!this.active) {
        return;
      }
      this.hidden = !this.hidden;
      this.syncToState();
    },

    // Hazards (wind gusts & shearing snow cornices) stay calm in Level 1 until tutorial finishes
    areHazardsActive() {
      if (!this.active) {
        return true;
      }
      return this.hazardsEnabled;
    },

    // Reinforce the west arch bridge in Level 1 so new players learn crossing without sudden collapses
    isBridgeSafe() {
      return this.active && !this.hazardsEnabled;
    },

    getCurrentStep() {
      return TUTORIAL_STEPS[Math.min(this.stepIndex, TUTORIAL_STEPS.length - 1)];
    },

    syncToState() {
      const step = this.getCurrentStep();
      global.GAME_STATE.tutorial = {
        active: this.active,
        hidden: this.hidden,
        stepIndex: this.stepIndex,
        totalSteps: TUTORIAL_STEPS.length - 1,
        stepId: step.id,
        title: step.title,
        completed: this.completed,
        hazardsEnabled: this.hazardsEnabled,
      };
    },

    advanceTo(nextIndex) {
      if (nextIndex <= this.stepIndex) {
        return;
      }
      this.stepIndex = Math.min(nextIndex, TUTORIAL_STEPS.length - 1);
      this.stepBannerTimer = 2.4;

      if (this.stepIndex >= TUTORIAL_STEPS.length - 1) {
        this.completed = true;
        this.hazardsEnabled = true; // Unlock gentle live glacier after completing all lessons
        if (typeof global.showNotification === "function") {
          global.showNotification("Tutorial complete! Wind & cornices now active for practice.", 3.2);
        }
      } else if (typeof global.showNotification === "function") {
        global.showNotification(`Step complete → ${this.getCurrentStep().title}`, 2.0);
      }

      this.syncToState();
    },

    update(dt) {
      const state = global.GAME_STATE;
      if (!this.active || state.status !== global.GAME_STATUS.PLAYING) {
        return;
      }

      if (this.stepBannerTimer > 0) {
        this.stepBannerTimer = Math.max(0, this.stepBannerTimer - dt);
      }

      if (this.completed) {
        return;
      }

      const heliostats = global.HeliostatSystem;
      const optics = global.OpticsSystem;
      const puzzle = global.PuzzleSystem;
      const player = global.Player;

      // Track milestone flags dynamically so players never get stuck even if they act out of order
      if (heliostats && heliostats.mirrors.some((m) => m.adjusted)) {
        this.rotatedAnyMirror = true;
      }
      if (player && (player.x >= 490 || player.groundType === "central-island" || player.groundType === "east-ridge")) {
        this.crossedBridge = true;
      }

      const c1 = optics ? optics.collectors.find((c) => c.id === "C1") : null;
      const c1Locked = Boolean(
        (puzzle && puzzle.locks.C1 && puzzle.locks.C1.locked) || (c1 && c1.energized)
      );
      const c1LitOrLocked = Boolean(c1Locked || (c1 && c1.hitThisFrame));

      const c4 = optics ? optics.collectors.find((c) => c.id === "C4") : null;
      const c4Locked = Boolean(
        (puzzle && puzzle.locks.C4 && puzzle.locks.C4.locked) || (c4 && c4.energized)
      );

      // Step progression checks
      if (this.stepIndex === 0 && this.rotatedAnyMirror) {
        this.advanceTo(1);
      } else if (this.stepIndex === 1 && c1LitOrLocked) {
        this.advanceTo(2);
      } else if (this.stepIndex === 2 && this.crossedBridge) {
        this.advanceTo(3);
      } else if (this.stepIndex === 3 && (c4Locked || (puzzle && puzzle.solved))) {
        this.advanceTo(4);
      }

      // Allow instant finish if player already solved the Level 1 puzzle
      if (puzzle && puzzle.solved && !this.completed) {
        this.advanceTo(4);
      }
    },

    // Draw subtle pulsing world callout ring on the current tutorial focus target
    renderWorldHighlight(ctx, state) {
      if (!this.active || this.hidden || this.completed || state.status !== global.GAME_STATUS.PLAYING) {
        return;
      }

      const step = this.getCurrentStep();
      if (!step.target) {
        return;
      }

      let tx = null;
      let ty = null;

      if (step.target.kind === "mirror" && global.HeliostatSystem) {
        const m = global.HeliostatSystem.getMirrorById(step.target.id);
        if (m) {
          tx = m.x;
          ty = m.pivotY;
        }
      } else if (step.target.kind === "collector" && global.OpticsSystem) {
        const c = global.OpticsSystem.collectors.find((item) => item.id === step.target.id);
        if (c) {
          tx = c.x;
          ty = c.lensY;
        }
      } else if (step.target.kind === "bridge") {
        tx = step.target.x;
        ty = step.target.y;
      }

      if (tx === null || ty === null) {
        return;
      }

      const t = state.elapsedTime;
      const pulse = Math.sin(t * 4.0) * 0.5 + 0.5;
      const r = 34 + pulse * 10;

      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = `rgba(123, 226, 245, ${0.55 + pulse * 0.35})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tx, ty, r, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle floating step tag arrow above focus target
      const ay = ty - r - 10 - pulse * 4;
      ctx.setLineDash([]);
      ctx.fillStyle = "#7be2f5";
      ctx.beginPath();
      ctx.moveTo(tx - 6, ay - 7);
      ctx.lineTo(tx + 6, ay - 7);
      ctx.lineTo(tx, ay);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    // Compact bottom-center frosted tutorial card
    renderHud(ctx, screenWidth, screenHeight, state) {
      if (!this.active || this.hidden || state.status !== global.GAME_STATUS.PLAYING) {
        return;
      }

      const step = this.getCurrentStep();
      const totalLessons = TUTORIAL_STEPS.length - 1;
      const w = 528;
      const h = 68;
      const x = (screenWidth - w) / 2;
      const y = screenHeight - h - 18;

      ctx.save();
      ctx.fillStyle = "rgba(6, 20, 35, 0.86)";
      ctx.strokeStyle = this.completed
        ? "rgba(110, 242, 194, 0.65)"
        : "rgba(123, 226, 245, 0.48)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 12);
      ctx.fill();
      ctx.stroke();

      // Step progress pips in top-left
      const pipStartX = x + 16;
      const pipY = y + 16;
      for (let i = 0; i < totalLessons; i += 1) {
        const done = this.completed || i < this.stepIndex;
        const curr = !this.completed && i === this.stepIndex;
        ctx.fillStyle = done
          ? "#6ef2c2"
          : curr
            ? "#ffd274"
            : "rgba(255, 255, 255, 0.2)";
        ctx.beginPath();
        ctx.arc(pipStartX + i * 14, pipY, curr ? 4.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Safe-mode badge
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = this.hazardsEnabled ? "#ffd274" : "#8ef7cc";
      ctx.fillText(
        this.hazardsEnabled ? "HAZARDS ACTIVE" : "TUTORIAL · HAZARDS OFF",
        x + w - 16,
        pipY
      );

      // Key chip pill beside title
      ctx.textAlign = "left";
      ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = this.completed ? "#8ef7cc" : "#effaff";
      ctx.fillText(step.title, pipStartX + totalLessons * 14 + 8, pipY);

      // Clear concise instruction line
      ctx.font = '500 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "#b9dff0";
      ctx.fillText(step.instruction, x + 16, y + 40);

      // Bottom key hint line
      ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "#ffd274";
      ctx.fillText(step.keyHint, x + 16, y + 57);

      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(182, 224, 245, 0.72)";
      ctx.fillText("H: Toggle Tips", x + w - 16, y + 57);

      ctx.restore();
    },
  };

  global.TutorialSystem = TutorialSystem;
})(window);
