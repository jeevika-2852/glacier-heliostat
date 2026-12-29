/* Glacier Heliostat - Shearing Snow Cornice Hazards (Phase 13) */

(function (global) {
  "use strict";

  // 4 phase-staggered cornices overhanging both dangerous crevasse rims
  const CORNICE_DEFS = Object.freeze([
    Object.freeze({
      id: "CN-WL",
      anchorX: 344,
      y: 500,
      dir: 1, // extends rightward over west-crevasse
      maxExtend: 62,
      phaseOffset: 0.0,
    }),
    Object.freeze({
      id: "CN-WR",
      anchorX: 486,
      y: 486,
      dir: -1, // extends leftward over west-crevasse
      maxExtend: 62,
      phaseOffset: 2.6,
    }),
    Object.freeze({
      id: "CN-EL",
      anchorX: 794,
      y: 486,
      dir: 1, // extends rightward over east-crevasse
      maxExtend: 64,
      phaseOffset: 1.3,
    }),
    Object.freeze({
      id: "CN-ER",
      anchorX: 938,
      y: 500,
      dir: -1, // extends leftward over east-crevasse
      maxExtend: 64,
      phaseOffset: 3.9,
    }),
  ]);

  const LEVEL_PACE = Object.freeze({
    1: 0.85,
    2: 1.18, // Level 2: High-Pressure Finale
    3: 1.0,
    4: 1.12,
    5: 1.24,
    6: 1.36,
  });

  const CorniceSystem = {
    cornices: [],
    snowChunks: [],
    hitCooldown: 0,
    screenShake: 0,

    init() {
      this.reset();
      return this;
    },

    reset() {
      this.cornices = CORNICE_DEFS.map((def) => ({
        ...def,
        state: "retracted", // "retracted" | "warning" | "extending" | "extended" | "retracting"
        timer: def.phaseOffset,
        extension: 0, // 0..1 normalized
        width: 14,
        tremor: 0,
        chunkTimer: 0,
      }));
      this.snowChunks = [];
      this.hitCooldown = 0;
      this.screenShake = 0;
      this.syncToState();
    },

    getPace() {
      return LEVEL_PACE[global.GAME_STATE.level] || 1.0;
    },

    getHitbox(c) {
      const h = global.GAME_CONFIG.cornices.height;
      const w = 14 + c.extension * c.maxExtend;
      const x = c.dir > 0 ? c.anchorX - 4 : c.anchorX - w + 4;
      return { x, y: c.y, w, h };
    },

    getActiveCount() {
      return this.cornices.filter((c) => c.state === "extending" || c.state === "extended").length;
    },

    syncToState() {
      global.GAME_STATE.entities.cornices = this.cornices.map((c) => {
        const box = this.getHitbox(c);
        return {
          id: c.id,
          state: c.state,
          extension: Math.round(c.extension * 100) / 100,
          x: Math.round(box.x),
          y: Math.round(box.y),
          w: Math.round(box.w),
          h: box.h,
        };
      });
    },

    spawnChunks(x, y, dir, count, speedScale) {
      const mult = speedScale || 1;
      for (let i = 0; i < count; i += 1) {
        this.snowChunks.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + Math.random() * 16,
          vx: (dir * (30 + Math.random() * 75) + (Math.random() - 0.5) * 40) * mult,
          vy: (-35 - Math.random() * 70) * mult,
          size: 3 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 8,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.45,
        });
      }
    },

    update(dt, elapsedTime) {
      const cfg = global.GAME_CONFIG.cornices;
      const state = global.GAME_STATE;
      const pace = this.getPace();
      const collision = global.CollisionSystem;
      const player = global.Player;

      if (this.hitCooldown > 0) {
        this.hitCooldown = Math.max(0, this.hitCooldown - dt);
      }
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 3.2);
      }

      // Update each cornice's periodic shearing state machine
      for (let i = 0; i < this.cornices.length; i += 1) {
        const c = this.cornices[i];
        c.timer += dt * pace;

        const hazardsOn = !global.TutorialSystem || global.TutorialSystem.areHazardsActive();
        if (state.status !== global.GAME_STATUS.PLAYING || !hazardsOn) {
          c.extension = 0.04 + Math.sin(elapsedTime * 1.4 + c.phaseOffset) * 0.03;
          c.state = "retracted";
          c.timer = 0;
          c.tremor = 0;
          continue;
        }

        if (c.state === "retracted") {
          c.extension = 0;
          c.tremor = 0;
          if (c.timer >= cfg.retractedDuration) {
            c.state = "warning";
            c.timer = 0;
            if (global.AudioSystem) {
              global.AudioSystem.playIceCrack(0.8);
            }
          }
        } else if (c.state === "warning") {
          const u = Math.min(1, c.timer / cfg.warningDuration);
          c.extension = u * 0.14;
          c.tremor = 1.2 + u * 2.5;
          c.chunkTimer += dt;
          if (c.chunkTimer >= 0.18) {
            c.chunkTimer = 0;
            this.spawnChunks(c.anchorX + c.dir * 12, c.y + cfg.height, c.dir, 2, 0.5);
          }
          if (c.timer >= cfg.warningDuration) {
            c.state = "extending";
            c.timer = 0;
            this.spawnChunks(c.anchorX + c.dir * 18, c.y + cfg.height * 0.5, c.dir, 7, 1.1);
          }
        } else if (c.state === "extending") {
          const u = Math.min(1, c.timer / cfg.extendDuration);
          // Crisp snapping ease-out extension
          c.extension = 0.14 + (1 - Math.pow(1 - u, 3)) * 0.86;
          c.tremor = 2.0;
          if (c.timer >= cfg.extendDuration) {
            c.state = "extended";
            c.extension = 1;
            c.timer = 0;
            this.screenShake = Math.max(this.screenShake, 0.35);
            this.spawnChunks(c.anchorX + c.dir * c.maxExtend, c.y + cfg.height, c.dir, 6, 0.9);
            if (global.AudioSystem) {
              global.AudioSystem.playIceShatter();
            }
          }
        } else if (c.state === "extended") {
          c.extension = 1;
          c.tremor = 0.8;
          if (c.timer >= cfg.extendedDuration) {
            c.state = "retracting";
            c.timer = 0;
            this.spawnChunks(c.anchorX + c.dir * (c.maxExtend * 0.7), c.y + cfg.height, -c.dir, 5, 0.75);
          }
        } else if (c.state === "retracting") {
          const u = Math.min(1, c.timer / cfg.retractDuration);
          c.extension = Math.max(0, 1 - u * u);
          c.tremor = 0.6;
          if (c.timer >= cfg.retractDuration) {
            c.state = "retracted";
            c.extension = 0;
            c.timer = 0;
          }
        }

        // Collision checks only while cornice blade is actively sheared out over the crevasse
        const isHazardous = c.state === "extending" || c.state === "extended";
        if (isHazardous && collision) {
          const box = this.getHitbox(c);

          // 1. Player collision & knockback stagger
          if (
            player &&
            this.hitCooldown <= 0 &&
            collision.rectsOverlap(player.x, player.y, player.w, player.h, box.x, box.y, box.w, box.h)
          ) {
            this.hitCooldown = cfg.hitCooldown;
            this.screenShake = 0.85;
            state.dangerFlash = 0.85;
            state.lives = Math.max(0, state.lives - 1);
            if (global.AudioSystem) {
              global.AudioSystem.playHazardHit();
            }

            player.vx = c.dir * cfg.knockbackX;
            player.vy = cfg.knockbackY;
            player.onGround = false;
            player.groundType = "air";
            player.spawnSnowPuff(player.x + player.w / 2, player.y + player.h / 2, 10);

            if (state.lives === 0) {
              if (typeof global.triggerFailure === "function") {
                global.triggerFailure(
                  "Overwhelmed by a shearing snow cornice hazard.",
                  "Cornice Impact"
                );
              }
            } else if (typeof global.showNotification === "function") {
              global.showNotification(
                `Shearing cornice hit! (${state.lives} ${state.lives === 1 ? "life" : "lives"} left)`,
                2.2
              );
            }
          }

          // 2. Token hazard push — shearing cornices knock unanchored tokens toward the chasm
          if (global.TokenSystem && global.TokenSystem.tokens) {
            for (let tIdx = 0; tIdx < global.TokenSystem.tokens.length; tIdx += 1) {
              const tok = global.TokenSystem.tokens[tIdx];
              if (tok.lost || tok.secured) {
                continue;
              }
              if (collision.rectsOverlap(tok.x, tok.y, tok.w, tok.h, box.x, box.y, box.w, box.h)) {
                tok.vx = c.dir * Math.max(190, Math.abs(tok.vx));
                tok.vy = Math.min(tok.vy, -135);
                tok.onGround = false;
                tok.spin = c.dir * 6.5;
              }
            }
          }
        }
      }

      // Animate falling snow & ice chunk debris
      for (let i = this.snowChunks.length - 1; i >= 0; i -= 1) {
        const ch = this.snowChunks[i];
        ch.life += dt;
        ch.vy += 640 * dt;
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.rot += ch.rotSpeed * dt;
        if (ch.life >= ch.maxLife) {
          this.snowChunks.splice(i, 1);
        }
      }

      this.syncToState();
    },

    render(ctx, state) {
      const t = state.elapsedTime;
      const isPlaying = state.status === global.GAME_STATUS.PLAYING;

      this.cornices.forEach((c) => {
        const box = this.getHitbox(c);
        const isWarning = c.state === "warning";
        const isHot = c.state === "extending" || c.state === "extended";
        const shakeY = c.tremor > 0 ? Math.sin(t * 58 + c.phaseOffset) * c.tremor : 0;
        const shakeX = c.tremor > 0 ? Math.cos(t * 52 + c.phaseOffset) * (c.tremor * 0.6) : 0;

        ctx.save();

        // Dashed danger reach preview during WARNING so players can time movement fairly
        if (isPlaying && isWarning) {
          const previewX = c.dir > 0 ? c.anchorX : c.anchorX - c.maxExtend;
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = `rgba(255, 166, 118, ${0.55 + Math.sin(t * 14) * 0.3})`;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(previewX, box.y + 1, c.maxExtend, box.h - 2);
          ctx.setLineDash([]);
        }

        ctx.translate(shakeX, shakeY);

        // Sculpted overhanging wind-packed snow cornice body
        const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
        if (isHot) {
          grad.addColorStop(0, "#fff8f2");
          grad.addColorStop(0.45, "#ffdcc2");
          grad.addColorStop(1, "#a0d4ec");
        } else if (isWarning) {
          grad.addColorStop(0, "#fff3ea");
          grad.addColorStop(0.55, "#c9e8f8");
          grad.addColorStop(1, "#7abbd9");
        } else {
          grad.addColorStop(0, "#f2fbff");
          grad.addColorStop(0.6, "#c2e4f5");
          grad.addColorStop(1, "#6eaec9");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        if (c.dir > 0) {
          ctx.moveTo(box.x, box.y);
          ctx.lineTo(box.x + box.w - 6, box.y);
          ctx.quadraticCurveTo(box.x + box.w + 8, box.y + box.h * 0.35, box.x + box.w - 4, box.y + box.h);
          ctx.lineTo(box.x, box.y + box.h);
        } else {
          ctx.moveTo(box.x + box.w, box.y);
          ctx.lineTo(box.x + 6, box.y);
          ctx.quadraticCurveTo(box.x - 8, box.y + box.h * 0.35, box.x + 4, box.y + box.h);
          ctx.lineTo(box.x + box.w, box.y + box.h);
        }
        ctx.closePath();
        ctx.fill();

        // Serrated icy overhang teeth along bottom edge
        const teeth = Math.max(2, Math.floor(box.w / 16));
        ctx.fillStyle = isHot ? "rgba(255, 224, 198, 0.9)" : "rgba(182, 232, 250, 0.85)";
        for (let i = 0; i < teeth; i += 1) {
          const tx = box.x + (i + 0.5) * (box.w / teeth);
          const drop = 5 + (i % 2) * 5;
          ctx.beginPath();
          ctx.moveTo(tx - 4, box.y + box.h - 2);
          ctx.lineTo(tx + 4, box.y + box.h - 2);
          ctx.lineTo(tx, box.y + box.h + drop);
          ctx.closePath();
          ctx.fill();
        }

        // Glowing amber/coral shear crack seam during WARNING or active hazard
        if (isWarning || isHot) {
          ctx.strokeStyle = isHot
            ? "rgba(255, 118, 96, 0.85)"
            : `rgba(255, 168, 96, ${0.5 + Math.sin(t * 16) * 0.4})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(c.anchorX, box.y + 1);
          ctx.lineTo(c.anchorX - c.dir * 3, box.y + box.h * 0.5);
          ctx.lineTo(c.anchorX + c.dir * 2, box.y + box.h - 1);
          ctx.stroke();
        }

        // Rim outline
        ctx.strokeStyle = isHot ? "rgba(255, 164, 128, 0.85)" : "rgba(232, 248, 255, 0.65)";
        ctx.lineWidth = 1.25;
        ctx.strokeRect(box.x + 1, box.y + 1, Math.max(0, box.w - 2), box.h - 2);

        ctx.restore();
      });

      // Render tumbling snow chunk debris
      if (this.snowChunks.length > 0) {
        ctx.save();
        this.snowChunks.forEach((ch) => {
          const alpha = Math.max(0, 1 - ch.life / ch.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(ch.x, ch.y);
          ctx.rotate(ch.rot);
          ctx.fillStyle = "#e6f6ff";
          ctx.fillRect(-ch.size / 2, -ch.size / 2, ch.size, ch.size * 0.8);
          ctx.restore();
        });
        ctx.restore();
      }
    },

    drawDebugBounds(ctx) {
      ctx.save();
      ctx.setLineDash([4, 2]);
      ctx.lineWidth = 1.5;
      this.cornices.forEach((c) => {
        const box = this.getHitbox(c);
        ctx.strokeStyle =
          c.state === "extending" || c.state === "extended"
            ? "#ff7a7a"
            : c.state === "warning"
              ? "#ffd274"
              : "rgba(186, 232, 250, 0.55)";
        ctx.strokeRect(box.x, box.y, box.w, box.h);
      });
      ctx.restore();
    },
  };

  global.CorniceSystem = CorniceSystem;
})(window);
