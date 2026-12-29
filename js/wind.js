/* Glacier Heliostat - Periodic Wind Gust Mechanics & Effects (Phase 12) */

(function (global) {
  "use strict";

  // Subtle per-level wind strength multiplier (higher peaks bring fiercer gusts)
  const LEVEL_WIND_MULT = Object.freeze({
    1: 0.82,
    2: 1.24, // Level 2: High-Pressure Finale
    3: 1.0,
    4: 1.1,
    5: 1.28,
    6: 1.38,
  });

  const WindSystem = {
    phase: "calm", // "calm" | "warning" | "gust" | "subside"
    phaseTimer: 0,
    phaseDuration: 4.5,
    direction: 1, // -1 (west/left) | +1 (east/right)
    nextDirection: 1,
    strength: 0.08, // normalized 0..1 intensity
    windAccel: 14, // signed horizontal acceleration (px/s^2)
    speedKmh: 6,
    gustCount: 0,
    tokenLostThisGust: false,
    ribbons: [],
    eddies: [],

    init() {
      this.reset();
      return this;
    },

    reset() {
      const cfg = global.GAME_CONFIG.wind;
      this.phase = "calm";
      this.phaseTimer = 0;
      this.phaseDuration = cfg.calmDuration;
      this.direction = 1;
      this.nextDirection = -1;
      this.strength = 0.08;
      this.windAccel = cfg.calmBaseAccel * 0.5;
      this.speedKmh = 6;
      this.gustCount = 0;
      this.tokenLostThisGust = false;

      // Initialize sweeping wind ribbon streaks
      this.ribbons = Array.from({ length: cfg.ribbonCount }, (_, i) => ({
        x: Math.random() * 1280,
        y: 120 + (i / cfg.ribbonCount) * 440 + (Math.random() - 0.5) * 28,
        len: 75 + Math.random() * 115,
        speedMult: 0.78 + Math.random() * 0.6,
        alpha: 0.14 + Math.random() * 0.24,
        wavePhase: Math.random() * Math.PI * 2,
      }));

      // Initialize swirling surface spindrift eddies across platforms
      this.eddies = Array.from({ length: cfg.eddyCount }, () => ({
        x: Math.random() * 1280,
        y: 350 + Math.random() * 175,
        r: 12 + Math.random() * 22,
        speedMult: 0.7 + Math.random() * 0.55,
        life: Math.random(),
      }));

      this.syncToState();
    },

    getLevelMultiplier() {
      const lvl = global.GAME_STATE.level || 1;
      return LEVEL_WIND_MULT[lvl] || 1.0;
    },

    syncToState() {
      global.GAME_STATE.wind = {
        phase: this.phase,
        direction: this.direction,
        nextDirection: this.nextDirection,
        strength: Math.round(this.strength * 100) / 100,
        accel: Math.round(this.windAccel),
        speedKmh: Math.round(this.speedKmh),
        gustCount: this.gustCount,
        countdown: Math.max(0, Math.round((this.phaseDuration - this.phaseTimer) * 10) / 10),
      };
    },

    markTokenLost() {
      this.tokenLostThisGust = true;
    },

    // Allow manual or event-driven gust triggering (e.g. G key for testing)
    triggerGust(forcedDir) {
      const cfg = global.GAME_CONFIG.wind;
      this.direction = forcedDir === -1 || forcedDir === 1 ? forcedDir : this.nextDirection;
      this.nextDirection = -this.direction;
      this.phase = "warning";
      this.phaseTimer = 0;
      this.phaseDuration = cfg.warningDuration * 0.6;
      if (typeof global.showNotification === "function") {
        global.showNotification(
          `Incoming wind gust from the ${this.direction > 0 ? "west" : "east"}! Protect tokens!`,
          2.0
        );
      }
      this.syncToState();
    },

    update(dt, elapsedTime) {
      const cfg = global.GAME_CONFIG.wind;
      const state = global.GAME_STATE;
      const levelMult = this.getLevelMultiplier();

      // Keep air calm while player is inside Level 1 Tutorial Room before hazards unlock
      const hazardsOn = !global.TutorialSystem || global.TutorialSystem.areHazardsActive();
      if (state.status !== global.GAME_STATUS.PLAYING || !hazardsOn) {
        this.phase = "calm";
        this.strength = 0.08 + Math.sin(elapsedTime * 0.5) * 0.03;
        this.windAccel = hazardsOn ? cfg.calmBaseAccel * this.strength * this.direction : 0;
        this.speedKmh = hazardsOn ? 6 + this.strength * 10 : 4;
        this.updateEffects(dt, elapsedTime, 1280);
        this.syncToState();
        return;
      }

      this.phaseTimer += dt;

      if (this.phase === "calm") {
        const wave = Math.sin(elapsedTime * 0.9) * 0.03;
        this.strength = 0.08 + Math.max(0, wave);
        if (this.phaseTimer >= this.phaseDuration) {
          this.phase = "warning";
          this.phaseTimer = 0;
          this.phaseDuration = cfg.warningDuration;
          this.direction = this.nextDirection;
          this.nextDirection = -this.direction;
          if (typeof global.showNotification === "function") {
            global.showNotification(
              `Wind gust approaching (${this.direction > 0 ? "→ EAST" : "← WEST"}) — shield or secure tokens!`,
              2.1
            );
          }
        }
      } else if (this.phase === "warning") {
        const u = Math.min(1, this.phaseTimer / this.phaseDuration);
        this.strength = 0.08 + u * 0.24;
        if (this.phaseTimer >= this.phaseDuration) {
          this.phase = "gust";
          this.phaseTimer = 0;
          this.phaseDuration = cfg.gustDuration;
          this.gustCount += 1;
          this.tokenLostThisGust = false;
        }
      } else if (this.phase === "gust") {
        const u = Math.min(1, this.phaseTimer / this.phaseDuration);
        // Smooth fierce crest with pulsing micro-turbulence
        const envelope = Math.sin(u * Math.PI * 0.85 + 0.15);
        const turbulence = 0.9 + Math.sin(elapsedTime * 9.5) * 0.1;
        this.strength = Math.min(1, (0.58 + 0.42 * envelope) * turbulence * Math.min(1.18, levelMult));
        if (this.phaseTimer >= this.phaseDuration) {
          this.phase = "subside";
          this.phaseTimer = 0;
          this.phaseDuration = cfg.subsideDuration;

          // Reward protecting exposed tokens through a full gust without losing any
          const unlostCount = global.TokenSystem ? global.TokenSystem.getActiveCount() : 0;
          if (!this.tokenLostThisGust && unlostCount > 0) {
            state.score += cfg.gustSurviveBonus;
            if (state.score > state.highScore) {
              state.highScore = state.score;
            }
            if (typeof global.showNotification === "function") {
              global.showNotification(
                `Gust weathered! Tokens protected (+${cfg.gustSurviveBonus})`,
                2.0
              );
            }
          }
        }
      } else if (this.phase === "subside") {
        const u = Math.min(1, this.phaseTimer / this.phaseDuration);
        this.strength = Math.max(0.08, (1 - u) * 0.55);
        if (this.phaseTimer >= this.phaseDuration) {
          this.phase = "calm";
          this.phaseTimer = 0;
          this.phaseDuration = Math.max(2.6, cfg.calmDuration / Math.sqrt(levelMult));
        }
      }

      const rawAccel =
        this.phase === "gust"
          ? cfg.peakGustAccel * this.strength * levelMult
          : cfg.calmBaseAccel + this.strength * 58 * levelMult;

      this.windAccel = rawAccel * this.direction;
      this.speedKmh = Math.min(99, Math.max(4, this.strength * cfg.maxWindKmh * levelMult));

      this.updateEffects(dt, elapsedTime, state.screen.width);
      this.syncToState();
    },

    updateEffects(dt, elapsedTime, width) {
      const baseSpeed = 95 + this.strength * 540;

      for (let i = 0; i < this.ribbons.length; i += 1) {
        const r = this.ribbons[i];
        r.x += this.direction * baseSpeed * r.speedMult * dt;
        r.y += Math.sin(elapsedTime * 3.5 + r.wavePhase) * (10 + this.strength * 18) * dt;

        if (this.direction > 0 && r.x - r.len > width + 30) {
          r.x = -r.len - Math.random() * 140;
          r.y = 110 + Math.random() * 460;
        } else if (this.direction < 0 && r.x + r.len < -30) {
          r.x = width + r.len + Math.random() * 140;
          r.y = 110 + Math.random() * 460;
        }
      }

      for (let i = 0; i < this.eddies.length; i += 1) {
        const ed = this.eddies[i];
        ed.life += dt * (0.4 + this.strength * 0.8);
        ed.x += this.direction * (55 + this.strength * 280) * ed.speedMult * dt;
        if (ed.life >= 1 || ed.x > width + 40 || ed.x < -40) {
          ed.life = 0;
          ed.x = this.direction > 0 ? -30 : width + 30;
          ed.y = 355 + Math.random() * 170;
        }
      }
    },

    // Returns true if the explorer is standing upwind close enough to shield the given token
    isTokenShielded(token) {
      const player = global.Player;
      if (!player || this.strength < 0.16) {
        return false;
      }
      const cfg = global.GAME_CONFIG.wind;
      const pCx = player.x + player.w / 2;
      const pCy = player.y + player.h / 2;
      const tCx = token.x + token.w / 2;
      const tCy = token.y + token.h / 2;

      const dy = Math.abs(pCy - tCy);
      if (dy > cfg.shieldDistanceY) {
        return false;
      }

      // Explorer must stand on the upwind side of the token
      const offsetFromPlayer = (tCx - pCx) * this.direction;
      return offsetFromPlayer > 4 && offsetFromPlayer <= cfg.shieldDistanceX;
    },

    // Render sweeping wind ribbons & surface swirling eddies across the icefield
    renderEffects(ctx, state) {
      if (this.strength < 0.14) {
        return;
      }

      const t = state.elapsedTime;
      const intensity = this.strength;
      const gustAlpha = Math.min(0.45, intensity * 0.52);

      ctx.save();

      // Faint cool atmospheric wash across viewport during peak whiteout gusts
      if (this.phase === "gust") {
        ctx.fillStyle = `rgba(216, 244, 255, ${0.065 * intensity})`;
        ctx.fillRect(0, 0, state.screen.width, state.screen.height);
      }

      // Flowing translucent wind ribbons
      ctx.lineCap = "round";
      for (let i = 0; i < this.ribbons.length; i += 1) {
        const r = this.ribbons[i];
        const len = r.len * (0.55 + intensity * 0.95);
        const grad = ctx.createLinearGradient(r.x, r.y, r.x + this.direction * len, r.y);
        grad.addColorStop(0, "rgba(220, 246, 255, 0)");
        grad.addColorStop(0.5, `rgba(220, 246, 255, ${r.alpha * gustAlpha * 2.2})`);
        grad.addColorStop(1, "rgba(220, 246, 255, 0)");

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4 + intensity * 1.8;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.quadraticCurveTo(
          r.x + this.direction * len * 0.5,
          r.y + Math.sin(t * 5 + r.wavePhase) * (6 + intensity * 8),
          r.x + this.direction * len,
          r.y
        );
        ctx.stroke();
      }

      // Swirling frost eddies skimming exposed platform decks
      if (intensity > 0.25) {
        for (let i = 0; i < this.eddies.length; i += 1) {
          const ed = this.eddies[i];
          const fade = Math.sin(ed.life * Math.PI);
          ctx.fillStyle = `rgba(228, 248, 255, ${fade * 0.16 * intensity})`;
          ctx.beginPath();
          ctx.ellipse(ed.x, ed.y, ed.r * (1.2 + intensity * 0.8), ed.r * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    },

    // Compact frosted-ice Wind Direction & Intensity Gauge below the Solar Clock HUD
    renderHud(ctx, screenWidth, state) {
      if (state.status !== global.GAME_STATUS.PLAYING) {
        return;
      }

      const w = 198;
      const h = 48;
      const x = screenWidth - w - 18;
      const y = 78;
      const pulse = Math.sin(state.elapsedTime * 7.5) * 0.5 + 0.5;

      const isGust = this.phase === "gust";
      const isWarn = this.phase === "warning";
      const accent = isGust ? "#ffd274" : isWarn ? "#ffad82" : "#7be2f5";
      const statusLabel = isGust
        ? "GUST!"
        : isWarn
          ? "INCOMING"
          : this.phase === "subside"
            ? "EASING"
            : "CALM";

      ctx.save();
      ctx.fillStyle = isGust ? "rgba(18, 32, 48, 0.84)" : "rgba(6, 20, 35, 0.74)";
      ctx.strokeStyle = isGust
        ? `rgba(255, 210, 116, ${0.55 + pulse * 0.4})`
        : isWarn
          ? `rgba(255, 168, 120, ${0.5 + pulse * 0.35})`
          : "rgba(123, 226, 245, 0.38)";
      ctx.lineWidth = isGust || isWarn ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();

      // Animated directional wind arrow badge
      const ax = x + 22;
      const ay = y + 20;
      const shift = isGust ? this.direction * (pulse * 3 - 1.5) : 0;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(ax - this.direction * 9 + shift, ay);
      ctx.lineTo(ax + this.direction * 9 + shift, ay);
      ctx.lineTo(ax + this.direction * 3 + shift, ay - 5);
      ctx.moveTo(ax + this.direction * 9 + shift, ay);
      ctx.lineTo(ax + this.direction * 3 + shift, ay + 5);
      ctx.stroke();

      // Text readouts
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = accent;
      ctx.fillText(`WIND ${statusLabel}`, x + 38, y + 14);

      ctx.textAlign = "right";
      ctx.fillStyle = "#e8f8ff";
      ctx.fillText(`${Math.round(this.speedKmh)} km/h`, x + w - 12, y + 14);

      // Segmented intensity bar
      const segs = 10;
      const bx = x + 38;
      const by = y + 27;
      const sw = 12;
      const gap = 3;
      const litSegs = Math.round(this.strength * segs);
      for (let i = 0; i < segs; i += 1) {
        const active = i < litSegs;
        ctx.fillStyle = active
          ? i >= 7
            ? "#ff9a7a"
            : i >= 4
              ? "#ffd274"
              : "#7be2f5"
          : "rgba(255, 255, 255, 0.14)";
        ctx.fillRect(bx + i * (sw + gap), by, sw, 6);
      }

      // Countdown to next gust when calm
      if (this.phase === "calm") {
        const rem = Math.max(0, this.phaseDuration - this.phaseTimer).toFixed(1);
        ctx.textAlign = "right";
        ctx.font = '500 8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = "rgba(200, 232, 248, 0.72)";
        ctx.fillText(`next ${rem}s`, x + w - 12, y + 41);
      } else if (isWarn) {
        ctx.textAlign = "right";
        ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = "#ffc49e";
        ctx.fillText("BRACE!", x + w - 12, y + 41);
      }

      ctx.restore();
    },
  };

  global.WindSystem = WindSystem;
})(window);
