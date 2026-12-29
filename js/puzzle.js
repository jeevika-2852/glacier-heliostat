/* Glacier Heliostat - Track-Driven Heliostat Puzzle Mechanics (Phase 10) */

(function (global) {
  "use strict";

  // Per-level puzzle configurations driving collector speed, required continuous lock & challenge feel
  const PUZZLE_DEFS = Object.freeze({
    1: Object.freeze({
      name: "Sunbreak Alignment",
      objective: "Hold a continuous beam on moving collector C4",
      requiredIds: Object.freeze(["C4", "C1"]),
      lockSeconds: 2.2,
      graceSeconds: 0.32,
      westSpeed: 0.14,
      eastSpeed: 0.12,
      startHour: 10.5,
      rewardPoints: 300,
    }),
    2: Object.freeze({
      name: "High-Pressure Finale",
      objective: "Lock C4, C5 & C2 while securing 2 energy tokens in fierce gusts",
      requiredIds: Object.freeze(["C4", "C5", "C2"]),
      requiredTokens: 2,
      trackProfile: "finale",
      lockSeconds: 3.2,
      graceSeconds: 0.2,
      westSpeed: 0.26,
      eastSpeed: 0.24,
      startHour: 11.0,
      sunSpeed: 1.5,
      rewardPoints: 900,
    }),
    3: Object.freeze({
      name: "Crevasse Tracking",
      objective: "Track both moving shuttles C4 & C5 across the chasms",
      requiredIds: Object.freeze(["C4", "C5"]),
      lockSeconds: 2.8,
      graceSeconds: 0.26,
      westSpeed: 0.22,
      eastSpeed: 0.19,
      startHour: 11.8,
      rewardPoints: 500,
    }),
    4: Object.freeze({
      name: "Aurora Triangulation",
      objective: "Lock C4, C5, and central receiver C2 continuously",
      requiredIds: Object.freeze(["C4", "C5", "C2"]),
      lockSeconds: 3.0,
      graceSeconds: 0.24,
      westSpeed: 0.24,
      eastSpeed: 0.22,
      startHour: 12.2,
      rewardPoints: 650,
    }),
    5: Object.freeze({
      name: "Whiteout Crossfire",
      objective: "Maintain uninterrupted locks on C1, C4 & C5",
      requiredIds: Object.freeze(["C1", "C4", "C5"]),
      lockSeconds: 3.4,
      graceSeconds: 0.2,
      westSpeed: 0.29,
      eastSpeed: 0.26,
      startHour: 13.0,
      rewardPoints: 800,
    }),
    6: Object.freeze({
      name: "Zenith Grand Array",
      objective: "Lock all four primary receivers including both shuttles",
      requiredIds: Object.freeze(["C1", "C4", "C5", "C3"]),
      lockSeconds: 3.8,
      graceSeconds: 0.18,
      westSpeed: 0.33,
      eastSpeed: 0.3,
      startHour: 13.6,
      rewardPoints: 1000,
    }),
  });

  function angleDiffDeg(a, b) {
    let diff = ((a - b + 540) % 360) - 180;
    return diff;
  }

  function formatDelta(deg) {
    const abs = Math.abs(Math.round(deg));
    return `${abs}°`;
  }

  const PuzzleSystem = {
    currentLevelId: 1,
    definition: PUZZLE_DEFS[1],
    solved: false,
    solvedTime: 0,
    locks: {}, // id -> { progress: 0..1, holdTime, graceTimer, wasLit, locked, brokenFlash }
    feedbackText: "",
    feedbackTone: "info", // "info" | "warn" | "good" | "solved"
    feedbackTimer: 0,
    bestAlignment: null, // alignment telemetry for currently focused/hovered/active mirror
    solvedBannerEl: null,

    init() {
      this.solvedBannerEl = document.getElementById("puzzle-solved-banner");
      this.loadLevel(global.GAME_STATE.level || 1);
      return this;
    },

    getDefinition(levelId) {
      return PUZZLE_DEFS[levelId] || PUZZLE_DEFS[1];
    },

    loadLevel(levelId) {
      const id = PUZZLE_DEFS[levelId] ? levelId : 1;
      this.currentLevelId = id;
      this.definition = PUZZLE_DEFS[id];
      this.solved = false;
      this.solvedTime = 0;
      this.feedbackText = this.definition.objective;
      this.feedbackTone = "info";
      this.feedbackTimer = 4.0;
      this.bestAlignment = null;

      this.locks = {};
      this.definition.requiredIds.forEach((cid) => {
        this.locks[cid] = {
          progress: 0,
          holdTime: 0,
          graceTimer: 0,
          wasLit: false,
          locked: false,
          brokenFlash: 0,
        };
      });

      // Apply puzzle-specific moving collector track speeds & profile
      if (global.OpticsSystem) {
        if (typeof global.OpticsSystem.setTrackSpeeds === "function") {
          global.OpticsSystem.setTrackSpeeds(this.definition.westSpeed, this.definition.eastSpeed);
        }
        if (typeof global.OpticsSystem.setTrackProfile === "function") {
          global.OpticsSystem.setTrackProfile(this.definition.trackProfile || "standard");
        }
        // Mark required targets so continuous lock governs their energized state
        global.OpticsSystem.collectors.forEach((c) => {
          c.isPuzzleTarget = this.definition.requiredIds.includes(c.id);
        });
      }

      // Position sun at a clear, playable starting hour (& speed for High-Pressure Finale)
      if (global.SunSystem) {
        global.SunSystem.hours = this.definition.startHour;
        global.SunSystem.dayEnded = false;
        global.SunSystem.speed =
          typeof this.definition.sunSpeed === "number"
            ? this.definition.sunSpeed
            : global.GAME_CONFIG.sun.defaultSpeed;
        global.SunSystem.recompute();
        global.SunSystem.syncToState();
      }

      this.hideSolvedBanner();
      this.syncToState();
    },

    reset() {
      this.loadLevel(global.GAME_STATE.level || 1);
    },

    setFeedback(text, tone, duration) {
      this.feedbackText = text;
      this.feedbackTone = tone || "info";
      this.feedbackTimer = typeof duration === "number" ? duration : 2.6;
    },

    syncToState() {
      const lockedCount = this.definition.requiredIds.filter(
        (id) => this.locks[id] && this.locks[id].locked
      ).length;

      global.GAME_STATE.puzzle = {
        levelId: this.currentLevelId,
        name: this.definition.name,
        objective: this.definition.objective,
        requiredIds: this.definition.requiredIds,
        lockedCount,
        totalRequired: this.definition.requiredIds.length,
        lockSeconds: this.definition.lockSeconds,
        solved: this.solved,
        locks: this.locks,
      };
    },

    showSolvedBanner() {
      if (!this.solvedBannerEl) {
        return;
      }
      const titleEl = document.getElementById("puzzle-solved-title");
      const metaEl = document.getElementById("puzzle-solved-meta");
      const nextBtn = document.getElementById("puzzle-next-btn");

      if (titleEl) {
        titleEl.textContent = `${this.definition.name} — Solved!`;
      }
      if (metaEl) {
        const tokGoal = this.definition.requiredTokens || 0;
        const tokCopy = tokGoal > 0 ? ` · ${tokGoal} tokens secured` : "";
        metaEl.textContent =
          `Continuous lock achieved on ${this.definition.requiredIds.join(", ")}${tokCopy} ` +
          `(+${this.definition.rewardPoints} pts · ${global.GAME_STATE.runTime.toFixed(1)}s)`;
      }
      if (nextBtn) {
        const hasNext = this.currentLevelId < global.GAME_CONFIG.levels.length;
        nextBtn.textContent = hasNext ? "▶ Next Level" : "★ Play Again";
      }

      this.solvedBannerEl.hidden = false;
    },

    hideSolvedBanner() {
      if (this.solvedBannerEl) {
        this.solvedBannerEl.hidden = true;
      }
    },

    // Compute live angular alignment error between a mirror's reflected ray and nearest target collector
    computeMirrorAlignment(mirror) {
      const sun = global.SunSystem;
      const optics = global.OpticsSystem;
      const heliostats = global.HeliostatSystem;
      if (!sun || !optics || !heliostats || !mirror) {
        return null;
      }

      const inRay = sun.getIncomingRay(mirror.x, mirror.pivotY);
      const normal = heliostats.getMirrorNormal(mirror);
      const refl = global.reflectVector
        ? global.reflectVector(inRay.x, inRay.y, normal.x, normal.y)
        : null;

      if (!refl || refl.dot >= -0.05) {
        return {
          mirrorId: mirror.id,
          targetId: null,
          status: "BACKSIDE",
          errorDeg: 180,
          hint: "Face mirror toward the sun",
          color: "#ff9a9a",
        };
      }

      const reflAngleDeg = (Math.atan2(refl.y, refl.x) * 180) / Math.PI;

      // Prefer uncompleted puzzle targets first, then any collector
      const targets = optics.collectors.filter(
        (c) => this.definition.requiredIds.includes(c.id) && !(this.locks[c.id] && this.locks[c.id].locked)
      );
      const pool = targets.length > 0 ? targets : optics.collectors;

      let best = null;
      let bestAbsErr = Infinity;

      for (let i = 0; i < pool.length; i += 1) {
        const c = pool[i];
        const desiredAngleDeg = (Math.atan2(c.lensY - mirror.pivotY, c.x - mirror.x) * 180) / Math.PI;
        const diff = angleDiffDeg(desiredAngleDeg, reflAngleDeg);
        const absDiff = Math.abs(diff);

        if (absDiff < bestAbsErr) {
          bestAbsErr = absDiff;
          best = {
            mirrorId: mirror.id,
            targetId: c.id,
            targetX: c.x,
            targetY: c.lensY,
            moving: c.moving,
            desiredAngleDeg,
            reflAngleDeg,
            diffDeg: diff,
            errorDeg: absDiff,
            hitDirect: c.hitThisFrame,
          };
        }
      }

      if (!best) {
        return null;
      }

      if (best.errorDeg <= 6 || best.hitDirect) {
        best.status = "ALIGNED";
        best.color = "#6ef2c2";
        best.hint = best.moving ? `Hold beam on moving ${best.targetId}!` : `Locked onto ${best.targetId}`;
      } else if (best.errorDeg <= 18) {
        best.status = "CLOSE";
        best.color = "#ffd274";
        best.hint = best.diffDeg > 0 ? "Tilt slightly lower / clockwise" : "Tilt slightly higher / counter-CW";
      } else {
        best.status = "OFF-TARGET";
        best.color = "#7be2f5";
        best.hint = `Aim toward ${best.targetId} (${formatDelta(best.errorDeg)} off)`;
      }

      return best;
    },

    update(dt) {
      const state = global.GAME_STATE;
      const optics = global.OpticsSystem;
      const heliostats = global.HeliostatSystem;

      if (this.feedbackTimer > 0) {
        this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      }

      if (!optics) {
        return;
      }

      // Compute alignment guidance for whichever mirror the player is currently aiming or hovering
      const focusMirror =
        heliostats &&
        (heliostats.getMirrorById(heliostats.activeMirrorId) ||
          heliostats.getMirrorById(heliostats.draggingMirrorId) ||
          heliostats.getMirrorById(heliostats.hoveredMirrorId) ||
          heliostats.getMirrorById(heliostats.nearestMirrorId));

      this.bestAlignment = focusMirror ? this.computeMirrorAlignment(focusMirror) : null;

      if (state.status !== global.GAME_STATUS.PLAYING) {
        this.syncToState();
        return;
      }

      if (this.solved) {
        this.solvedTime += dt;
        this.syncToState();
        return;
      }

      const def = this.definition;
      let newlyLocked = null;
      let lostLock = null;

      // Update continuous illumination lock streaks for every required puzzle collector
      def.requiredIds.forEach((cid) => {
        const lock = this.locks[cid];
        const collector = optics.collectors.find((c) => c.id === cid);
        if (!lock || !collector) {
          return;
        }

        if (lock.brokenFlash > 0) {
          lock.brokenFlash = Math.max(0, lock.brokenFlash - dt * 1.6);
        }

        if (lock.locked) {
          lock.progress = 1;
          return;
        }

        if (collector.hitThisFrame) {
          lock.holdTime += dt;
          lock.graceTimer = def.graceSeconds;
          lock.wasLit = true;
          lock.progress = Math.min(1, lock.holdTime / def.lockSeconds);

          // Mirror lock ratio onto collector's visual ring for immediate clarity
          collector.charge = Math.max(collector.charge, lock.progress);

          if (lock.holdTime >= def.lockSeconds) {
            lock.locked = true;
            lock.progress = 1;
            collector.energized = true;
            collector.charge = 1;
            newlyLocked = collector;
            state.score += 100;
            if (state.score > state.highScore) {
              state.highScore = state.score;
            }
          }
        } else if (lock.holdTime > 0) {
          if (lock.graceTimer > 0) {
            // Brief grace buffer keeps moving-track streaks fair
            lock.graceTimer = Math.max(0, lock.graceTimer - dt);
          } else {
            // Continuous beam lost! Decay/reset streak with clear warning feedback
            const wasSignificant = lock.holdTime > 0.35;
            lock.holdTime = Math.max(0, lock.holdTime - dt * 1.9);
            lock.progress = lock.holdTime / def.lockSeconds;
            if (lock.wasLit && wasSignificant && lock.holdTime <= 0.01) {
              lock.wasLit = false;
              lock.brokenFlash = 1.0;
              lostLock = collector;
            }
          }
        }
      });

      if (newlyLocked) {
        this.setFeedback(
          `${newlyLocked.id} continuous lock complete! Keep aligning remaining targets.`,
          "good",
          2.8
        );
        if (typeof global.showNotification === "function") {
          global.showNotification(`${newlyLocked.id} LOCK COMPLETE! (+100)`, 2.2);
        }
        if (global.AudioSystem) {
          global.AudioSystem.playCollectorLock();
        }
      } else if (lostLock) {
        this.setFeedback(
          `Continuous beam lost on ${lostLock.id} — track its movement and hold steady!`,
          "warn",
          2.8
        );
      }

      // Check puzzle victory (all required collectors locked AND any required tokens secured)
      const allLocked = def.requiredIds.every((cid) => this.locks[cid] && this.locks[cid].locked);
      const reqTokens = def.requiredTokens || 0;
      const securedTokens = global.TokenSystem ? global.TokenSystem.getSecuredCount() : 0;
      const aliveTokens = global.TokenSystem ? global.TokenSystem.getActiveCount() : 0;
      const tokensDone = securedTokens >= reqTokens;
      const dayEnded = Boolean(global.SunSystem && global.SunSystem.dayEnded);

      if (allLocked && tokensDone) {
        this.solved = true;
        this.solvedTime = 0;
        state.score += def.rewardPoints;
        if (state.score > state.highScore) {
          state.highScore = state.score;
        }
        this.setFeedback(
          `Puzzle solved! +${def.rewardPoints} bonus points awarded.`,
          "solved",
          6.0
        );
        if (typeof global.triggerVictory === "function") {
          global.triggerVictory(
            dayEnded
              ? `Solar day completed at 06:00 PM with all collectors illuminated and tokens safe!`
              : `Continuous locks sustained on ${def.requiredIds.join(", ")}${reqTokens ? ` with ${securedTokens} critical tokens shielded` : ""}! (+${def.rewardPoints})`
          );
        } else {
          if (typeof global.showNotification === "function") {
            global.showNotification(`★ ${def.name} SOLVED! (+${def.rewardPoints})`, 3.6);
          }
          if (global.AudioSystem) {
            global.AudioSystem.playPuzzleSolved();
          }
          this.showSolvedBanner();
        }
      } else if (dayEnded) {
        // 6:00 PM sunset arrived before objectives were fulfilled
        if (typeof global.triggerFailure === "function") {
          const missing = def.requiredIds.filter((cid) => !(this.locks[cid] && this.locks[cid].locked));
          const tokenNote =
            reqTokens > 0 && securedTokens < reqTokens
              ? ` and ${reqTokens - securedTokens} more token(s) needed shielding`
              : "";
          global.triggerFailure(
            `Sunset reached (06:00 PM). Unaligned: ${missing.length ? missing.join(", ") : "none"}${tokenNote}.`,
            "Sunset Reached"
          );
        }
      } else if (reqTokens > 0 && aliveTokens < reqTokens) {
        if (typeof global.triggerFailure === "function") {
          global.triggerFailure(
            `Only ${aliveTokens} energy token(s) remain; ${reqTokens} are required to complete this level.`,
            "Critical Tokens Lost"
          );
        }
      } else if (allLocked && !tokensDone && this.feedbackTone !== "warn") {
        this.setFeedback(
          `All beams locked! Secure ${reqTokens - securedTokens} more token(s) with E.`,
          "good",
          1.4
        );
      }

      this.syncToState();
    },

    // Draw moving-track target chevrons, lead markers & live mirror alignment arcs
    renderWorldIndicators(ctx, state) {
      if (state.status !== global.GAME_STATUS.PLAYING) {
        return;
      }

      const t = state.elapsedTime;
      const optics = global.OpticsSystem;
      if (!optics) {
        return;
      }

      const pulse = Math.sin(t * 4.2) * 0.5 + 0.5;

      // 1. Highlight required puzzle target collectors on their tracks
      this.definition.requiredIds.forEach((cid) => {
        const c = optics.collectors.find((item) => item.id === cid);
        const lock = this.locks[cid];
        if (!c || !lock) {
          return;
        }

        ctx.save();
        if (lock.locked) {
          // Locked checkmark halo above solved target
          ctx.fillStyle = "#6ef2c2";
          ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = "center";
          ctx.fillText("✓ LOCKED", c.x, c.lensY - 38);
        } else {
          // Animated downward target chevron above uncompleted moving/static targets
          const cy = c.lensY - 40 - pulse * 5;
          ctx.strokeStyle =
            lock.brokenFlash > 0.1
              ? `rgba(255, 118, 118, ${0.7 + pulse * 0.3})`
              : c.hitThisFrame
                ? "#ffe48a"
                : "#7be2f5";
          ctx.lineWidth = 2.2;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(c.x - 7, cy - 5);
          ctx.lineTo(c.x, cy + 2);
          ctx.lineTo(c.x + 7, cy - 5);
          ctx.stroke();

          // Continuous hold progress bar perched beneath chevron
          const bw = 42;
          const bh = 4;
          ctx.fillStyle = "rgba(6, 20, 35, 0.78)";
          ctx.fillRect(c.x - bw / 2, cy + 6, bw, bh);
          ctx.fillStyle =
            lock.graceTimer > 0 && !c.hitThisFrame
              ? "#ffad6e"
              : c.hitThisFrame
                ? "#ffe48a"
                : "#67d8f0";
          ctx.fillRect(c.x - bw / 2, cy + 6, bw * lock.progress, bh);
        }

        // Subtle red warning pulse ring when continuous lock breaks
        if (lock.brokenFlash > 0.05) {
          ctx.strokeStyle = `rgba(255, 108, 108, ${lock.brokenFlash * 0.85})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(c.x, c.lensY, 26 + (1 - lock.brokenFlash) * 20, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // 2. Live mirror-to-target alignment sightline arc while player aims or hovers a mirror
      const align = this.bestAlignment;
      if (align && align.targetId && global.HeliostatSystem) {
        const m = global.HeliostatSystem.getMirrorById(align.mirrorId);
        if (m) {
          ctx.save();
          // Faint guide line connecting mirror directly to optimal collector center
          ctx.setLineDash([4, 6]);
          ctx.strokeStyle = `${align.color}66`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(m.x, m.pivotY);
          ctx.lineTo(align.targetX, align.targetY);
          ctx.stroke();

          // Angular arc around mirror showing exact sweep toward target
          if (align.errorDeg > 2) {
            const startRad = (align.reflAngleDeg * Math.PI) / 180;
            const endRad = (align.desiredAngleDeg * Math.PI) / 180;
            const ccw = align.diffDeg < 0;
            ctx.setLineDash([]);
            ctx.strokeStyle = align.color;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(m.x, m.pivotY, 31, startRad, endRad, ccw);
            ctx.stroke();
          }

          // Compact degree badge next to mirror
          const badge = `${align.status} · Δ${formatDelta(align.errorDeg)} → ${align.targetId}`;
          ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          const tw = ctx.measureText(badge).width;
          const bx = Math.min(1260 - tw - 14, Math.max(14, m.x - tw / 2 - 7));
          const by = m.pivotY + 52;
          ctx.fillStyle = "rgba(6, 20, 35, 0.88)";
          ctx.strokeStyle = align.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw + 14, 19, 6);
          ctx.fill();
          ctx.stroke();
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = align.color;
          ctx.fillText(badge, bx + 7, by + 10);

          ctx.restore();
        }
      }
    },

    // Compact top-left Puzzle Tracker HUD card showing required continuous locks
    renderHudPanel(ctx, state) {
      if (state.status !== global.GAME_STATUS.PLAYING) {
        return;
      }

      const x = 18;
      const y = 16;
      const rowH = 19;
      const req = this.definition.requiredIds;
      const reqTokens = this.definition.requiredTokens || 0;
      const extraRows = reqTokens > 0 ? 1 : 0;
      const w = 240;
      const h =
        58 + (req.length + extraRows) * rowH + (this.feedbackText && this.feedbackTimer > 0 ? 18 : 0);

      ctx.save();
      ctx.fillStyle = "rgba(6, 20, 35, 0.78)";
      ctx.strokeStyle = this.solved ? "rgba(110, 242, 194, 0.65)" : "rgba(123, 226, 245, 0.4)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      // Header
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = this.solved ? "#7ff7cb" : "#7be2f5";
      ctx.fillText(this.solved ? "PUZZLE SOLVED" : `PUZZLE · HOLD ${this.definition.lockSeconds.toFixed(1)}s`, x + 12, y + 9);

      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "#effaff";
      ctx.fillText(this.definition.name, x + 12, y + 23);

      // Per-collector continuous lock progress bars
      req.forEach((cid, idx) => {
        const lock = this.locks[cid];
        const ry = y + 46 + idx * rowH;
        const pct = Math.round((lock ? lock.progress : 0) * 100);
        const collector = global.OpticsSystem
          ? global.OpticsSystem.collectors.find((c) => c.id === cid)
          : null;
        const isLit = Boolean(collector && collector.hitThisFrame);

        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = lock && lock.locked ? "#8ef7cc" : isLit ? "#ffe48a" : "#c6e4f2";
        ctx.fillText(
          `${cid}${collector && collector.moving ? "⇄" : " "}`,
          x + 12,
          ry + 1
        );

        const bx = x + 46;
        const bw = 128;
        const bh = 7;
        ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
        ctx.beginPath();
        ctx.roundRect(bx, ry + 3, bw, bh, 4);
        ctx.fill();

        const fillW = bw * (lock ? lock.progress : 0);
        if (fillW > 0) {
          ctx.fillStyle =
            lock && lock.locked
              ? "#6ef2c2"
              : lock && lock.brokenFlash > 0.1
                ? "#ff7a7a"
                : isLit
                  ? "#ffd274"
                  : "#5bc0de";
          ctx.beginPath();
          ctx.roundRect(bx, ry + 3, Math.max(4, fillW), bh, 4);
          ctx.fill();
        }

        ctx.textAlign = "right";
        ctx.fillStyle = lock && lock.locked ? "#8ef7cc" : "#d8eef8";
        ctx.fillText(lock && lock.locked ? "LOCK" : `${pct}%`, x + w - 12, ry + 1);
        ctx.textAlign = "left";
      });

      // Optional token protection goal row (Level 2: High-Pressure Finale)
      if (reqTokens > 0) {
        const secured = global.TokenSystem ? global.TokenSystem.getSecuredCount() : 0;
        const frac = Math.min(1, secured / reqTokens);
        const ry = y + 46 + req.length * rowH;

        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = secured >= reqTokens ? "#8ef7cc" : "#9adcf7";
        ctx.fillText("TOK", x + 12, ry + 1);

        ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
        ctx.beginPath();
        ctx.roundRect(x + 46, ry + 3, 128, 7, 4);
        ctx.fill();
        if (frac > 0) {
          ctx.fillStyle = secured >= reqTokens ? "#6ef2c2" : "#7be2f5";
          ctx.beginPath();
          ctx.roundRect(x + 46, ry + 3, Math.max(4, 128 * frac), 7, 4);
          ctx.fill();
        }
        ctx.textAlign = "right";
        ctx.fillStyle = secured >= reqTokens ? "#8ef7cc" : "#d8eef8";
        ctx.fillText(`${secured}/${reqTokens}`, x + w - 12, ry + 1);
        ctx.textAlign = "left";
      }

      // Live alignment / lock feedback ticker line
      if (this.feedbackText && this.feedbackTimer > 0) {
        const fy = y + 48 + (req.length + extraRows) * rowH;
        const color =
          this.feedbackTone === "solved"
            ? "#8ef7cc"
            : this.feedbackTone === "warn"
              ? "#ffa49e"
              : this.feedbackTone === "good"
                ? "#ffe49a"
                : "#9ed0e6";
        ctx.font = '500 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = color;
        const clipped =
          this.feedbackText.length > 38
            ? `${this.feedbackText.slice(0, 37)}…`
            : this.feedbackText;
        ctx.fillText(clipped, x + 12, fy);
      }

      ctx.restore();
    },
  };

  global.PuzzleSystem = PuzzleSystem;
})(window);
