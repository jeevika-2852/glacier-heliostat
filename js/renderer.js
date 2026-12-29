/* Glacier Heliostat - HTML5 Canvas Renderer (Phase 3) */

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

      this.clear();

      // Render detailed single-screen alpine icefield environment
      if (global.Environment) {
        global.Environment.render(ctx, width, height, state);
      }

      // Continuous parallax snowfall drifting across the alpine world
      if (global.SnowSystem) {
        global.SnowSystem.render(ctx);
      }

      // Keep active gameplay world clear; display only a compact level badge pill
      if (state.status === global.GAME_STATUS.PLAYING || state.status === global.GAME_STATUS.READY) {
        this.drawLevelHudPill(ctx, width, state, colors);
      }

      // Developer telemetry & collision bounds (toggle with D)
      if (state.showDebug) {
        this.drawCalibrationGrid(ctx, width, height, colors);
        if (global.Environment) {
          global.Environment.drawDebugBounds(ctx);
        }
        this.drawTelemetryPanel(ctx, state, colors);
      }

      if (state.isPaused) {
        this.drawPausedOverlay(ctx, width, height, colors);
      }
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

    drawLevelHudPill(ctx, width, state, colors) {
      const level =
        global.GAME_CONFIG.levels.find((l) => l.id === state.level) ||
        global.GAME_CONFIG.levels[0];

      const label = `LVL ${level.id} · ${level.name.toUpperCase()} · ${level.elevation}`;
      ctx.save();
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const textWidth = ctx.measureText(label).width;
      const pillW = textWidth + 36;
      const pillH = 30;
      const x = (width - pillW) / 2;
      const y = 18;

      ctx.fillStyle = "rgba(6, 20, 35, 0.66)";
      ctx.strokeStyle = "rgba(165, 232, 250, 0.36)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, pillW, pillH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = colors.textPrimary;
      ctx.fillText(label, width / 2, y + pillH / 2 + 0.5);
      ctx.restore();
    },

    drawTelemetryPanel(ctx, state, colors) {
      const x = 20;
      const y = 20;
      const panelW = 264;
      const panelH = 152;

      const world = state.entities.world;
      const platCount = world ? world.groundBlocks.length + world.platforms.length : 0;
      const bridgeCount = world ? world.bridges.length : 0;
      const crevasseCount = world ? world.crevasses.length : 0;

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
        `WORLD   : ${platCount}P · ${bridgeCount}B · ${crevasseCount}C`,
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
