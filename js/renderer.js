/* Glacier Heliostat - HTML5 Canvas Renderer (Phase 1) */

(function (global) {
  "use strict";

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

      this.drawSky(ctx, width, horizonY, colors);
      this.drawSolarBeacon(ctx, width * 0.5, height * 0.28, state.elapsedTime, colors);
      this.drawGlacierSilhouettes(ctx, width, horizonY, colors);
      this.drawIcePlain(ctx, width, height, horizonY, colors);
      this.drawCalibrationGrid(ctx, width, height, colors);
      this.drawTitleCard(ctx, width, height, state, colors);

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
      sky.addColorStop(0.58, colors.skyMid);
      sky.addColorStop(1, colors.skyHorizon);

      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY);
    },

    drawSolarBeacon(ctx, x, y, elapsedTime, colors) {
      // Gentle pulse driven by elapsedTime so the live rAF loop is immediately visible
      const pulse = Math.sin(elapsedTime * 1.4) * 0.5 + 0.5;
      const haloRadius = 115 + pulse * 24;

      const glow = ctx.createRadialGradient(x, y, 8, x, y, haloRadius);
      glow.addColorStop(0, colors.sunCore);
      glow.addColorStop(0.28, colors.sunGlow);
      glow.addColorStop(1, "rgba(255, 207, 107, 0)");

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle heliostat calibration ring
      ctx.strokeStyle = colors.sunRing;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, y, 56 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();

      // Core disc
      ctx.fillStyle = colors.sunCore;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
    },

    drawGlacierSilhouettes(ctx, width, horizonY, colors) {
      // Far mountain ridge
      ctx.fillStyle = colors.glacierFar;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(0, horizonY - 95);
      ctx.lineTo(170, horizonY - 165);
      ctx.lineTo(310, horizonY - 110);
      ctx.lineTo(485, horizonY - 190);
      ctx.lineTo(665, horizonY - 125);
      ctx.lineTo(840, horizonY - 210);
      ctx.lineTo(1030, horizonY - 120);
      ctx.lineTo(1180, horizonY - 175);
      ctx.lineTo(width, horizonY - 105);
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();

      // Mid glacier shelf
      ctx.fillStyle = colors.glacierMid;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(0, horizonY - 58);
      ctx.lineTo(220, horizonY - 110);
      ctx.lineTo(395, horizonY - 62);
      ctx.lineTo(590, horizonY - 96);
      ctx.lineTo(785, horizonY - 54);
      ctx.lineTo(960, horizonY - 118);
      ctx.lineTo(1135, horizonY - 64);
      ctx.lineTo(width, horizonY - 88);
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();

      // Foreground glacier edge
      ctx.fillStyle = colors.glacierNear;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(0, horizonY - 24);
      ctx.lineTo(280, horizonY - 46);
      ctx.lineTo(520, horizonY - 18);
      ctx.lineTo(740, horizonY - 38);
      ctx.lineTo(990, horizonY - 16);
      ctx.lineTo(width, horizonY - 34);
      ctx.lineTo(width, horizonY);
      ctx.closePath();
      ctx.fill();
    },

    drawIcePlain(ctx, width, height, horizonY, colors) {
      const ice = ctx.createLinearGradient(0, horizonY, 0, height);
      ice.addColorStop(0, colors.iceSurfaceTop);
      ice.addColorStop(0.08, "#5aa5c6");
      ice.addColorStop(1, colors.iceSurfaceBottom);

      ctx.fillStyle = ice;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // Soft reflected solar shimmer across the ice sheet
      const reflection = ctx.createRadialGradient(
        width * 0.5,
        horizonY + 18,
        10,
        width * 0.5,
        horizonY + 18,
        280
      );
      reflection.addColorStop(0, "rgba(255, 232, 168, 0.35)");
      reflection.addColorStop(1, "rgba(255, 232, 168, 0)");

      ctx.fillStyle = reflection;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // Crisp horizon separator
      ctx.strokeStyle = colors.horizonLine;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();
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

    drawTitleCard(ctx, width, height, state, colors) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = colors.textPrimary;
      ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("GLACIER HELIOSTAT", width / 2, height * 0.56);

      ctx.fillStyle = colors.textMuted;
      ctx.font = '500 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `Phase ${state.phase}: ${global.GAME_CONFIG.phaseName}  ·  Canvas & Game Loop Initialized`,
        width / 2,
        height * 0.625
      );

      ctx.restore();
    },

    drawTelemetryPanel(ctx, state, colors) {
      const x = 20;
      const y = 20;
      const panelW = 248;
      const panelH = 114;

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
      ctx.fillStyle = "rgba(6, 17, 28, 0.55)";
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
