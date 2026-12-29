/* Glacier Heliostat - Bootstrap & Entry Point (Phase 4) */

(function (global) {
  "use strict";

  const GAME_KEYS = new Set(["arrowleft", "arrowright", "arrowup", "arrowdown", " "]);
  let statusEl = null;
  let menuBtnEl = null;
  let gameLoop = null;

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
      // Exit mirror calibration first before returning to Main Menu
      if (global.HeliostatSystem && global.HeliostatSystem.exitCalibration()) {
        return;
      }
      if (global.MenuUI) {
        global.MenuUI.handleEscape();
      }
      return;
    }

    if (key === "p") {
      global.togglePause();
      if (global.MenuUI) {
        global.MenuUI.sync();
      }
      if (global.HudUI) {
        global.HudUI.sync(true);
      }
      syncStatusIndicator();
      return;
    }

    // Telemetry moved from D to T / F3 so WASD (A/D) moves the explorer cleanly
    if (key === "t" || key === "f3") {
      if (key === "f3") {
        event.preventDefault();
      }
      state.showDebug = !state.showDebug;
      return;
    }

    if (key === "r") {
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
      if (global.HudUI) {
        global.HudUI.sync(true);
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
    }
  }

  function init() {
    statusEl = document.getElementById("status-indicator");
    menuBtnEl = document.getElementById("footer-menu-btn");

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
        global.returnToMenu("main");
        if (global.MenuUI) {
          global.MenuUI.sync();
        }
        if (global.HudUI) {
        global.HudUI.sync(true);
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
