/* Glacier Heliostat - Global Game State (Phase 5) */

(function (global) {
  "use strict";

  const GAME_STATUS = Object.freeze({
    BOOT: "boot",
    MENU: "menu",
    READY: "ready",
    PLAYING: "playing",
    PAUSED: "paused",
    VICTORY: "victory",
    GAME_OVER: "gameover",
  });

  const STORAGE_KEY = "glacier_heliostat_progress_v1";

  function loadProgress() {
    try {
      if (!global.localStorage) {
        return { highScore: 0, completedLevels: [] };
      }
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { highScore: 0, completedLevels: [] };
      }
      const parsed = JSON.parse(raw);
      return {
        highScore: Number.isFinite(parsed.highScore) ? parsed.highScore : 0,
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      };
    } catch (_err) {
      return { highScore: 0, completedLevels: [] };
    }
  }

  function saveProgress(state) {
    try {
      if (!global.localStorage || !state) {
        return;
      }
      global.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          highScore: state.highScore || 0,
          completedLevels: state.completedLevels || [],
        })
      );
    } catch (_err) {
      // Ignore storage quota or restricted file:// privacy modes cleanly.
    }
  }

  function createInitialState() {
    const config = global.GAME_CONFIG;
    const saved = loadProgress();

    return {
      // Lifecycle & milestone metadata
      status: GAME_STATUS.MENU,
      previousStatus: GAME_STATUS.BOOT,
      phase: config.phase,
      menuPanel: "main", // "main" | "levels" | "instructions" | "exit"
      exitConfirmed: false,

      // Core gameplay counters
      score: 0,
      highScore: saved.highScore,
      completedLevels: saved.completedLevels.slice(),
      level: 1,
      selectedLevel: 1,
      lives: 3,
      crevasseFalls: 0,
      energy: 100,

      // Track-driven puzzle progression snapshot
      puzzle: null,

      // Level 1 guided tutorial room snapshot (Phase 14)
      tutorial: null,

      // Wind gust state snapshot (Phase 12)
      wind: {
        phase: "calm",
        direction: 1,
        nextDirection: -1,
        strength: 0,
        accel: 0,
        speedKmh: 0,
        gustCount: 0,
        countdown: 0,
      },

      // Transient world message toast
      notification: {
        text: "",
        timer: 0,
      },

      // Screen danger vignette pulse (on crevasse fall)
      dangerFlash: 0,

      // End-of-level outcome snapshot (Phase 19)
      outcome: null,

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

      // Input state containers
      input: {
        keys: {},
        pointer: {
          x: config.canvas.logicalWidth / 2,
          y: config.canvas.logicalHeight / 2,
          isDown: false,
        },
      },

      // Entity & world registries
      entities: {
        player: null,
        sun: null,
        heliostats: [],
        mirrors: [],
        targets: [],
        tokens: [],
        cornices: [],
        interactables: [],
        particles: [],
        snowflakes: [],
        world: null,
      },
      tokensSummary: {
        total: 0,
        secured: 0,
        lost: 0,
        alive: 0,
        wind: 0,
      },
    };
  }

  function resetGameState() {
    const state = global.GAME_STATE;
    const preservedHighScore = state ? state.highScore : 0;
    const preservedCompleted = state && Array.isArray(state.completedLevels) ? state.completedLevels.slice() : [];
    const preservedScreen = state ? { ...state.screen } : null;
    const preservedDebug = state ? state.showDebug : global.GAME_CONFIG.debug.showByDefault;
    const preservedSnow = state ? state.entities.snowflakes : [];
    const preservedWorld = state ? state.entities.world : null;
    const fresh = createInitialState();

    fresh.highScore = Math.max(fresh.highScore, preservedHighScore);
    fresh.completedLevels = preservedCompleted;
    fresh.showDebug = preservedDebug;
    fresh.entities.snowflakes = preservedSnow;
    fresh.entities.world = preservedWorld;
    if (preservedScreen) {
      fresh.screen = preservedScreen;
    }

    global.GAME_STATE = fresh;
    return global.GAME_STATE;
  }

  function showNotification(text, duration) {
    const state = global.GAME_STATE;
    if (!state) {
      return;
    }
    state.notification.text = text;
    state.notification.timer = typeof duration === "number" ? duration : 2.6;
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
        state.previousStatus === GAME_STATUS.PAUSED ? GAME_STATUS.MENU : state.previousStatus;
      setGameStatus(resumeTo);
    } else {
      setGameStatus(GAME_STATUS.PAUSED);
    }
  }

  function selectLevel(levelId) {
    const state = global.GAME_STATE;
    const exists = global.GAME_CONFIG.levels.some((lvl) => lvl.id === levelId);
    if (!state || !exists) {
      return;
    }
    state.selectedLevel = levelId;
    state.level = levelId;
  }

  function triggerVictory(reason) {
    const state = global.GAME_STATE;
    if (!state || state.status === GAME_STATUS.VICTORY || state.status === GAME_STATUS.GAME_OVER) {
      return;
    }
    const level =
      global.GAME_CONFIG.levels.find((l) => l.id === state.level) ||
      global.GAME_CONFIG.levels[0];
    const ps = global.PuzzleSystem;
    const ts = global.TokenSystem;
    const sun = state.entities.sun;

    if (!Array.isArray(state.completedLevels)) {
      state.completedLevels = [];
    }
    if (!state.completedLevels.includes(level.id)) {
      state.completedLevels.push(level.id);
    }
    if (state.score > state.highScore) {
      state.highScore = state.score;
    }
    saveProgress(state);

    state.outcome = {
      kind: "victory",
      title: `${level.name} Complete!`,
      reason: reason || "All moving collectors illuminated and critical tokens protected.",
      stats: {
        level: level.id,
        score: state.score,
        highScore: state.highScore,
        timeText: sun ? sun.formattedTime : "06:00 PM",
        runSeconds: state.runTime,
        lives: state.lives,
        collectors: ps ? `${ps.definition.requiredIds.filter((id) => ps.locks[id] && ps.locks[id].locked).length}/${ps.definition.requiredIds.length}` : "--",
        tokens: ts ? `${ts.getSecuredCount()}/${ts.tokens.length} safe (${ts.getLostCount()} lost)` : "--",
      },
    };
    state.isPaused = false;
    setGameStatus(GAME_STATUS.VICTORY);
    if (global.AudioSystem && typeof global.AudioSystem.playPuzzleSolved === "function") {
      global.AudioSystem.playPuzzleSolved();
    }
    if (typeof global.showOutcomeOverlay === "function") {
      global.showOutcomeOverlay();
    }
  }

  function triggerFailure(reason, title) {
    const state = global.GAME_STATE;
    if (!state || state.status === GAME_STATUS.VICTORY || state.status === GAME_STATUS.GAME_OVER) {
      return;
    }
    const level =
      global.GAME_CONFIG.levels.find((l) => l.id === state.level) ||
      global.GAME_CONFIG.levels[0];
    const ps = global.PuzzleSystem;
    const ts = global.TokenSystem;
    const sun = state.entities.sun;

    state.dangerFlash = 1.0;
    if (state.score > state.highScore) {
      state.highScore = state.score;
    }
    saveProgress(state);
    state.outcome = {
      kind: "failure",
      title: title || `${level.name} Failed`,
      reason: reason || "The expedition could not sustain the heliostat array.",
      stats: {
        level: level.id,
        score: state.score,
        highScore: state.highScore,
        timeText: sun ? sun.formattedTime : "--",
        runSeconds: state.runTime,
        lives: state.lives,
        collectors: ps ? `${ps.definition.requiredIds.filter((id) => ps.locks[id] && ps.locks[id].locked).length}/${ps.definition.requiredIds.length}` : "--",
        tokens: ts ? `${ts.getSecuredCount()}/${ts.tokens.length} safe (${ts.getLostCount()} lost)` : "--",
      },
    };
    state.isPaused = false;
    setGameStatus(GAME_STATUS.GAME_OVER);
    if (global.AudioSystem && typeof global.AudioSystem.playGameOver === "function") {
      global.AudioSystem.playGameOver();
    }
    if (typeof global.showOutcomeOverlay === "function") {
      global.showOutcomeOverlay();
    }
  }

  function startLevel(levelId) {
    const state = global.GAME_STATE;
    if (!state) {
      return;
    }
    if (typeof levelId === "number") {
      selectLevel(levelId);
    } else {
      state.level = state.selectedLevel;
    }
    state.runTime = 0;
    state.score = 0;
    state.lives = 3;
    state.crevasseFalls = 0;
    state.energy = 100;
    state.dangerFlash = 0;
    state.outcome = null;
    state.exitConfirmed = false;
    state.menuPanel = "main";
    state.notification.text = "";
    state.notification.timer = 0;
    state.input.keys = {};
    state.input.pointer.isDown = false;
    if (global.Environment) {
      if (typeof global.Environment.resetInteractables === "function") {
        global.Environment.resetInteractables();
      }
      if (typeof global.Environment.resetBridges === "function") {
        global.Environment.resetBridges();
      }
    }
    if (global.SunSystem && typeof global.SunSystem.reset === "function") {
      global.SunSystem.reset();
    }
    if (global.HeliostatSystem && typeof global.HeliostatSystem.reset === "function") {
      global.HeliostatSystem.reset();
    }
    if (global.OpticsSystem && typeof global.OpticsSystem.reset === "function") {
      global.OpticsSystem.reset();
    }
    if (global.PuzzleSystem && typeof global.PuzzleSystem.loadLevel === "function") {
      global.PuzzleSystem.loadLevel(state.level);
    }
    if (global.TokenSystem && typeof global.TokenSystem.reset === "function") {
      global.TokenSystem.reset();
    }
    if (global.WindSystem && typeof global.WindSystem.reset === "function") {
      global.WindSystem.reset();
    }
    if (global.CorniceSystem && typeof global.CorniceSystem.reset === "function") {
      global.CorniceSystem.reset();
    }
    if (global.TutorialSystem && typeof global.TutorialSystem.configureForLevel === "function") {
      global.TutorialSystem.configureForLevel(state.level);
    }
    if (global.Player && typeof global.Player.reset === "function") {
      global.Player.reset();
    }
    if (typeof global.hideOutcomeOverlay === "function") {
      global.hideOutcomeOverlay();
    }
    setGameStatus(GAME_STATUS.PLAYING);
  }

  function returnToMenu(panel) {
    const state = global.GAME_STATE;
    if (!state) {
      return;
    }
    state.exitConfirmed = false;
    state.menuPanel = panel || "main";
    state.notification.text = "";
    state.notification.timer = 0;
    state.dangerFlash = 0;
    state.outcome = null;
    if (global.PuzzleSystem && typeof global.PuzzleSystem.hideSolvedBanner === "function") {
      global.PuzzleSystem.hideSolvedBanner();
    }
    if (typeof global.hideOutcomeOverlay === "function") {
      global.hideOutcomeOverlay();
    }
    setGameStatus(GAME_STATUS.MENU);
  }

  global.GAME_STATUS = GAME_STATUS;
  global.GAME_STATE = createInitialState();
  global.resetGameState = resetGameState;
  global.showNotification = showNotification;
  global.setGameStatus = setGameStatus;
  global.togglePause = togglePause;
  global.selectLevel = selectLevel;
  global.triggerVictory = triggerVictory;
  global.triggerFailure = triggerFailure;
  global.startLevel = startLevel;
  global.returnToMenu = returnToMenu;
})(window);
