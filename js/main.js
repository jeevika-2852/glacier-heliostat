/* Glacier Heliostat - Bootstrap & Entry Point (Phase 4) */

(function (global) {
  "use strict";

  const GAME_KEYS = new Set(["arrowleft", "arrowright", "arrowup", "arrowdown", " "]);
  let statusEl = null;
  let menuBtnEl = null;
  let controlsBtnEl = null;
  let pauseOverlayEl = null;
  let controlsModalEl = null;
  let outcomeOverlayEl = null;
  let gameLoop = null;
  let controlsOpen = false;

  function showOutcomeOverlay() {
    const state = global.GAME_STATE;
    const outcome = state.outcome;
    if (!outcomeOverlayEl || !outcome) {
      return;
    }

    const card = document.getElementById("outcome-card");
    const kicker = document.getElementById("outcome-kicker");
    const title = document.getElementById("outcome-title");
    const reason = document.getElementById("outcome-reason");
    const statsEl = document.getElementById("outcome-stats");
    const nextBtn = document.getElementById("outcome-next-btn");

    const isWin = outcome.kind === "victory";
    if (card) {
      card.classList.toggle("is-victory", isWin);
      card.classList.toggle("is-failure", !isWin);
    }
    if (kicker) kicker.textContent = isWin ? "Solar Array Sustained" : "Expedition Failed";
    if (title) title.textContent = outcome.title;
    if (reason) reason.textContent = outcome.reason;
    if (nextBtn) {
      nextBtn.hidden = !isWin;
      if (isWin) {
        const hasNext = state.level < global.GAME_CONFIG.levels.length;
        nextBtn.textContent = hasNext ? "▶ Next Level" : "★ Play Again";
      }
    }
    if (statsEl && outcome.stats) {
      const s = outcome.stats;
      const rows = [
        ["Score / Best", `${s.score} / ${s.highScore}`],
        ["Solar Time", `${s.timeText} (${s.runSeconds.toFixed(1)}s)`],
        ["Collectors", s.collectors],
        ["Tokens", s.tokens],
        ["Lives Left", `${s.lives} / 3`],
        ["Level", `0${s.level}`],
      ];
      statsEl.innerHTML = rows
        .map(
          ([k, v]) =>
            `<div class="outcome-stat"><span class="outcome-stat-label">${k}</span><span class="outcome-stat-val">${v}</span></div>`
        )
        .join("");
    }

    outcomeOverlayEl.hidden = false;
    syncStatusIndicator();
  }

  function hideOutcomeOverlay() {
    if (outcomeOverlayEl) {
      outcomeOverlayEl.hidden = true;
    }
  }

  global.showOutcomeOverlay = showOutcomeOverlay;
  global.hideOutcomeOverlay = hideOutcomeOverlay;

  function syncStatusIndicator() {
    const state = global.GAME_STATE;

    if (statusEl) {
      const suffix =
        state.status === global.GAME_STATUS.PLAYING ? ` (LVL ${state.level})` : "";
      statusEl.textContent = `Status: ${state.status.toUpperCase()}${suffix}`;
      statusEl.classList.toggle("is-paused", state.isPaused);
    }

    if (menuBtnEl) {
      const inMenu = state.status === global.GAME_STATUS.MENU;
      menuBtnEl.hidden = inMenu;
    }

    if (pauseOverlayEl) {
      pauseOverlayEl.hidden = !state.isPaused || controlsOpen;
    }

    if (controlsModalEl) {
      controlsModalEl.hidden = !controlsOpen;
    }

    if (global.HudUI) {
      global.HudUI.sync(true);
    }
  }

  function restartCurrentLevel() {
    const state = global.GAME_STATE;
    controlsOpen = false;
    global.startLevel(state.level || 1);
    if (gameLoop) {
      gameLoop.resetClock();
    }
    if (global.MenuUI) {
      global.MenuUI.sync();
    }
    if (typeof global.showNotification === "function") {
      global.showNotification(`Level ${state.level} restarted`, 1.5);
    }
    syncStatusIndicator();
  }

  function toggleControlsModal(forceState) {
    controlsOpen = typeof forceState === "boolean" ? forceState : !controlsOpen;
    syncStatusIndicator();
  }

  function toLogicalCoords(event) {
    const canvas = global.GameRenderer.canvas;
    if (!canvas) {
      return { x: 0, y: 0 };
    }
    const rect = canvas.getBoundingClientRect();
    const { logicalWidth, logicalHeight } = global.GAME_CONFIG.canvas;
    const scaleX = rect.width ? logicalWidth / rect.width : 1;
    const scaleY = rect.height ? logicalHeight / rect.height : 1;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function update(dt) {
    const state = global.GAME_STATE;

    if (global.Environment) {
      global.Environment.update(dt);
    }

    if (global.WindSystem) {
      global.WindSystem.update(dt, state.elapsedTime);
    }

    if (global.SunSystem) {
      global.SunSystem.update(dt);
    }

    if (global.HeliostatSystem) {
      global.HeliostatSystem.update(dt, state.input);
    }

    if (global.OpticsSystem) {
      global.OpticsSystem.update(dt);
    }

    if (global.PuzzleSystem) {
      global.PuzzleSystem.update(dt);
    }

    if (global.TutorialSystem) {
      global.TutorialSystem.update(dt);
    }

    if (global.HudUI) {
      global.HudUI.update(dt);
    }

    if (global.AudioSystem) {
      global.AudioSystem.update(dt);
    }

    if (global.SnowSystem) {
      global.SnowSystem.update(
        dt,
        state.elapsedTime,
        state.screen.width,
        state.screen.height
      );
    }

    if (global.Player) {
      global.Player.update(dt, state.input, state.elapsedTime);
    }

    if (global.TokenSystem) {
      global.TokenSystem.update(dt, state.elapsedTime);
    }

    if (global.CorniceSystem) {
      global.CorniceSystem.update(dt, state.elapsedTime);
    }

    if (state.notification && state.notification.timer > 0) {
      state.notification.timer = Math.max(0, state.notification.timer - dt);
    }

    if (state.dangerFlash > 0) {
      state.dangerFlash = Math.max(0, state.dangerFlash - dt * 1.4);
    }

    if (state.status === global.GAME_STATUS.PLAYING) {
      state.runTime += dt;
    }
  }

  function render() {
    global.GameRenderer.render();
  }

  function handleKeyDown(event) {
    if (global.AudioSystem) {
      global.AudioSystem.unlock();
    }
    const key = event.key.toLowerCase();
    const state = global.GAME_STATE;

    // Prevent browser scrolling when using arrow keys or Space during play
    if (state.status === global.GAME_STATUS.PLAYING && GAME_KEYS.has(key)) {
      event.preventDefault();
    }

    state.input.keys[key] = true;

    if (event.repeat) {
      return;
    }

    if (key === "escape") {
      // 1. Close Controls overlay if open
      if (controlsOpen) {
        toggleControlsModal(false);
        return;
      }
      // 2. Exit mirror calibration first
      if (global.HeliostatSystem && global.HeliostatSystem.exitCalibration()) {
        return;
      }
      // 3. In Main Menu, go back from sub-panels
      if (state.status === global.GAME_STATUS.MENU) {
        if (global.MenuUI) {
          global.MenuUI.handleEscape();
        }
        return;
      }
      // 4. During gameplay or pause, ESC toggles Pause! (Ignore on victory/gameover screens)
      if (
        state.status === global.GAME_STATUS.VICTORY ||
        state.status === global.GAME_STATUS.GAME_OVER
      ) {
        return;
      }
      global.togglePause();
      if (global.MenuUI) {
        global.MenuUI.sync();
      }
      syncStatusIndicator();
      return;
    }

    if (key === "p") {
      controlsOpen = false;
      global.togglePause();
      if (global.MenuUI) {
        global.MenuUI.sync();
      }
      syncStatusIndicator();
      return;
    }

    if (key === "i") {
      toggleControlsModal();
      return;
    }

    // Telemetry moved from D to T / F3 so WASD (A/D) moves the explorer cleanly
    if (key === "t" || key === "f3") {
      if (key === "f3") {
        event.preventDefault();
      }
      state.showDebug = !state.showDebug;
      if (global.HudUI) {
        global.HudUI.sync(true);
      }
      return;
    }

    if (key === "r") {
      // During gameplay, pause, victory, or gameover, R instantly restarts the current level
      if (
        state.status === global.GAME_STATUS.PLAYING ||
        state.status === global.GAME_STATUS.PAUSED ||
        state.status === global.GAME_STATUS.VICTORY ||
        state.status === global.GAME_STATUS.GAME_OVER
      ) {
        restartCurrentLevel();
        return;
      }
      const wasRunning = state.isRunning;
      global.resetGameState();
      global.GAME_STATE.isRunning = wasRunning;
      if (global.Environment) {
        global.Environment.resetBridges();
        global.Environment.resetInteractables();
        global.Environment.syncToState();
      }
      if (global.SunSystem) {
        global.SunSystem.reset();
      }
      if (global.HeliostatSystem) {
        global.HeliostatSystem.reset();
      }
      if (global.OpticsSystem) {
        global.OpticsSystem.reset();
      }
      if (global.PuzzleSystem) {
        global.PuzzleSystem.reset();
      }
      if (global.TokenSystem) {
        global.TokenSystem.reset();
      }
      if (global.WindSystem) {
        global.WindSystem.reset();
      }
      if (global.CorniceSystem) {
        global.CorniceSystem.reset();
      }
      if (global.TutorialSystem) {
        global.TutorialSystem.reset();
      }
      if (global.Player) {
        global.Player.reset();
      }
      if (gameLoop) {
        gameLoop.resetClock();
      }
      if (global.MenuUI) {
        global.MenuUI.sync();
      }
      syncStatusIndicator();
      return;
    }

    if (state.status === global.GAME_STATUS.PLAYING) {
      const calibrating = global.HeliostatSystem && global.HeliostatSystem.isCalibrating();
      if (!calibrating && (key === " " || key === "arrowup" || key === "w")) {
        if (global.Player) {
          global.Player.queueJump();
        }
      } else if (key === "e") {
        if (global.Player) {
          global.Player.triggerInteract();
        }
      } else if (key === "[" && global.SunSystem) {
        global.SunSystem.stepHours(-global.GAME_CONFIG.sun.timeStepHours);
      } else if (key === "]" && global.SunSystem) {
        global.SunSystem.stepHours(global.GAME_CONFIG.sun.timeStepHours);
      } else if ((key === "-" || key === "_") && global.SunSystem) {
        global.SunSystem.adjustSpeed(-1);
      } else if ((key === "=" || key === "+") && global.SunSystem) {
        global.SunSystem.adjustSpeed(1);
      } else if (key === "g" && global.WindSystem) {
        global.WindSystem.triggerGust();
      } else if (key === "h" && global.TutorialSystem) {
        global.TutorialSystem.toggleVisible();
      } else if (key === "m" && global.AudioSystem) {
        global.AudioSystem.toggleMute();
      }
    }
  }

  function handlePointerMove(event) {
    const pt = toLogicalCoords(event);
    global.GAME_STATE.input.pointer.x = pt.x;
    global.GAME_STATE.input.pointer.y = pt.y;
    if (global.HeliostatSystem) {
      global.HeliostatSystem.handlePointerMove(pt.x, pt.y);
    }
  }

  function handlePointerDown(event) {
    if (global.AudioSystem) {
      global.AudioSystem.unlock();
    }
    if (event.button !== 0) {
      return;
    }
    const pt = toLogicalCoords(event);
    global.GAME_STATE.input.pointer.x = pt.x;
    global.GAME_STATE.input.pointer.y = pt.y;
    global.GAME_STATE.input.pointer.isDown = true;
    if (global.HeliostatSystem) {
      global.HeliostatSystem.handlePointerDown(pt.x, pt.y);
    }
  }

  function handlePointerUp() {
    global.GAME_STATE.input.pointer.isDown = false;
    if (global.HeliostatSystem) {
      global.HeliostatSystem.handlePointerUp();
    }
  }

  function handleWheel(event) {
    const pt = toLogicalCoords(event);
    if (global.HeliostatSystem && global.HeliostatSystem.handleWheel(event.deltaY, pt.x, pt.y)) {
      event.preventDefault();
    }
  }

  function handleKeyUp(event) {
    global.GAME_STATE.input.keys[event.key.toLowerCase()] = false;
  }

  function handleBlur() {
    global.GAME_STATE.input.keys = {};
  }

  function handleResize() {
    global.GameRenderer.resize();
  }

  function handleVisibilityChange() {
    if (!document.hidden && gameLoop) {
      gameLoop.resetClock();
    } else if (document.hidden) {
      global.GAME_STATE.input.keys = {};
      if (global.GAME_STATE.status === global.GAME_STATUS.PLAYING) {
        global.togglePause();
        syncStatusIndicator();
      }
    }
  }

  function init() {
    statusEl = document.getElementById("status-indicator");
    menuBtnEl = document.getElementById("footer-menu-btn");
    controlsBtnEl = document.getElementById("footer-controls-btn");
    pauseOverlayEl = document.getElementById("pause-overlay");
    controlsModalEl = document.getElementById("controls-modal");
    outcomeOverlayEl = document.getElementById("outcome-overlay");

    const outcomeNextBtn = document.getElementById("outcome-next-btn");
    const outcomeRestartBtn = document.getElementById("outcome-restart-btn");
    const outcomeMenuBtn = document.getElementById("outcome-menu-btn");

    if (outcomeNextBtn) {
      outcomeNextBtn.addEventListener("click", () => {
        const nextId =
          global.GAME_STATE.level < global.GAME_CONFIG.levels.length
            ? global.GAME_STATE.level + 1
            : 1;
        controlsOpen = false;
        global.startLevel(nextId);
        if (gameLoop) {
          gameLoop.resetClock();
        }
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        syncStatusIndicator();
      });
    }
    if (outcomeRestartBtn) {
      outcomeRestartBtn.addEventListener("click", restartCurrentLevel);
    }
    if (outcomeMenuBtn) {
      outcomeMenuBtn.addEventListener("click", () => {
        controlsOpen = false;
        global.returnToMenu("main");
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        syncStatusIndicator();
      });
    }

    if (controlsBtnEl) {
      controlsBtnEl.addEventListener("click", () => toggleControlsModal());
    }

    const pauseResumeBtn = document.getElementById("pause-resume-btn");
    const pauseRestartBtn = document.getElementById("pause-restart-btn");
    const pauseControlsBtn = document.getElementById("pause-controls-btn");
    const pauseMenuBtn = document.getElementById("pause-menu-btn");
    const controlsCloseBtn = document.getElementById("controls-close-btn");

    if (pauseResumeBtn) {
      pauseResumeBtn.addEventListener("click", () => {
        controlsOpen = false;
        global.togglePause();
        syncStatusIndicator();
      });
    }
    if (pauseRestartBtn) {
      pauseRestartBtn.addEventListener("click", restartCurrentLevel);
    }
    if (pauseControlsBtn) {
      pauseControlsBtn.addEventListener("click", () => toggleControlsModal(true));
    }
    if (pauseMenuBtn) {
      pauseMenuBtn.addEventListener("click", () => {
        controlsOpen = false;
        global.returnToMenu("main");
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        syncStatusIndicator();
      });
    }
    if (controlsCloseBtn) {
      controlsCloseBtn.addEventListener("click", () => toggleControlsModal(false));
    }

    global.GameRenderer.init(global.GAME_CONFIG.canvas.id);

    if (global.Environment) {
      global.Environment.init();
    }

    if (global.SunSystem) {
      global.SunSystem.init();
    }

    if (global.HeliostatSystem) {
      global.HeliostatSystem.init();
    }

    if (global.OpticsSystem) {
      global.OpticsSystem.init();
    }

    if (global.PuzzleSystem) {
      global.PuzzleSystem.init();
    }

    if (global.TokenSystem) {
      global.TokenSystem.init();
    }

    if (global.WindSystem) {
      global.WindSystem.init();
    }

    if (global.CorniceSystem) {
      global.CorniceSystem.init();
    }

    if (global.TutorialSystem) {
      global.TutorialSystem.init();
    }

    if (global.HudUI) {
      global.HudUI.init();
    }

    if (global.AudioSystem) {
      global.AudioSystem.init();
    }

    const puzzleNextBtn = document.getElementById("puzzle-next-btn");
    const puzzleReplayBtn = document.getElementById("puzzle-replay-btn");
    const puzzleMenuBtn = document.getElementById("puzzle-menu-btn");

    if (puzzleNextBtn) {
      puzzleNextBtn.addEventListener("click", () => {
        const nextId =
          global.GAME_STATE.level < global.GAME_CONFIG.levels.length
            ? global.GAME_STATE.level + 1
            : 1;
        global.startLevel(nextId);
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        if (global.HudUI) {
        global.HudUI.sync(true);
      }
      syncStatusIndicator();
      });
    }
    if (puzzleReplayBtn) {
      puzzleReplayBtn.addEventListener("click", () => {
        global.startLevel(global.GAME_STATE.level);
        if (global.HudUI) {
        global.HudUI.sync(true);
      }
      syncStatusIndicator();
      });
    }
    if (puzzleMenuBtn) {
      puzzleMenuBtn.addEventListener("click", () => {
        global.returnToMenu("levels");
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        if (global.HudUI) {
        global.HudUI.sync(true);
      }
      syncStatusIndicator();
      });
    }

    if (global.Player) {
      global.Player.init();
    }

    if (global.SnowSystem) {
      global.SnowSystem.init(
        global.GAME_STATE.screen.width,
        global.GAME_STATE.screen.height
      );
    }

    if (global.MenuUI) {
      global.MenuUI.init({
        onStateChange: syncStatusIndicator,
      });
    }

    if (menuBtnEl) {
      menuBtnEl.addEventListener("click", () => {
        controlsOpen = false;
        global.returnToMenu("main");
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        syncStatusIndicator();
      });
    }

    gameLoop = global.createGameLoop({ update, render });
    global.GAME_LOOP = gameLoop;

    global.addEventListener("resize", handleResize);
    global.addEventListener("keydown", handleKeyDown);
    global.addEventListener("keyup", handleKeyUp);
    global.addEventListener("pointerup", handlePointerUp);
    global.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const canvas = global.GameRenderer.canvas;
    if (canvas) {
      canvas.addEventListener("pointermove", handlePointerMove);
      canvas.addEventListener("pointerdown", handlePointerDown);
      canvas.addEventListener("wheel", handleWheel, { passive: false });
      canvas.addEventListener("pointerleave", handlePointerUp);
    }

    syncStatusIndicator();
    gameLoop.start();

    console.info(
      `[Glacier Heliostat] Phase ${global.GAME_CONFIG.phase} initialized ` +
        `(${global.GAME_STATE.screen.width}x${global.GAME_STATE.screen.height} @${global.GAME_STATE.screen.dpr}x).`
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
