/* Glacier Heliostat - Dynamic Sun Movement System (Phase 7) */

(function (global) {
  "use strict";

  const SPEED_STEPS = Object.freeze([0, 0.5, 1, 2, 4, 8]);

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(rgbA, rgbB, t) {
    const k = Math.min(1, Math.max(0, t));
    const r = Math.round(lerp(rgbA[0], rgbB[0], k));
    const g = Math.round(lerp(rgbA[1], rgbB[1], k));
    const b = Math.round(lerp(rgbA[2], rgbB[2], k));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function parseHex(hex) {
    const clean = hex.replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }

  const SKY_STOPS = Object.freeze({
    dawn: { top: [26, 36, 74], mid: [82, 78, 124], horizon: [232, 162, 134], sun: [255, 210, 148] },
    morning: { top: [10, 34, 64], mid: [24, 78, 124], horizon: [120, 192, 218], sun: [255, 240, 194] },
    noon: { top: [14, 54, 96], mid: [34, 108, 162], horizon: [152, 216, 238], sun: [255, 250, 224] },
    afternoon: { top: [18, 44, 80], mid: [52, 96, 136], horizon: [224, 184, 146], sun: [255, 224, 152] },
    dusk: { top: [24, 24, 58], mid: [84, 64, 106], horizon: [228, 132, 108], sun: [255, 178, 112] },
  });

  function formatClock(hoursFloat) {
    const totalMinutes = Math.round(hoursFloat * 60) % (24 * 60);
    const h24 = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const suffix = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${suffix}`;
  }

  function getDayPeriod(hours) {
    if (hours < 8) return "DAWN";
    if (hours < 11) return "MORNING";
    if (hours < 13.5) return "NOON";
    if (hours < 16.5) return "AFTERNOON";
    return "DUSK";
  }

  const SunSystem = {
    hours: 6,
    progress: 0,
    dayCount: 1,
    dayEnded: false,
    speed: 1,
    x: 112,
    y: 368,
    elevationDeg: 0,
    azimuthDeg: -90,
    dirX: 0,
    dirY: 1,
    rayAngleDeg: 90,
    intensity: 0.28,
    period: "DAWN",
    formattedTime: "06:00 AM",

    init() {
      this.reset();
      return this;
    },

    reset() {
      const cfg = global.GAME_CONFIG.sun;
      this.hours = cfg.startHour;
      this.dayCount = 1;
      this.dayEnded = false;
      this.speed = cfg.defaultSpeed;
      this.recompute();
      this.syncToState();
    },

    recompute() {
      const cfg = global.GAME_CONFIG.sun;
      const span = cfg.endHour - cfg.startHour;
      this.progress = Math.min(1, Math.max(0, (this.hours - cfg.startHour) / span));

      // Smooth elliptical sky arc: 6 AM (left/east) -> 12 PM (zenith) -> 6 PM (right/west)
      const angle = Math.PI * (1 - this.progress); // PI at 6 AM -> 0 at 6 PM
      this.x = cfg.arcCenterX + Math.cos(angle) * cfg.arcRadiusX;
      this.y = cfg.horizonY - Math.sin(angle) * cfg.arcHeight;

      // Solar elevation & azimuth angles
      const sinArc = Math.sin(this.progress * Math.PI);
      this.elevationDeg = sinArc * 68;
      this.azimuthDeg = -90 + this.progress * 180;

      // Unit direction vector of incoming sunlight traveling from the sun toward the icefield
      const vx = cfg.targetCenterX - this.x;
      const vy = cfg.targetCenterY - this.y;
      const len = Math.hypot(vx, vy) || 1;
      this.dirX = vx / len;
      this.dirY = vy / len;
      this.rayAngleDeg = (Math.atan2(this.dirY, this.dirX) * 180) / Math.PI;

      // Daylight intensity curve (soft warm glow at dawn/dusk, crisp brilliance at midday)
      this.intensity = 0.26 + 0.74 * Math.pow(Math.max(0, sinArc), 0.72);
      this.period = getDayPeriod(this.hours);
      this.formattedTime = formatClock(this.hours);
    },

    update(dt) {
      const cfg = global.GAME_CONFIG.sun;
      const span = cfg.endHour - cfg.startHour;

      if (this.speed > 0 && cfg.dayDurationSeconds > 0) {
        const isPlaying = global.GAME_STATE.status === global.GAME_STATUS.PLAYING;
        const hoursPerSec = span / cfg.dayDurationSeconds;
        this.hours += hoursPerSec * dt * this.speed;

        if (this.hours >= cfg.endHour) {
          if (isPlaying) {
            // Stop cleanly at 6:00 PM sunset so PuzzleSystem can evaluate 12-hour day victory/failure
            this.hours = cfg.endHour;
            this.dayEnded = true;
          } else if (cfg.loopDay) {
            this.hours = cfg.startHour + (this.hours - cfg.endHour);
            this.dayCount += 1;
          } else {
            this.hours = cfg.endHour;
          }
        }
      }

      this.recompute();
      this.syncToState();
    },

    // Shift simulated time manually (e.g. [ / ] hotkeys)
    stepHours(deltaHours) {
      const cfg = global.GAME_CONFIG.sun;
      const span = cfg.endHour - cfg.startHour;
      let next = this.hours + deltaHours;
      while (next > cfg.endHour) {
        next -= span;
        this.dayCount += 1;
      }
      while (next < cfg.startHour) {
        next += span;
      }
      this.hours = next;
      this.recompute();
      this.syncToState();
    },

    adjustSpeed(stepDir) {
      let idx = SPEED_STEPS.indexOf(this.speed);
      if (idx === -1) {
        idx = SPEED_STEPS.indexOf(1);
      }
      const nextIdx = Math.min(SPEED_STEPS.length - 1, Math.max(0, idx + stepDir));
      this.speed = SPEED_STEPS[nextIdx];
      this.syncToState();
      if (typeof global.showNotification === "function") {
        global.showNotification(
          this.speed === 0 ? "Sun cycle paused" : `Sun cycle speed: ${this.speed}x`,
          1.4
        );
      }
      return this.speed;
    },

    // Exact incoming sunlight vector (sun -> target point)
    getIncomingRay(targetX, targetY) {
      const vx = targetX - this.x;
      const vy = targetY - this.y;
      const len = Math.hypot(vx, vy) || 1;
      return {
        x: vx / len,
        y: vy / len,
        distance: len,
        angleDeg: (Math.atan2(vy, vx) * 180) / Math.PI,
        intensity: this.intensity,
      };
    },

    // Exact unit vector pointing from a world position toward the sun
    getDirectionToSun(fromX, fromY) {
      const vx = this.x - fromX;
      const vy = this.y - fromY;
      const len = Math.hypot(vx, vy) || 1;
      return { x: vx / len, y: vy / len };
    },

    // Dynamic sky palette blended smoothly from 6 AM dawn through noon to 6 PM dusk
    getDynamicTheme(baseTheme) {
      const p = this.progress;
      let a;
      let b;
      let blend;

      if (p < 0.22) {
        a = SKY_STOPS.dawn;
        b = SKY_STOPS.morning;
        blend = p / 0.22;
      } else if (p < 0.5) {
        a = SKY_STOPS.morning;
        b = SKY_STOPS.noon;
        blend = (p - 0.22) / 0.28;
      } else if (p < 0.78) {
        a = SKY_STOPS.noon;
        b = SKY_STOPS.afternoon;
        blend = (p - 0.5) / 0.28;
      } else {
        a = SKY_STOPS.afternoon;
        b = SKY_STOPS.dusk;
        blend = (p - 0.78) / 0.22;
      }

      // Gently tint toward the selected level's signature sky palette
      const topMix = [
        lerp(a.top[0], b.top[0], blend),
        lerp(a.top[1], b.top[1], blend),
        lerp(a.top[2], b.top[2], blend),
      ];
      const baseTop = baseTheme && baseTheme.skyTop ? parseHex(baseTheme.skyTop) : topMix;
      const finalTop = lerpColor(topMix, baseTop, 0.25);

      const sunR = Math.round(lerp(a.sun[0], b.sun[0], blend));
      const sunG = Math.round(lerp(a.sun[1], b.sun[1], blend));
      const sunB = Math.round(lerp(a.sun[2], b.sun[2], blend));

      // Polar stars & aurora soften brightly at noon and emerge at dawn/dusk
      const twilightFactor = Math.pow(1 - Math.sin(p * Math.PI), 1.35);

      return {
        skyTop: finalTop,
        skyMid: lerpColor(a.mid, b.mid, blend),
        skyHorizon: lerpColor(a.horizon, b.horizon, blend),
        sunTint: `rgba(${sunR}, ${sunG}, ${sunB}, ${0.34 + this.intensity * 0.22})`,
        auroraA: baseTheme ? baseTheme.auroraA : "rgba(92, 235, 214, 0.14)",
        auroraB: baseTheme ? baseTheme.auroraB : "rgba(112, 198, 255, 0.12)",
        starOpacity: 0.18 + twilightFactor * 0.82,
        auroraOpacity: 0.24 + twilightFactor * 0.76,
      };
    },

    syncToState() {
      global.GAME_STATE.entities.sun = {
        hours: Math.round(this.hours * 100) / 100,
        formattedTime: this.formattedTime,
        period: this.period,
        dayCount: this.dayCount,
        dayEnded: this.dayEnded,
        progress: Math.round(this.progress * 1000) / 1000,
        speed: this.speed,
        x: Math.round(this.x * 10) / 10,
        y: Math.round(this.y * 10) / 10,
        elevationDeg: Math.round(this.elevationDeg * 10) / 10,
        azimuthDeg: Math.round(this.azimuthDeg * 10) / 10,
        dirX: Math.round(this.dirX * 1000) / 1000,
        dirY: Math.round(this.dirY * 1000) / 1000,
        rayAngleDeg: Math.round(this.rayAngleDeg * 10) / 10,
        intensity: Math.round(this.intensity * 100) / 100,
      };
    },

    // Draw subtle 6 AM -> 6 PM solar arc path in the upper sky
    renderArcPath(ctx, showLabels) {
      const cfg = global.GAME_CONFIG.sun;
      ctx.save();
      ctx.setLineDash([4, 8]);
      ctx.strokeStyle = showLabels
        ? "rgba(255, 230, 158, 0.48)"
        : "rgba(255, 238, 186, 0.2)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const frac = i / 40;
        const a = Math.PI * (1 - frac);
        const ax = cfg.arcCenterX + Math.cos(a) * cfg.arcRadiusX;
        const ay = cfg.horizonY - Math.sin(a) * cfg.arcHeight;
        if (i === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny noon / dawn / dusk ticks when telemetry debug is enabled
      if (showLabels) {
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = "rgba(255, 232, 168, 0.85)";
        ctx.textAlign = "center";
        [
          { frac: 0, text: "6 AM" },
          { frac: 0.25, text: "9 AM" },
          { frac: 0.5, text: "12 PM" },
          { frac: 0.75, text: "3 PM" },
          { frac: 1, text: "6 PM" },
        ].forEach((mk) => {
          const a = Math.PI * (1 - mk.frac);
          const mx = cfg.arcCenterX + Math.cos(a) * cfg.arcRadiusX;
          const my = cfg.horizonY - Math.sin(a) * cfg.arcHeight;
          ctx.beginPath();
          ctx.arc(mx, my, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText(mk.text, mx, my - 9);
        });
      }

      ctx.restore();
    },

    // Draw incoming directional sunlight arrow vectors onto every mirror (debug view)
    renderDebugVectors(ctx) {
      if (!global.HeliostatSystem || !global.HeliostatSystem.mirrors) {
        return;
      }
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(255, 214, 118, 0.65)";
      ctx.lineWidth = 1.4;

      global.HeliostatSystem.mirrors.forEach((m) => {
        const ray = this.getIncomingRay(m.x, m.pivotY);
        const startX = m.x - ray.x * 92;
        const startY = m.pivotY - ray.y * 92;

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(m.x, m.pivotY);
        ctx.stroke();

        // Arrowhead pointing into the mirror pivot
        const headX = m.x - ray.x * 16;
        const headY = m.pivotY - ray.y * 16;
        const px = -ray.y * 4.5;
        const py = ray.x * 4.5;
        ctx.fillStyle = "rgba(255, 224, 140, 0.92)";
        ctx.beginPath();
        ctx.moveTo(m.x - ray.x * 6, m.pivotY - ray.y * 6);
        ctx.lineTo(headX + px, headY + py);
        ctx.lineTo(headX - px, headY - py);
        ctx.closePath();
        ctx.fill();
      });

      ctx.restore();
    },

    // Compact top-right solar clock HUD pill shown during active gameplay
    renderClockHud(ctx, screenWidth) {
      const w = 198;
      const h = 54;
      const x = screenWidth - w - 18;
      const y = 16;

      ctx.save();
      ctx.fillStyle = "rgba(6, 20, 35, 0.74)";
      ctx.strokeStyle = "rgba(255, 218, 132, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();

      // Tiny glowing solar dot
      ctx.fillStyle = "#ffe6a0";
      ctx.beginPath();
      ctx.arc(x + 17, y + 17, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "#fff4cf";
      ctx.fillText(this.formattedTime, x + 28, y + 17);

      ctx.textAlign = "right";
      ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "#7be2f5";
      ctx.fillText(`${this.period} · ${this.speed}x`, x + w - 12, y + 17);

      // 12-hour day progress bar (6 AM -> 6 PM)
      const barX = x + 12;
      const barY = y + 31;
      const barW = w - 24;
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(barX, barY, barW, 4);
      ctx.fillStyle = "#ffd274";
      ctx.fillRect(barX, barY, Math.max(4, barW * this.progress), 4);

      ctx.textAlign = "center";
      ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "rgba(218, 240, 252, 0.78)";
      ctx.fillText(
        `EL ${Math.round(this.elevationDeg)}°  AZ ${this.azimuthDeg >= 0 ? "+" : ""}${Math.round(this.azimuthDeg)}°  RAY ${Math.round(this.rayAngleDeg)}°`,
        x + w / 2,
        y + 45
      );

      ctx.restore();
    },
  };

  global.SunSystem = SunSystem;
})(window);
