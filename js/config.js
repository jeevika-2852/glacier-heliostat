/* Glacier Heliostat - Global Configuration (Phase 2) */

(function (global) {
  "use strict";

  global.GAME_CONFIG = Object.freeze({
    title: "Glacier Heliostat",
    phase: 2,
    phaseName: "Main Menu",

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

    // Parallax snowfall atmosphere settings
    snow: Object.freeze({
      count: 115,
      minRadius: 1.0,
      maxRadius: 3.4,
      minSpeed: 18,
      maxSpeed: 68,
      windBase: 14,
      windGust: 12,
    }),

    // Selectable alpine glacier levels (scaffolding for later gameplay phases)
    levels: Object.freeze([
      Object.freeze({
        id: 1,
        name: "Sunbreak Ridge",
        difficulty: "Easy",
        description: "First beam alignment across a calm sunlit saddle.",
        elevation: "2,450 m",
        mirrors: 2,
      }),
      Object.freeze({
        id: 2,
        name: "Frostmirror Basin",
        difficulty: "Easy",
        description: "Bounce twin rays above a frozen glacial amphitheater.",
        elevation: "2,890 m",
        mirrors: 3,
      }),
      Object.freeze({
        id: 3,
        name: "Crevasse Relay",
        difficulty: "Medium",
        description: "Bridge deep blue ice fissures with angled solar relays.",
        elevation: "3,310 m",
        mirrors: 4,
      }),
      Object.freeze({
        id: 4,
        name: "Aurora Spire",
        difficulty: "Medium",
        description: "Thread narrow light beams between crystalline ice towers.",
        elevation: "3,780 m",
        mirrors: 5,
      }),
      Object.freeze({
        id: 5,
        name: "Whiteout Gorge",
        difficulty: "Hard",
        description: "Maintain focus as alpine gusts sweep across the canyon.",
        elevation: "4,120 m",
        mirrors: 6,
      }),
      Object.freeze({
        id: 6,
        name: "Zenith Summit",
        difficulty: "Expert",
        description: "Ignite the high-altitude beacon from the final peak.",
        elevation: "4,680 m",
        mirrors: 8,
      }),
    ]),

    // Core alpine glacial palette shared across rendering phases
    colors: Object.freeze({
      skyTop: "#061526",
      skyMid: "#0f3252",
      skyHorizon: "#4b8ea8",
      skyGlow: "#a9e0f0",
      auroraA: "rgba(92, 235, 214, 0.14)",
      auroraB: "rgba(112, 198, 255, 0.12)",
      sunCore: "#fff8df",
      sunGlow: "rgba(255, 214, 125, 0.36)",
      sunRing: "rgba(255, 232, 168, 0.2)",
      glacierFar: "#275d7f",
      glacierFarLight: "#5c9ec0",
      glacierMid: "#194563",
      glacierMidLight: "#4c8fb5",
      glacierNear: "#0f2f48",
      glacierNearLight: "#2e6d94",
      iceSurfaceTop: "#d7f2ff",
      iceSurfaceBottom: "#17425e",
      horizonLine: "rgba(225, 246, 255, 0.52)",
      gridLine: "rgba(154, 226, 255, 0.08)",
      textPrimary: "#effaff",
      textMuted: "#a4cddf",
      accentCyan: "#7be2f5",
      accentGold: "#ffd274",
      panelBg: "rgba(6, 17, 28, 0.66)",
      panelBorder: "rgba(165, 232, 250, 0.3)",
    }),

    // Initial diagnostic overlay visibility
    debug: Object.freeze({
      showByDefault: false,
    }),
  });
})(window);
