/* Glacier Heliostat - HTML5 Canvas Renderer (Phase 4) */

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

      // Opaque 2D context skips browser alpha-compositing behind the full-bleed sky
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) {
        throw new Error("Could not acquire a 2D rendering context.");
      }

      // Graceful roundRect fallback for older browsers
      if (typeof ctx.roundRect !== "function") {
        ctx.roundRect = function (x, y, w, h, r) {
          const rad = Math.min(Array.isArray(r) ? r[0] : r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
          this.moveTo(x + rad, y);
          this.arcTo(x + w, y, x + w, y + h, rad);
          this.arcTo(x + w, y + h, x, y + h, rad);
          this.arcTo(x, y + h, x, y, rad);
          this.arcTo(x, y, x + w, y, rad);
          this.closePath();
        };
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
      const isPlaying =
        state.status === global.GAME_STATUS.PLAYING || state.status === global.GAME_STATUS.READY;

      this.clear();

      // Subtle screen shake when a shearing snow cornice slams out or hits the player
      const shake = global.CorniceSystem ? global.CorniceSystem.screenShake : 0;
      const shakeX = shake > 0 ? Math.sin(state.elapsedTime * 72) * shake * 4.5 : 0;
      const shakeY = shake > 0 ? Math.cos(state.elapsedTime * 68) * shake * 3.5 : 0;
      ctx.save();
      if (shake > 0) {
        ctx.translate(shakeX, shakeY);
      }

      // Render detailed single-screen alpine icefield environment
      if (global.Environment) {
        global.Environment.render(ctx, width, height, state);

        if (typeof global.Environment.renderInteractables === "function") {
          const nearestId = global.Player ? global.Player.nearestInteractableId : null;
          global.Environment.renderInteractables(ctx, state.elapsedTime, nearestId, isPlaying);
        }
      }

      // Render heliostat mirror mounts & solar collectors behind explorer
      if (global.HeliostatSystem) {
        global.HeliostatSystem.renderMounts(ctx, state, isPlaying);
      }

      if (global.OpticsSystem) {
        if (typeof global.OpticsSystem.renderTracks === "function") {
          global.OpticsSystem.renderTracks(ctx);
        }
        global.OpticsSystem.renderCollectors(ctx, state);
      }

      // Render additive golden sunlight reflection beams
      if (global.OpticsSystem) {
        global.OpticsSystem.renderBeams(ctx, state);
      }

      // Render shearing snow cornices along crevasse rims
      if (global.CorniceSystem) {
        global.CorniceSystem.render(ctx, state);
      }

      // Render lightweight energy tokens across platforms & icy ledges
      if (global.TokenSystem) {
        global.TokenSystem.render(ctx, state);
      }

      // Render alpine explorer character
      if (global.Player) {
        global.Player.render(ctx, state);
      }

      // Continuous parallax snowfall & dynamic wind gust ribbons
      if (global.WindSystem) {
        global.WindSystem.renderEffects(ctx, state);
      }

      if (global.SnowSystem) {
        global.SnowSystem.render(ctx);
      }

      // Crisp mirror alignment angle tags, [E] aim badges & dual-axis gauge card
      if (global.PuzzleSystem) {
        global.PuzzleSystem.renderWorldIndicators(ctx, state);
      }

      if (global.TutorialSystem) {
        global.TutorialSystem.renderWorldHighlight(ctx, state);
      }

      if (global.HeliostatSystem) {
        const promptMirrorId = global.Player ? global.Player.nearestMirrorId : null;
        global.HeliostatSystem.renderOverlays(ctx, state, isPlaying, promptMirrorId);
      }

      // Render tutorial card (bottom-center clear zone); fall back to canvas HUD only if DOM HUD is unavailable
      if (isPlaying) {
        if (state.dangerFlash > 0) {
          this.drawDangerFlash(ctx, width, height, state.dangerFlash);
        }
        const domHudActive = global.HudUI && global.HudUI.isMounted();
        if (!domHudActive) {
          this.drawLevelHudPill(ctx, width, state, colors);
          if (global.PuzzleSystem && !state.showDebug) {
            global.PuzzleSystem.renderHudPanel(ctx, state);
          }
          if (global.SunSystem) {
            global.SunSystem.renderClockHud(ctx, width);
          }
          if (global.WindSystem) {
            global.WindSystem.renderHud(ctx, width, state);
          }
        }
        if (global.TutorialSystem) {
          global.TutorialSystem.renderHud(ctx, width, height, state);
        }
        if (state.notification && state.notification.timer > 0 && state.notification.text) {
          this.drawNotificationToast(ctx, width, state.notification, colors);
        }
      }

      // Developer telemetry & collision bounds (toggle with T or F3)
      if (state.showDebug) {
        this.drawCalibrationGrid(ctx, width, height, colors);
        if (global.SunSystem) {
          global.SunSystem.renderDebugVectors(ctx);
        }
        if (global.Environment) {
          global.Environment.drawDebugBounds(ctx);
        }
        if (global.HeliostatSystem) {
          global.HeliostatSystem.drawDebugBounds(ctx);
        }
        if (global.OpticsSystem) {
          global.OpticsSystem.drawDebugBounds(ctx);
        }
        if (global.TokenSystem) {
          global.TokenSystem.drawDebugBounds(ctx);
        }
        if (global.CorniceSystem) {
          global.CorniceSystem.drawDebugBounds(ctx);
        }
        if (global.Player) {
          global.Player.drawDebugBounds(ctx);
        }
        this.drawTelemetryPanel(ctx, state, colors);
      }

      if (state.isPaused && !document.getElementById("pause-overlay")) {
        this.drawPausedOverlay(ctx, width, height, colors);
      }

      ctx.restore();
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

      const energized = global.OpticsSystem ? global.OpticsSystem.getEnergizedCount() : 0;
      const litCount = global.OpticsSystem ? global.OpticsSystem.getIlluminatedCount() : 0;
      const totalTargets = state.entities.targets ? state.entities.targets.length : 0;
      const puzzle = state.puzzle;
      const tok = state.tokensSummary;
      const tokLabel = tok && tok.total > 0 ? `  |  TOK ${tok.secured}/${tok.total}${tok.lost ? ` (-${tok.lost})` : ""}` : "";
      const label = puzzle
        ? `LVL ${level.id} · ${level.name.toUpperCase()}  |  LOCK ${puzzle.lockedCount}/${puzzle.totalRequired}${tokLabel}  |  LIVES ${state.lives}  |  SCORE ${state.score}`
        : `LVL ${level.id} · ${level.name.toUpperCase()}  |  COL ${energized}/${totalTargets}${litCount ? ` (${litCount} LIT)` : ""}${tokLabel}  |  LIVES ${state.lives}  |  SCORE ${state.score}`;
      ctx.save();
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const textWidth = ctx.measureText(label).width;
      const pillW = textWidth + 36;
      const pillH = 30;
      const x = (width - pillW) / 2;
      const y = 18;

      ctx.fillStyle = "rgba(6, 20, 35, 0.72)";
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

    drawNotificationToast(ctx, width, notification, colors) {
      const alpha = Math.min(1, notification.timer * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
      const textWidth = ctx.measureText(notification.text).width;
      const pillW = textWidth + 36;
      const pillH = 32;
      const x = (width - pillW) / 2;
      const y = 74;

      ctx.fillStyle = "rgba(7, 25, 42, 0.86)";
      ctx.strokeStyle = "rgba(255, 210, 116, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, pillW, pillH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = colors.accentGold;
      ctx.fillText(notification.text, width / 2, y + pillH / 2 + 0.5);
      ctx.restore();
    },

    drawDangerFlash(ctx, width, height, amount) {
      const alpha = Math.min(0.42, amount * 0.42);
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        height * 0.25,
        width / 2,
        height / 2,
        width * 0.62
      );
      grad.addColorStop(0, "rgba(255, 86, 86, 0)");
      grad.addColorStop(1, `rgba(255, 86, 86, ${alpha})`);
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    },

    drawTelemetryPanel(ctx, state, colors) {
      const x = 20;
      const y = 20;
      const panelW = 312;
      const panelH = 286;

      const world = state.entities.world;
      const p = state.entities.player;
      const sun = state.entities.sun;
      const tok = state.tokensSummary;
      const mirrorCount = state.entities.mirrors ? state.entities.mirrors.length : 0;
      const beamCount = global.OpticsSystem ? global.OpticsSystem.reflectedBeams.length : 0;
      const energized = global.OpticsSystem ? global.OpticsSystem.getEnergizedCount() : 0;
      const platCount = world
        ? world.groundBlocks.length + world.platforms.length + (world.ledges ? world.ledges.length : 0)
        : 0;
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
        `STATE   : ${state.status.toUpperCase()}  LVL ${state.level}`,
        `FPS     : ${state.fps.toFixed(1)}  (dt ${(state.deltaTime * 1000).toFixed(1)} ms)`,
        `WORLD   : ${platCount}P · ${bridgeCount}B · ${crevasseCount}C · ${mirrorCount}M`,
        p
          ? `PLAYER  : (${Math.round(p.x)}, ${Math.round(p.y)}) ${p.animState.toUpperCase()}`
          : "PLAYER  : --",
        p
          ? `VEL     : (${Math.round(p.vx)}, ${Math.round(p.vy)})`
          : "VEL     : --",
        p
          ? `GROUND  : ${p.groundType} [${p.surfaceType}]`
          : "GROUND  : --",
        p
          ? `CREV    : ${p.inCrevasse ? "FALLING!" : "safe"}  (falls ${state.crevasseFalls})`
          : "CREV    : --",
        global.HeliostatSystem && global.HeliostatSystem.activeMirrorId
          ? `MIRROR  : CAL ${global.HeliostatSystem.activeMirrorId}`
          : "MIRROR  : hover/drag or E",
        sun
          ? `SUN     : ${sun.formattedTime}  EL ${Math.round(sun.elevationDeg)}°  RAY ${Math.round(sun.rayAngleDeg)}°`
          : "SUN     : --",
        `OPTICS  : ${beamCount} beams · ${energized}/${state.entities.targets.length} collectors`,
        tok
          ? `TOKENS  : ${tok.secured} secured · ${tok.lost} lost · wind ${tok.wind}`
          : "TOKENS  : --",
        state.wind
          ? `WIND    : ${state.wind.phase.toUpperCase()} ${state.wind.speedKmh}km/h ${state.wind.direction > 0 ? "→" : "←"}`
          : "WIND    : --",
        `LIVES   : ${state.lives}   SCORE: ${state.score}`,
        `CANVAS  : ${state.screen.width}x${state.screen.height} @${state.screen.dpr}x`,
      ];

      ctx.fillStyle = colors.accentCyan;
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + 14, y + 14 + idx * 19);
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
