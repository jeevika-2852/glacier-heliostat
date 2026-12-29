/* Glacier Heliostat - HTML5 Canvas Renderer (Phase 2) */

(function (global) {
  "use strict";

  // Deterministic starfield so stars twinkle smoothly without flickering on resize
  const STARS = Array.from({ length: 58 }, (_, i) => {
    const seedA = Math.sin(i * 12.9898) * 43758.5453;
    const seedB = Math.sin(i * 78.233) * 24634.6345;
    const seedC = Math.sin(i * 41.719) * 19384.2211;
    return {
      nx: seedA - Math.floor(seedA),
      ny: (seedB - Math.floor(seedB)) * 0.48,
      size: 0.7 + (seedC - Math.floor(seedC)) * 1.4,
      phase: i * 0.73,
      speed: 1.1 + (i % 5) * 0.35,
    };
  });

  const GameRenderer = {
    canvas: null,
    ctx: null,

    init(canvasId) {
      const canvas = document.getElementById(canvasId);
      if (!canvas) {
        throw new Error(`Canvas element "#${canvasId}" was not found.`);
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not acquire a 2D rendering context.");
      }

      this.canvas = canvas;
      this.ctx = ctx;
      this.resize();
      return this;
    },

    resize() {
      if (!this.canvas || !this.ctx) {
        return;
      }

      const { logicalWidth, logicalHeight, maxDpr } = global.GAME_CONFIG.canvas;
      const dpr = Math.min(global.devicePixelRatio || 1, maxDpr);
      const rect = this.canvas.getBoundingClientRect();

      // Match backing buffer to DPR while preserving a crisp logical coordinate space
      this.canvas.width = Math.round(logicalWidth * dpr);
      this.canvas.height = Math.round(logicalHeight * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const screen = global.GAME_STATE.screen;
      screen.width = logicalWidth;
      screen.height = logicalHeight;
      screen.displayWidth = Math.round(rect.width || logicalWidth);
      screen.displayHeight = Math.round(rect.height || logicalHeight);
      screen.dpr = dpr;
    },

    clear() {
      const { width, height } = global.GAME_STATE.screen;
      this.ctx.clearRect(0, 0, width, height);
    },

    render() {
      if (!this.ctx) {
        return;
      }

      const ctx = this.ctx;
      const state = global.GAME_STATE;
      const { colors } = global.GAME_CONFIG;
      const { width, height } = state.screen;
      const horizonY = height * 0.72;

      this.clear();

      // Shared animated alpine glacier world
      this.drawSky(ctx, width, horizonY, colors);
      this.drawStars(ctx, width, horizonY, state.elapsedTime);
      this.drawAurora(ctx, width, horizonY, state.elapsedTime, colors);
      this.drawSolarBeacon(ctx, width * 0.5, height * 0.25, state.elapsedTime, colors);
      this.drawAlpineRange(ctx, width, horizonY, colors);
      this.drawIceBasin(ctx, width, height, horizonY, state.elapsedTime, colors);
      this.drawForegroundRidges(ctx, width, height, horizonY, colors);

      if (global.SnowSystem) {
        global.SnowSystem.render(ctx);
      }

      // Active gameplay preview overlay (when user clicks Play or selects a Level)
      if (state.status === global.GAME_STATUS.PLAYING || state.status === global.GAME_STATUS.READY) {
        this.drawCalibrationGrid(ctx, width, height, colors);
        this.drawActiveStageBanner(ctx, width, height, state, colors);
      }

      if (state.showDebug) {
        this.drawTelemetryPanel(ctx, state, colors);
      }

      if (state.isPaused) {
        this.drawPausedOverlay(ctx, width, height, colors);
      }
    },

    drawSky(ctx, width, horizonY, colors) {
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, colors.skyTop);
      sky.addColorStop(0.5, colors.skyMid);
      sky.addColorStop(0.84, colors.skyHorizon);
      sky.addColorStop(1, colors.skyGlow);

      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY + 12);
    },

    drawStars(ctx, width, horizonY, elapsedTime) {
      ctx.save();
      for (let i = 0; i < STARS.length; i += 1) {
        const s = STARS[i];
        const twinkle = 0.4 + 0.6 * (Math.sin(elapsedTime * s.speed + s.phase) * 0.5 + 0.5);
        ctx.fillStyle = `rgba(224, 246, 255, ${twinkle * 0.7})`;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * horizonY, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawAurora(ctx, width, horizonY, elapsedTime, colors) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      const ribbons = [
        { baseY: horizonY * 0.28, amp: 24, freq: 0.0042, speed: 0.32, color: colors.auroraA, thickness: 95 },
        { baseY: horizonY * 0.38, amp: 18, freq: 0.0055, speed: -0.24, color: colors.auroraB, thickness: 75 },
      ];

      ribbons.forEach((ribbon) => {
        const grad = ctx.createLinearGradient(0, ribbon.baseY - ribbon.thickness, 0, ribbon.baseY + ribbon.thickness);
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(0.5, ribbon.color);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, ribbon.baseY + ribbon.thickness);
        for (let x = 0; x <= width; x += 32) {
          const wave =
            Math.sin(x * ribbon.freq + elapsedTime * ribbon.speed) * ribbon.amp +
            Math.cos(x * ribbon.freq * 0.5 - elapsedTime * ribbon.speed * 0.7) * (ribbon.amp * 0.45);
          ctx.lineTo(x, ribbon.baseY + wave - ribbon.thickness * 0.4);
        }
        for (let x = width; x >= 0; x -= 32) {
          const wave =
            Math.sin(x * ribbon.freq + elapsedTime * ribbon.speed) * ribbon.amp +
            Math.cos(x * ribbon.freq * 0.5 - elapsedTime * ribbon.speed * 0.7) * (ribbon.amp * 0.45);
          ctx.lineTo(x, ribbon.baseY + wave + ribbon.thickness * 0.6);
        }
        ctx.closePath();
        ctx.fill();
      });

      ctx.restore();
    },

    drawSolarBeacon(ctx, x, y, elapsedTime, colors) {
      const pulse = Math.sin(elapsedTime * 1.15) * 0.5 + 0.5;
      const haloRadius = 150 + pulse * 30;

      // Wide atmospheric halo
      const glow = ctx.createRadialGradient(x, y, 8, x, y, haloRadius);
      glow.addColorStop(0, colors.sunCore);
      glow.addColorStop(0.24, colors.sunGlow);
      glow.addColorStop(0.6, "rgba(154, 224, 245, 0.12)");
      glow.addColorStop(1, "rgba(154, 224, 245, 0)");

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Gentle diagonal heliostat light ray shimmering across the glacier sky
      ctx.save();
      const beamAlpha = 0.055 + pulse * 0.03;
      const beamSweep = Math.sin(elapsedTime * 0.25) * 120;
      const beam = ctx.createLinearGradient(x, y, x + 220 + beamSweep, 720);
      beam.addColorStop(0, `rgba(255, 232, 168, ${beamAlpha * 1.8})`);
      beam.addColorStop(1, "rgba(255, 232, 168, 0)");

      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 16, y);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x + 340 + beamSweep, 720);
      ctx.lineTo(x + 80 + beamSweep, 720);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Subtle calibration ring
      ctx.strokeStyle = colors.sunRing;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, y, 56 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();

      // Core disc
      ctx.fillStyle = colors.sunCore;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
    },

    drawFacetedPeak(ctx, peakX, peakY, leftX, rightX, baseY, litColor, shadowColor) {
      // Sunlit left snow slope
      ctx.fillStyle = litColor;
      ctx.beginPath();
      ctx.moveTo(leftX, baseY);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(peakX + (rightX - peakX) * 0.08, baseY);
      ctx.closePath();
      ctx.fill();

      // Shadowed glacial-blue right slope
      ctx.fillStyle = shadowColor;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(rightX, baseY);
      ctx.lineTo(peakX - (peakX - leftX) * 0.06, baseY);
      ctx.closePath();
      ctx.fill();

      // Crisp illuminated ridge crest
      ctx.strokeStyle = "rgba(229, 248, 255, 0.32)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(leftX, baseY);
      ctx.lineTo(peakX, peakY);
      ctx.stroke();
    },

    drawAlpineRange(ctx, width, horizonY, colors) {
      // Far monumental peaks with sunlit snow faces
      this.drawFacetedPeak(ctx, 190, horizonY - 225, -80, 440, horizonY, colors.glacierFarLight, colors.glacierFar);
      this.drawFacetedPeak(ctx, 510, horizonY - 190, 260, 740, horizonY, "#4e92b5", "#205070");
      this.drawFacetedPeak(ctx, 845, horizonY - 245, 590, 1110, horizonY, colors.glacierFarLight, colors.glacierFar);
      this.drawFacetedPeak(ctx, 1160, horizonY - 210, 910, width + 110, horizonY, "#4f93b6", "#1e4b6a");

      // Mid sharp alpine massif
      this.drawFacetedPeak(ctx, 90, horizonY - 150, -140, 320, horizonY, colors.glacierMidLight, colors.glacierMid);
      this.drawFacetedPeak(ctx, 355, horizonY - 125, 160, 560, horizonY, "#3c7da4", "#153d58");
      this.drawFacetedPeak(ctx, 680, horizonY - 140, 460, 910, horizonY, colors.glacierMidLight, colors.glacierMid);
      this.drawFacetedPeak(ctx, 1020, horizonY - 165, 780, width + 120, horizonY, "#3e80a8", "#153a54");

      // Mist band hugging the valley floor for atmospheric depth
      const mist = ctx.createLinearGradient(0, horizonY - 82, 0, horizonY + 8);
      mist.addColorStop(0, "rgba(182, 232, 248, 0)");
      mist.addColorStop(1, "rgba(195, 237, 250, 0.34)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, horizonY - 82, width, 90);
    },

    drawIceBasin(ctx, width, height, horizonY, elapsedTime, colors) {
      const ice = ctx.createLinearGradient(0, horizonY, 0, height);
      ice.addColorStop(0, colors.iceSurfaceTop);
      ice.addColorStop(0.12, "#76bad8");
      ice.addColorStop(0.48, "#2a6988");
      ice.addColorStop(1, colors.iceSurfaceBottom);

      ctx.fillStyle = ice;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // Soft reflected solar shimmer rippling across frozen lake
      const shimmerShift = Math.sin(elapsedTime * 0.9) * 14;
      const reflection = ctx.createRadialGradient(
        width * 0.5 + shimmerShift,
        horizonY + 26,
        12,
        width * 0.5,
        horizonY + 26,
        360
      );
      reflection.addColorStop(0, "rgba(255, 238, 184, 0.42)");
      reflection.addColorStop(0.45, "rgba(176, 232, 250, 0.16)");
      reflection.addColorStop(1, "rgba(176, 232, 250, 0)");
      ctx.fillStyle = reflection;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // Subtle crystalline ice reflection streaks
      ctx.save();
      ctx.strokeStyle = "rgba(225, 247, 255, 0.22)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 9; i += 1) {
        const y = horizonY + 14 + i * 20;
        const w = 130 + (i % 3) * 75;
        const offset = Math.sin(elapsedTime * 0.8 + i * 1.3) * 18;
        ctx.beginPath();
        ctx.moveTo(width * 0.5 - w / 2 + offset, y);
        ctx.lineTo(width * 0.5 + w / 2 + offset, y);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp horizon line
      ctx.strokeStyle = colors.horizonLine;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();
    },

    drawForegroundRidges(ctx, width, height, horizonY, colors) {
      // Left snowy promontory framing the viewport
      ctx.fillStyle = colors.glacierNear;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, horizonY - 8);
      ctx.lineTo(135, horizonY + 26);
      ctx.lineTo(295, horizonY + 76);
      ctx.lineTo(430, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(218, 245, 255, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, horizonY - 8);
      ctx.lineTo(135, horizonY + 26);
      ctx.lineTo(295, horizonY + 76);
      ctx.stroke();

      // Right snowy promontory framing the viewport
      ctx.fillStyle = colors.glacierNear;
      ctx.beginPath();
      ctx.moveTo(width, height);
      ctx.lineTo(width, horizonY - 14);
      ctx.lineTo(width - 150, horizonY + 24);
      ctx.lineTo(width - 310, horizonY + 82);
      ctx.lineTo(width - 455, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(218, 245, 255, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width, horizonY - 14);
      ctx.lineTo(width - 150, horizonY + 24);
      ctx.lineTo(width - 310, horizonY + 82);
      ctx.stroke();

      // Subtle icy vignette around canvas perimeter
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        height * 0.36,
        width / 2,
        height / 2,
        width * 0.65
      );
      vig.addColorStop(0, "rgba(6, 21, 38, 0)");
      vig.addColorStop(1, "rgba(4, 14, 26, 0.48)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    },

    drawCalibrationGrid(ctx, width, height, colors) {
      const step = 80;
      ctx.save();
      ctx.strokeStyle = colors.gridLine;
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = step; x < width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = step; y < height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      ctx.restore();
    },

    drawActiveStageBanner(ctx, width, height, state, colors) {
      const level =
        global.GAME_CONFIG.levels.find((l) => l.id === state.level) ||
        global.GAME_CONFIG.levels[0];

      const cardW = 540;
      const cardH = 148;
      const x = (width - cardW) / 2;
      const y = height * 0.45 - cardH / 2;

      ctx.save();
      ctx.fillStyle = "rgba(7, 22, 38, 0.68)";
      ctx.strokeStyle = "rgba(154, 228, 250, 0.42)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = colors.accentCyan;
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(
        `LEVEL ${level.id} · ${level.difficulty.toUpperCase()} · ${level.elevation}`,
        width / 2,
        y + 34
      );

      ctx.fillStyle = colors.textPrimary;
      ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(level.name, width / 2, y + 72);

      ctx.fillStyle = colors.textMuted;
      ctx.font = '400 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        "Gameplay mechanics arrive in upcoming phases · Press Esc for Main Menu",
        width / 2,
        y + 114
      );
      ctx.restore();
    },

    drawTelemetryPanel(ctx, state, colors) {
      const x = 20;
      const y = 20;
      const panelW = 256;
      const panelH = 132;

      ctx.save();
      ctx.fillStyle = colors.panelBg;
      ctx.strokeStyle = colors.panelBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, panelW, panelH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      const lines = [
        `STATE   : ${state.status.toUpperCase()}`,
        `LEVEL   : ${state.level}`,
        `FPS     : ${state.fps.toFixed(1)}  (dt ${(state.deltaTime * 1000).toFixed(1)} ms)`,
        `FRAME   : ${state.frameCount}`,
        `TIME    : ${state.elapsedTime.toFixed(2)} s`,
        `CANVAS  : ${state.screen.width}x${state.screen.height} @${state.screen.dpr}x`,
      ];

      ctx.fillStyle = colors.accentCyan;
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + 14, y + 14 + idx * 18);
      });

      ctx.restore();
    },

    drawPausedOverlay(ctx, width, height, colors) {
      ctx.save();
      ctx.fillStyle = "rgba(6, 17, 28, 0.58)";
      ctx.fillRect(0, 0, width, height);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = colors.accentGold;
      ctx.font = '700 38px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("PAUSED", width / 2, height / 2 - 12);

      ctx.fillStyle = colors.textPrimary;
      ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Press P to resume game loop", width / 2, height / 2 + 26);
      ctx.restore();
    },
  };

  global.GameRenderer = GameRenderer;
})(window);
