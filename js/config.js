/* Glacier Heliostat - Global Configuration (Phase 8) */

(function (global) {
  "use strict";

  global.GAME_CONFIG = Object.freeze({
    title: "Glacier Heliostat",
    phase: 15,
    phaseName: "Level 2: High-Pressure Finale",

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

    // Simulated 12-hour solar day (6:00 AM -> 6:00 PM)
    sun: Object.freeze({
      startHour: 6,
      endHour: 18,
      dayDurationSeconds: 120, // 2 real minutes per 12-hour cycle at 1x speed
      loopDay: true,
      arcCenterX: 640,
      arcRadiusX: 528,
      horizonY: 368,
      arcHeight: 280, // Peaks at y = 88 at 12:00 PM noon
      targetCenterX: 640,
      targetCenterY: 492,
      defaultSpeed: 1,
      minSpeed: 0,
      maxSpeed: 8,
      timeStepHours: 0.5, // [ / ] jump ±30 simulated minutes
    }),

    // 2D sunlight reflection & moving collector optics configuration
    optics: Object.freeze({
      maxBounces: 4,
      beamAttenuation: 0.88,
      mirrorHitRadius: 24,
      collectorHitRadius: 24,
      collectorApertureHalfW: 22,
      chargeRate: 0.56, // per second at full aligned intensity
      decayRate: 0.14,
      collectorPoints: 150,
      movingCollectorPoints: 200,
    }),

    // Explorer character physics & dimensions
    player: Object.freeze({
      width: 28,
      height: 50,
      spawnX: 140,
      spawnY: 472, // Feet rest cleanly at west-terrace y = 522
      maxSpeed: 295,
      accelGround: 2400,
      decelGround: 2100,
      accelAir: 1550,
      decelAir: 420,
      gravity: 1650,
      jumpVelocity: -750, // ~170px max jump height (reaches every elevated ledge)
      maxFallSpeed: 980,
      crevasseGravityMultiplier: 1.25,
      coyoteTime: 0.11,
      jumpBufferTime: 0.11,
      interactRadius: 68,
      respawnY: 775,
    }),

    // Heliostat mirror gimbal configuration (horizontal azimuth + vertical elevation)
    heliostats: Object.freeze({
      interactRadius: 76,
      hitRadius: 42,
      mountHeight: 46,
      mirrorLength: 54,
      mirrorThickness: 8,
      minAzimuth: -75,
      maxAzimuth: 75,
      minElevation: -15,
      maxElevation: 85,
      rotateSpeed: 76, // degrees per second via keyboard
      wheelStep: 3, // degrees per mouse wheel notch
      smoothing: 14, // interpolation factor for crisp gimbal motion
    }),

    // Surface traction profiles (Phase 5 icy platform feel)
    surfaces: Object.freeze({
      snow: Object.freeze({ label: "SNOW", accelMult: 1.0, decelMult: 1.0, maxSpeedMult: 1.0 }),
      ice: Object.freeze({ label: "ICE", accelMult: 0.58, decelMult: 0.24, maxSpeedMult: 1.12 }),
      bridge: Object.freeze({ label: "BRIDGE", accelMult: 0.85, decelMult: 0.65, maxSpeedMult: 1.02 }),
    }),

    // Shearing snow cornice hazard configuration (Phase 13)
    cornices: Object.freeze({
      retractedDuration: 2.2,
      warningDuration: 1.05,
      extendDuration: 0.42,
      extendedDuration: 1.15,
      retractDuration: 0.65,
      maxExtendWidth: 68,
      height: 22,
      hitCooldown: 1.15,
      knockbackX: 250,
      knockbackY: -260,
    }),

    // Periodic alpine wind gust cycle configuration (Phase 12)
    wind: Object.freeze({
      calmDuration: 4.5,
      warningDuration: 2.0,
      gustDuration: 3.4,
      subsideDuration: 1.5,
      calmBaseAccel: 18,
      peakGustAccel: 240, // Strong enough to slide exposed tokens briskly across ice
      playerGustFactor: 0.22, // Subtle sideways push on explorer during gusts
      shieldDistanceX: 54, // Standing upwind shields nearby tokens from 80% of wind
      shieldDistanceY: 36,
      maxWindKmh: 78,
      ribbonCount: 16,
      eddyCount: 12,
      gustSurviveBonus: 50,
    }),

    // Lightweight energy token physics & wind hazard sensitivity
    tokens: Object.freeze({
      width: 18,
      height: 22,
      gravity: 1180,
      maxFallSpeed: 760,
      crevasseGravityMultiplier: 1.2,
      bounce: 0.28,
      pushStrength: 1.08,
      windBaseAccel: 42, // subtle alpine breeze nudging lightweight tokens on ice
      windGustAccel: 96,
      windCycleSpeed: 0.45,
      secureRadius: 56,
      securePoints: 120,
      lostY: 760,
    }),

    // Fragile crevasse bridge collapse & refreeze timings
    bridges: Object.freeze({
      crackDuration: 1.15,
      brokenDuration: 3.0,
      refreezeDuration: 0.6,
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

    // Environment atmosphere settings
    environment: Object.freeze({
      crevasseMistCount: 18,
      spindriftCount: 22,
      showHitboxesInDebug: true,
    }),

    // Selectable alpine glacier levels (subtle atmosphere shifts per peak)
    levels: Object.freeze([
      Object.freeze({
        id: 1,
        name: "Tutorial Room",
        difficulty: "Easy",
        description: "Guided room: learn mirrors, beams, bridges & moving collectors.",
        elevation: "2,450 m",
        mirrors: 2,
        theme: Object.freeze({
          skyTop: "#061526",
          skyMid: "#103a5e",
          skyHorizon: "#539cb5",
          auroraA: "rgba(92, 235, 214, 0.14)",
          auroraB: "rgba(112, 198, 255, 0.12)",
          sunTint: "rgba(255, 224, 148, 0.38)",
        }),
      }),
      Object.freeze({
        id: 2,
        name: "High-Pressure Finale",
        difficulty: "Hard",
        description: "Coordinate mirrors, fast bridge shuttles, gusts, cornices & tokens.",
        elevation: "4,420 m",
        mirrors: 5,
        theme: Object.freeze({
          skyTop: "#091229",
          skyMid: "#1b2e5e",
          skyHorizon: "#756a9c",
          auroraA: "rgba(255, 198, 128, 0.16)",
          auroraB: "rgba(108, 224, 255, 0.16)",
          sunTint: "rgba(255, 212, 132, 0.44)",
        }),
      }),
      Object.freeze({
        id: 3,
        name: "Crevasse Relay",
        difficulty: "Medium",
        description: "Bridge deep blue ice fissures with angled solar relays.",
        elevation: "3,310 m",
        mirrors: 4,
        theme: Object.freeze({
          skyTop: "#061326",
          skyMid: "#103258",
          skyHorizon: "#3c80a2",
          auroraA: "rgba(82, 232, 196, 0.16)",
          auroraB: "rgba(92, 182, 255, 0.14)",
          sunTint: "rgba(255, 214, 128, 0.34)",
        }),
      }),
      Object.freeze({
        id: 4,
        name: "Aurora Spire",
        difficulty: "Medium",
        description: "Thread narrow light beams between crystalline ice towers.",
        elevation: "3,780 m",
        mirrors: 5,
        theme: Object.freeze({
          skyTop: "#051424",
          skyMid: "#0d3556",
          skyHorizon: "#367f99",
          auroraA: "rgba(94, 255, 206, 0.22)",
          auroraB: "rgba(148, 138, 255, 0.16)",
          sunTint: "rgba(255, 224, 152, 0.32)",
        }),
      }),
      Object.freeze({
        id: 5,
        name: "Whiteout Gorge",
        difficulty: "Hard",
        description: "Maintain focus as alpine gusts sweep across the canyon.",
        elevation: "4,120 m",
        mirrors: 6,
        theme: Object.freeze({
          skyTop: "#0c1e30",
          skyMid: "#244968",
          skyHorizon: "#75a6be",
          auroraA: "rgba(180, 236, 255, 0.12)",
          auroraB: "rgba(140, 200, 230, 0.12)",
          sunTint: "rgba(255, 244, 216, 0.36)",
        }),
      }),
      Object.freeze({
        id: 6,
        name: "Zenith Summit",
        difficulty: "Expert",
        description: "Ignite the high-altitude beacon from the final peak.",
        elevation: "4,680 m",
        mirrors: 8,
        theme: Object.freeze({
          skyTop: "#0a1026",
          skyMid: "#1e2e5c",
          skyHorizon: "#6d7fa8",
          auroraA: "rgba(255, 194, 132, 0.14)",
          auroraB: "rgba(116, 214, 255, 0.16)",
          sunTint: "rgba(255, 200, 118, 0.44)",
        }),
      }),
    ]),

    // Core alpine glacial palette shared across rendering phases
    colors: Object.freeze({
      skyTop: "#061526",
      skyMid: "#103a5e",
      skyHorizon: "#539cb5",
      skyGlow: "#b4e6f5",
      auroraA: "rgba(92, 235, 214, 0.14)",
      auroraB: "rgba(112, 198, 255, 0.12)",
      sunCore: "#fff9e6",
      sunGlow: "rgba(255, 218, 132, 0.38)",
      sunRing: "rgba(255, 236, 178, 0.22)",
      glacierFar: "#275d7f",
      glacierFarLight: "#69abd0",
      glacierMid: "#1a4a6b",
      glacierMidLight: "#5396bc",
      glacierNear: "#0f2f48",
      glacierNearLight: "#2e6d94",
      snowBright: "#f0faff",
      snowMid: "#cce9f7",
      snowShadow: "#8cc2dc",
      iceTop: "#c4ecfc",
      iceMid: "#4ca2c9",
      iceDeep: "#184f73",
      iceAbyss: "#04111f",
      crevasseGlow: "rgba(92, 216, 245, 0.32)",
      iceSurfaceTop: "#d7f2ff",
      iceSurfaceBottom: "#17425e",
      horizonLine: "rgba(225, 246, 255, 0.52)",
      gridLine: "rgba(154, 226, 255, 0.08)",
      textPrimary: "#effaff",
      textMuted: "#a4cddf",
      accentCyan: "#7be2f5",
      accentGold: "#ffd274",
      panelBg: "rgba(6, 17, 28, 0.68)",
      panelBorder: "rgba(165, 232, 250, 0.32)",
    }),

    // Initial diagnostic overlay visibility
    debug: Object.freeze({
      showByDefault: false,
    }),
  });
})(window);
