/* Glacier Heliostat - Global Configuration (Phase 1) */

(function (global) {
  "use strict";

  global.GAME_CONFIG = Object.freeze({
    title: "Glacier Heliostat",
    phase: 1,
    phaseName: "Game Initialization",

    // Logical canvas coordinate space (scales cleanly to any screen size)
    canvas: Object.freeze({
      id: "game-canvas",
      logicalWidth: 1280,
      logicalHeight: 720,
      aspectRatio: 16 / 9,
      maxDpr: 2,
    }),

    // Timing rules for the requestAnimationFrame loop
    loop: Object.freeze({
      targetFps: 60,
      maxDeltaTime: 0.05, // Clamps dt (50 ms) to keep simulation stable
      fpsSmoothing: 0.9,
    }),

    // Core glacial palette shared across rendering phases
    colors: Object.freeze({
      skyTop: "#081726",
      skyMid: "#10324f",
      skyHorizon: "#2a6988",
      sunCore: "#fff4cf",
      sunGlow: "rgba(255, 207, 107, 0.32)",
      sunRing: "rgba(255, 224, 148, 0.18)",
      glacierFar: "#1a4a69",
      glacierMid: "#143c57",
      glacierNear: "#0f2d44",
      iceSurfaceTop: "#bfeaff",
      iceSurfaceBottom: "#1b4a66",
      horizonLine: "rgba(217, 244, 255, 0.45)",
      gridLine: "rgba(154, 226, 255, 0.08)",
      textPrimary: "#ebf8ff",
      textMuted: "#9dc6da",
      accentCyan: "#67d8f0",
      accentGold: "#ffcf6b",
      panelBg: "rgba(6, 17, 28, 0.62)",
      panelBorder: "rgba(145, 224, 245, 0.28)",
    }),

    // Initial diagnostic overlay visibility
    debug: Object.freeze({
      showByDefault: true,
    }),
  });
})(window);
