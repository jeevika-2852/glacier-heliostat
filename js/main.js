/* Glacier Heliostat - Bootstrap & Entry Point (Phase 1) */

(function (global) {
  "use strict";

  let statusEl = null;
  let gameLoop = null;

  function syncStatusIndicator() {
    if (!statusEl) {
      return;
    }
    const state = global.GAME_STATE;
    statusEl.textContent = `Status: ${state.status.toUpperCase()}`;
    statusEl.classList.toggle("is-paused", state.isPaused);
  }

  function update(dt) {
    const state = global.GAME_STATE;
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

    if (key === "p") {
      global.togglePause();
      syncStatusIndicator();
    } else if (key === "d") {
      state.showDebug = !state.showDebug;
    } else if (key === "r") {
      const wasRunning = state.isRunning;
      global.resetGameState();
      global.GAME_STATE.isRunning = wasRunning;
      if (gameLoop) {
        gameLoop.resetClock();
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

    global.GameRenderer.init(global.GAME_CONFIG.canvas.id);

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
