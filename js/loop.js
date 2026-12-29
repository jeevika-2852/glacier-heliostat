/* Glacier Heliostat - requestAnimationFrame Game Loop (Phase 1) */

(function (global) {
  "use strict";

  function createGameLoop({ update, render }) {
    let rafId = null;
    let lastTimestamp = 0;

    function tick(timestamp) {
      const state = global.GAME_STATE;
      const { maxDeltaTime, fpsSmoothing } = global.GAME_CONFIG.loop;

      if (!state.isRunning) {
        return;
      }

      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const rawDt = (timestamp - lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), maxDeltaTime);
      lastTimestamp = timestamp;

      state.deltaTime = dt;
      state.frameCount += 1;

      if (rawDt > 0) {
        const instantFps = 1 / rawDt;
        state.fps =
          state.fps === 0
            ? instantFps
            : state.fps * fpsSmoothing + instantFps * (1 - fpsSmoothing);
      }

      if (!state.isPaused) {
        state.elapsedTime += dt;
        if (typeof update === "function") {
          update(dt);
        }
      }

      if (typeof render === "function") {
        render(dt);
      }

      rafId = global.requestAnimationFrame(tick);
    }

    function start() {
      const state = global.GAME_STATE;
      if (state.isRunning) {
        return;
      }
      state.isRunning = true;
      lastTimestamp = 0;
      rafId = global.requestAnimationFrame(tick);
    }

    function stop() {
      const state = global.GAME_STATE;
      state.isRunning = false;
      if (rafId !== null) {
        global.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTimestamp = 0;
    }

    function resetClock() {
      lastTimestamp = 0;
    }

    return {
      start,
      stop,
      resetClock,
      isRunning: () => global.GAME_STATE.isRunning,
    };
  }

  global.createGameLoop = createGameLoop;
})(window);
