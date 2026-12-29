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

  function update(dt) {
    const state = global.GAME_STATE;

    if (global.Environment) {
      global.Environment.update(dt);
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
      if (key === " " || key === "arrowup" || key === "w") {
        if (global.Player) {
          global.Player.queueJump();
        }
      } else if (key === "e") {
        if (global.Player) {
          global.Player.triggerInteract();
        }
      }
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
        syncStatusIndicator();
      });
    }

    gameLoop = global.createGameLoop({ update, render });
    global.GAME_LOOP = gameLoop;

    global.addEventListener("resize", handleResize);
    global.addEventListener("keydown", handleKeyDown);
    global.addEventListener("keyup", handleKeyUp);
    global.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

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
