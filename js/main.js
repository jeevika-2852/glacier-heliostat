/* Glacier Heliostat - Bootstrap & Entry Point (Phase 3) */

(function (global) {
  "use strict";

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

    if (state.status === global.GAME_STATUS.PLAYING) {
      state.runTime += dt;
    }
    // Future phases register physics, solar beam optics, mirror controls, and entities here.
  }

  function render() {
    global.GameRenderer.render();
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    const state = global.GAME_STATE;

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
    } else if (key === "d") {
      state.showDebug = !state.showDebug;
    } else if (key === "r") {
      const wasRunning = state.isRunning;
      global.resetGameState();
      global.GAME_STATE.isRunning = wasRunning;
      if (global.Environment) {
        global.Environment.syncToState();
      }
      if (gameLoop) {
        gameLoop.resetClock();
      }
      if (global.MenuUI) {
        global.MenuUI.sync();
      }
      syncStatusIndicator();
    }
  }

  function handleKeyUp(event) {
    global.GAME_STATE.input.keys[event.key.toLowerCase()] = false;
  }

  function handleResize() {
    global.GameRenderer.resize();
  }

  function handleVisibilityChange() {
    if (!document.hidden && gameLoop) {
      gameLoop.resetClock();
    }
  }

  function init() {
    statusEl = document.getElementById("status-indicator");
    menuBtnEl = document.getElementById("footer-menu-btn");

    global.GameRenderer.init(global.GAME_CONFIG.canvas.id);

    if (global.Environment) {
      global.Environment.init();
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
