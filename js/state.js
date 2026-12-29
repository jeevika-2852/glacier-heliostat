/* Glacier Heliostat - Global Game State (Phase 1) */

(function (global) {
  "use strict";

  const GAME_STATUS = Object.freeze({
    BOOT: "boot",
    READY: "ready",
    PLAYING: "playing",
    PAUSED: "paused",
    GAME_OVER: "gameover",
  });

  function createInitialState() {
    const config = global.GAME_CONFIG;

    return {
      // Lifecycle & milestone metadata
      status: GAME_STATUS.READY,
      previousStatus: GAME_STATUS.BOOT,
      phase: config.phase,

      // Core gameplay counters (used by later phases)
      score: 0,
      highScore: 0,
      level: 1,
      lives: 3,
      energy: 100,

      // Timing & loop telemetry
      elapsedTime: 0,
      runTime: 0,
      deltaTime: 0,
      frameCount: 0,
      fps: 0,
      isRunning: false,
      isPaused: false,

      // Screen & rendering metrics
      screen: {
        width: config.canvas.logicalWidth,
        height: config.canvas.logicalHeight,
        displayWidth: config.canvas.logicalWidth,
        displayHeight: config.canvas.logicalHeight,
        dpr: 1,
      },

      // UI / developer flags
      showDebug: config.debug.showByDefault,

      // Input state containers (populated in upcoming phases)
      input: {
        keys: {},
        pointer: {
          x: config.canvas.logicalWidth / 2,
          y: config.canvas.logicalHeight / 2,
          isDown: false,
        },
      },

      // Entity registries reserved for future development phases
      entities: {
        sun: null,
        heliostats: [],
        mirrors: [],
        targets: [],
        particles: [],
      },
    };
  }

  function resetGameState() {
    const state = global.GAME_STATE;
    const preservedHighScore = state ? state.highScore : 0;
    const preservedScreen = state ? { ...state.screen } : null;
    const preservedDebug = state ? state.showDebug : global.GAME_CONFIG.debug.showByDefault;
    const fresh = createInitialState();

    fresh.highScore = preservedHighScore;
    fresh.showDebug = preservedDebug;
    if (preservedScreen) {
      fresh.screen = preservedScreen;
    }

    global.GAME_STATE = fresh;
    return global.GAME_STATE;
  }

  function setGameStatus(nextStatus) {
    const state = global.GAME_STATE;
    if (!state || state.status === nextStatus) {
      return;
    }
    state.previousStatus = state.status;
    state.status = nextStatus;
    state.isPaused = nextStatus === GAME_STATUS.PAUSED;
  }

  function togglePause() {
    const state = global.GAME_STATE;
    if (!state) {
      return;
    }
    if (state.isPaused) {
      const resumeTo =
        state.previousStatus === GAME_STATUS.PAUSED ? GAME_STATUS.READY : state.previousStatus;
      setGameStatus(resumeTo);
    } else {
      setGameStatus(GAME_STATUS.PAUSED);
    }
  }

  global.GAME_STATUS = GAME_STATUS;
  global.GAME_STATE = createInitialState();
  global.resetGameState = resetGameState;
  global.setGameStatus = setGameStatus;
  global.togglePause = togglePause;
})(window);
