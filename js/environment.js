/* Glacier Heliostat - Detailed Single-Screen Alpine Icefield Environment (Phase 3) */

(function (global) {
  "use strict";

  // Deterministic starfield so stars twinkle smoothly without flickering on resize
  const STARS = Array.from({ length: 68 }, (_, i) => {
    const seedA = Math.sin(i * 12.9898) * 43758.5453;
    const seedB = Math.sin(i * 78.233) * 24634.6345;
    const seedC = Math.sin(i * 41.719) * 19384.2211;
    return {
      nx: seedA - Math.floor(seedA),
      ny: (seedB - Math.floor(seedB)) * 0.44,
      size: 0.7 + (seedC - Math.floor(seedC)) * 1.45,
      phase: i * 0.73,
      speed: 1.0 + (i % 5) * 0.35,
    };
  });

  // Single-screen 1280x720 world layout (exposed for collision/gameplay in later phases)
  const WORLD_DATA = Object.freeze({
    sunPos: Object.freeze({ x: 640, y: 146 }),

    // Solid main icefield deck blocks separated by two deep crevasses
    groundBlocks: Object.freeze([
      Object.freeze({
        id: "west-terrace",
        kind: "ground",
        surface: "snow",
        solidSides: true,
        x: 0,
        y: 522,
        w: 344,
        h: 198,
        snowDepth: 16,
      }),
      Object.freeze({
        id: "central-island",
        kind: "ground",
        surface: "snow",
        solidSides: true,
        x: 486,
        y: 508,
        w: 308,
        h: 212,
        snowDepth: 18,
      }),
      Object.freeze({
        id: "east-ridge",
        kind: "ground",
        surface: "snow",
        solidSides: true,
        x: 938,
        y: 522,
        w: 342,
        h: 198,
        snowDepth: 16,
      }),
    ]),

    // Elevated frozen platforms sculpted from glacial ice & snow caps
    platforms: Object.freeze([
      Object.freeze({
        id: "left-overlook",
        kind: "platform",
        surface: "snow",
        solidSides: false,
        x: 68,
        y: 394,
        w: 236,
        h: 40,
        snowDepth: 13,
        icicles: [22, 54, 96, 134, 178, 210],
      }),
      Object.freeze({
        id: "center-step",
        kind: "platform",
        surface: "snow",
        solidSides: false,
        x: 556,
        y: 416,
        w: 168,
        h: 34,
        snowDepth: 12,
        icicles: [20, 56, 98, 136],
      }),
      Object.freeze({
        id: "right-plateau",
        kind: "platform",
        surface: "snow",
        solidSides: false,
        x: 966,
        y: 374,
        w: 244,
        h: 44,
        snowDepth: 14,
        icicles: [24, 62, 108, 152, 192, 222],
      }),
    ]),

    // Narrow slick icy ledges (low-friction traversal & high-road routes)
    ledges: Object.freeze([
      Object.freeze({
        id: "west-narrow-ledge",
        kind: "ledge",
        surface: "ice",
        solidSides: false,
        x: 348,
        y: 448,
        w: 86,
        h: 18,
        icicles: [16, 44, 70],
      }),
      Object.freeze({
        id: "mid-west-step",
        kind: "ledge",
        surface: "ice",
        solidSides: false,
        x: 458,
        y: 368,
        w: 78,
        h: 16,
        icicles: [18, 42, 62],
      }),
      Object.freeze({
        id: "east-narrow-ledge",
        kind: "ledge",
        surface: "ice",
        solidSides: false,
        x: 816,
        y: 434,
        w: 84,
        h: 18,
        icicles: [16, 42, 68],
      }),
    ]),

    // Deep glacial crevasses cutting cleanly between ground blocks
    crevasses: Object.freeze([
      Object.freeze({ id: "west-crevasse", x: 344, topY: 522, w: 142, bottomY: 720 }),
      Object.freeze({ id: "east-crevasse", x: 794, topY: 522, w: 144, bottomY: 720 }),
    ]),

    // Ice bridge definitions (west = fragile collapsing arch; east = floating gap span)
    bridgeDefs: Object.freeze([
      Object.freeze({
        id: "west-arch-bridge",
        type: "arch",
        surface: "bridge",
        fragile: true,
        edgePad: 2,
        x1: 334,
        y1: 522,
        x2: 496,
        y2: 508,
        archDrop: 22,
        thickness: 20,
      }),
      Object.freeze({
        id: "east-crystal-bridge",
        type: "span",
        surface: "ice",
        fragile: false,
        edgePad: 0,
        x1: 838,
        y1: 516,
        x2: 894,
        y2: 516,
        archDrop: 6,
        thickness: 15,
      }),
    ]),

    // Sculpted flanking glacier formations & distant seracs
    glaciers: Object.freeze([
      Object.freeze({ id: "west-glacier-wall", side: "left", x: -18, y: 246, w: 118, h: 278 }),
      Object.freeze({ id: "east-glacier-wall", side: "right", x: 1180, y: 232, w: 118, h: 292 }),
    ]),

    // Ambient crystalline spires perched gently on terrain rims
    crystals: Object.freeze([
      { x: 116, y: 394, h: 36, w: 16, tilt: -0.22 },
      { x: 132, y: 394, h: 24, w: 11, tilt: 0.18 },
      { x: 282, y: 522, h: 32, w: 14, tilt: -0.15 },
      { x: 522, y: 508, h: 28, w: 13, tilt: 0.12 },
      { x: 758, y: 508, h: 34, w: 15, tilt: -0.14 },
      { x: 1002, y: 374, h: 42, w: 18, tilt: 0.2 },
      { x: 1022, y: 374, h: 26, w: 12, tilt: -0.16 },
      { x: 1152, y: 522, h: 40, w: 17, tilt: 0.15 },
    ]),

    // Highest peaks that emit windswept spindrift plumes
    spindriftOrigins: Object.freeze([
      { x: 175, y: 154 },
      { x: 428, y: 214 },
      { x: 862, y: 188 },
      { x: 1112, y: 146 },
    ]),

    // Interactive alpine expedition objects placed directly on world surfaces
    interactableDefs: Object.freeze([
      Object.freeze({
        id: "west-beacon",
        kind: "beacon",
        label: "Weather Beacon",
        x: 248,
        y: 522,
        points: 50,
        color: "#7be2f5",
        messageOn: "Weather Beacon online — bridge telemetry active (+50)",
        messageOff: "Weather Beacon entered standby mode.",
      }),
      Object.freeze({
        id: "overlook-scope",
        kind: "telescope",
        label: "Solar Sightline",
        x: 186,
        y: 394,
        points: 75,
        color: "#ffd274",
        messageOn: "Solar sightline calibrated to the summit saddle (+75)",
        messageOff: "Solar sightline folded away.",
      }),
      Object.freeze({
        id: "central-pedestal",
        kind: "pedestal",
        label: "Heliostat Plinth",
        x: 640,
        y: 508,
        points: 100,
        color: "#ffd274",
        messageOn: "Central Heliostat Plinth energized! (+100)",
        messageOff: "Central Heliostat Plinth powered down.",
      }),
      Object.freeze({
        id: "east-cache",
        kind: "cache",
        label: "Solar Cache",
        x: 1094,
        y: 374,
        points: 100,
        color: "#8ce8b8",
        messageOn: "Expedition Solar Cache unlocked — crystal cell recovered (+100)",
        messageOff: "Expedition Solar Cache sealed.",
      }),
    ]),
  });

  const Environment = {
    mistParticles: [],
    spindriftParticles: [],
    interactables: [],
    bridges: [],
    bridgeShards: [],

    init() {
      this.mistParticles = [];
      this.spindriftParticles = [];

      const cfg = global.GAME_CONFIG.environment;

      // Rising cold mist wisps emerging from both crevasses
      for (let i = 0; i < cfg.crevasseMistCount; i += 1) {
        const crevasse = WORLD_DATA.crevasses[i % WORLD_DATA.crevasses.length];
        this.mistParticles.push({
          crevasseIndex: i % WORLD_DATA.crevasses.length,
          x: crevasse.x + 16 + Math.random() * (crevasse.w - 32),
          y: crevasse.topY + 30 + Math.random() * 140,
          radius: 30 + Math.random() * 44,
          speedY: 10 + Math.random() * 16,
          driftPhase: Math.random() * Math.PI * 2,
          alpha: 0.08 + Math.random() * 0.1,
        });
      }

      // Windswept snow plumes blowing gently off the high alpine summits
      for (let i = 0; i < cfg.spindriftCount; i += 1) {
        const origin = WORLD_DATA.spindriftOrigins[i % WORLD_DATA.spindriftOrigins.length];
        this.spindriftParticles.push({
          originIndex: i % WORLD_DATA.spindriftOrigins.length,
          x: origin.x + Math.random() * 90,
          y: origin.y + Math.random() * 16,
          life: Math.random(),
          speedX: 28 + Math.random() * 34,
          speedY: 4 + Math.random() * 10,
          size: 16 + Math.random() * 26,
        });
      }

      this.resetBridges();
      this.resetInteractables();
      this.syncToState();
    },

    resetBridges() {
      this.bridges = WORLD_DATA.bridgeDefs.map((def) => ({
        ...def,
        state: "intact", // "intact" | "cracking" | "broken" | "refreezing"
        crackTimer: 0,
        brokenTimer: 0,
        refreezeTimer: 0,
        steppedThisFrame: false,
      }));
      this.bridgeShards = [];
      if (global.GAME_STATE.entities.world) {
        global.GAME_STATE.entities.world.bridges = this.bridges;
      }
    },

    stepOnBridge(bridgeId) {
      const br = this.bridges.find((b) => b.id === bridgeId);
      if (!br || !br.fragile || br.state === "broken" || br.state === "refreezing") {
        return;
      }
      // Keep the arched crevasse bridge reinforced during the Level 1 Tutorial Room
      if (global.TutorialSystem && global.TutorialSystem.isBridgeSafe()) {
        return;
      }
      br.steppedThisFrame = true;
      if (br.state === "intact") {
        br.state = "cracking";
        if (global.AudioSystem) {
          global.AudioSystem.playIceCrack(1.0);
        }
      }
    },

    spawnBridgeShatter(bridge) {
      const midX = (bridge.x1 + bridge.x2) / 2;
      const midY = (bridge.y1 + bridge.y2) / 2 - bridge.archDrop;
      for (let i = 0; i < 18; i += 1) {
        const u = Math.random();
        const inv = 1 - u;
        const x = inv * inv * bridge.x1 + 2 * inv * u * midX + u * u * bridge.x2;
        const y = inv * inv * bridge.y1 + 2 * inv * u * midY + u * u * bridge.y2;
        this.bridgeShards.push({
          x,
          y: y + Math.random() * 12,
          vx: (Math.random() - 0.5) * 95,
          vy: -40 - Math.random() * 90,
          w: 7 + Math.random() * 9,
          h: 5 + Math.random() * 7,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 7,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.55,
        });
      }
    },

    resetInteractables() {
      this.interactables = WORLD_DATA.interactableDefs.map((def) => ({
        ...def,
        active: false,
        activatedOnce: false,
      }));
      global.GAME_STATE.entities.interactables = this.interactables;
    },

    syncToState() {
      global.GAME_STATE.entities.world = {
        groundBlocks: WORLD_DATA.groundBlocks,
        platforms: WORLD_DATA.platforms,
        ledges: WORLD_DATA.ledges,
        crevasses: WORLD_DATA.crevasses,
        bridges: this.bridges,
        glaciers: WORLD_DATA.glaciers,
        sunPos: WORLD_DATA.sunPos,
      };
      global.GAME_STATE.entities.interactables = this.interactables;
    },

    getBridgeSurfaceY(bridge, x) {
      if (global.CollisionSystem) {
        return global.CollisionSystem.getBridgeSurfaceY(bridge, x);
      }
      const span = bridge.x2 - bridge.x1;
      if (span <= 0) {
        return bridge.y1;
      }
      const midY = (bridge.y1 + bridge.y2) / 2 - bridge.archDrop;
      const u = Math.min(1, Math.max(0, (x - bridge.x1) / span));
      const inv = 1 - u;
      return inv * inv * bridge.y1 + 2 * inv * u * midY + u * u * bridge.y2;
    },

    resolveGround(centerX, halfW, prevFootY, nextFootY, vy) {
      if (global.CollisionSystem) {
        const tempBody = {
          x: centerX - halfW,
          y: prevFootY - 50,
          w: halfW * 2,
          h: 50,
          vy,
        };
        return global.CollisionSystem.resolveVertical(
          tempBody,
          nextFootY - prevFootY,
          this.getPlatforms(),
          this.bridges
        );
      }
      return null;
    },

    findShadowSurfaceY(x, footY) {
      if (global.CollisionSystem) {
        return global.CollisionSystem.findShadowSurfaceY(
          x,
          footY,
          this.getPlatforms(),
          this.bridges
        );
      }
      return null;
    },

    findNearestInteractable(x, y, maxRadius) {
      let best = null;
      let bestDist = maxRadius;

      for (let i = 0; i < this.interactables.length; i += 1) {
        const obj = this.interactables[i];
        const dx = obj.x - x;
        const dy = (obj.y - 22) - y;
        const dist = Math.hypot(dx, dy);
        if (dist <= bestDist) {
          bestDist = dist;
          best = obj;
        }
      }
      return best;
    },

    interactWith(id) {
      const obj = this.interactables.find((item) => item.id === id);
      if (!obj) {
        return { ok: false };
      }

      const firstTime = !obj.activatedOnce;
      obj.active = !obj.active;
      if (obj.active) {
        obj.activatedOnce = true;
      }

      return {
        ok: true,
        id: obj.id,
        x: obj.x,
        y: obj.y,
        color: obj.color,
        firstTime: firstTime && obj.active,
        points: obj.points,
        message: obj.active ? obj.messageOn : obj.messageOff,
      };
    },

    renderInteractables(ctx, t, nearestId, showPrompts) {
      this.interactables.forEach((obj) => {
        const isNear = showPrompts && obj.id === nearestId;
        const pulse = Math.sin(t * 2.6 + obj.x * 0.02) * 0.5 + 0.5;

        ctx.save();
        ctx.translate(obj.x, obj.y);

        // Ambient active halo
        if (obj.active || isNear) {
          const glowR = obj.active ? 34 + pulse * 10 : 24 + pulse * 6;
          const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, glowR);
          aura.addColorStop(0, obj.active ? `${obj.color}88` : "rgba(255, 255, 255, 0.25)");
          aura.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, -24, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        if (obj.kind === "beacon") {
          ctx.fillStyle = "#2b4257";
          ctx.fillRect(-5, -34, 10, 34);
          ctx.fillStyle = "#5c7a94";
          ctx.beginPath();
          ctx.roundRect(-10, -8, 20, 8, 2);
          ctx.fill();
          ctx.fillStyle = obj.active ? "#7be2f5" : "#40586d";
          ctx.beginPath();
          ctx.arc(0, -37, 7, 0, Math.PI * 2);
          ctx.fill();
          if (obj.active) {
            ctx.fillStyle = "#effcff";
            ctx.beginPath();
            ctx.arc(0, -37, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (obj.kind === "telescope") {
          ctx.strokeStyle = "#364f66";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(0, -22);
          ctx.lineTo(10, 0);
          ctx.stroke();
          ctx.save();
          ctx.translate(0, -24);
          ctx.rotate(-0.48);
          ctx.fillStyle = obj.active ? "#ffd274" : "#8098ad";
          ctx.beginPath();
          ctx.roundRect(-12, -4, 26, 8, 3);
          ctx.fill();
          ctx.fillStyle = obj.active ? "#fff8df" : "#b8d0e2";
          ctx.fillRect(11, -3.5, 4, 7);
          ctx.restore();
        } else if (obj.kind === "pedestal") {
          ctx.fillStyle = "#274157";
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(-10, -26);
          ctx.lineTo(10, -26);
          ctx.lineTo(16, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(186, 232, 248, 0.45)";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.save();
          ctx.translate(0, -36);
          ctx.rotate(obj.active ? t * 0.9 : 0.4);
          ctx.fillStyle = obj.active ? "#ffd274" : "#5e7d96";
          ctx.strokeStyle = "#fff6d8";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(-12, -3, 24, 6, 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (obj.kind === "cache") {
          ctx.fillStyle = "#2d4c5e";
          ctx.beginPath();
          ctx.roundRect(-15, -20, 30, 20, 4);
          ctx.fill();
          ctx.fillStyle = obj.active ? "#8ce8b8" : "#5e7d96";
          ctx.fillRect(-15, -13, 30, 4);
          ctx.strokeStyle = obj.active ? "#d9ffea" : "rgba(186, 232, 248, 0.4)";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-14, -19, 28, 18);
          if (obj.active) {
            ctx.fillStyle = "#e8fff2";
            ctx.beginPath();
            ctx.arc(0, -26 - pulse * 3, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Crisp floating [E] interaction badge when explorer is nearby
        if (isNear) {
          const floatY = -58 - pulse * 4;
          ctx.fillStyle = "rgba(6, 20, 35, 0.88)";
          ctx.strokeStyle = obj.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-48, floatY - 12, 96, 24, 999);
          ctx.fill();
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#effaff";
          ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.fillText(`[E] ${obj.active ? "TOGGLE" : "USE"}`, 0, floatY + 0.5);
        }

        ctx.restore();
      });
    },

    getPlatforms() {
      return [...WORLD_DATA.groundBlocks, ...WORLD_DATA.platforms, ...WORLD_DATA.ledges];
    },

    getLedges() {
      return WORLD_DATA.ledges;
    },

    getCrevasses() {
      return WORLD_DATA.crevasses;
    },

    getBridges() {
      return this.bridges;
    },

    getGlaciers() {
      return WORLD_DATA.glaciers;
    },

    getLevelTheme(levelId) {
      const level =
        global.GAME_CONFIG.levels.find((l) => l.id === levelId) ||
        global.GAME_CONFIG.levels[0];
      return level.theme || global.GAME_CONFIG.colors;
    },

    update(dt) {
      // Animate crevasse mist rising slowly from the depths
      for (let i = 0; i < this.mistParticles.length; i += 1) {
        const p = this.mistParticles[i];
        const crevasse = WORLD_DATA.crevasses[p.crevasseIndex];
        p.y -= p.speedY * dt;
        p.x += Math.sin(global.GAME_STATE.elapsedTime * 0.7 + p.driftPhase) * 8 * dt;

        if (p.y < crevasse.topY - 26) {
          p.y = crevasse.bottomY - 12 + Math.random() * 20;
          p.x = crevasse.x + 18 + Math.random() * (crevasse.w - 36);
        }
      }

      // Animate summit spindrift blowing gently rightward
      for (let i = 0; i < this.spindriftParticles.length; i += 1) {
        const s = this.spindriftParticles[i];
        const origin = WORLD_DATA.spindriftOrigins[s.originIndex];
        s.life += dt * 0.42;
        s.x += s.speedX * dt;
        s.y += s.speedY * dt;

        if (s.life >= 1) {
          s.life = 0;
          s.x = origin.x + (Math.random() - 0.3) * 8;
          s.y = origin.y + Math.random() * 8;
        }
      }

      // Animate fragile bridge crack -> shatter -> refreeze cycle
      const bCfg = global.GAME_CONFIG.bridges;
      for (let i = 0; i < this.bridges.length; i += 1) {
        const br = this.bridges[i];
        if (!br.fragile) {
          continue;
        }

        if (br.state === "cracking") {
          // Keep cracking once stressed (slightly faster while player stands on it)
          const rate = br.steppedThisFrame ? 1.0 : 0.45;
          br.crackTimer += dt * rate;
          if (br.crackTimer >= bCfg.crackDuration) {
            br.state = "broken";
            br.crackTimer = 0;
            br.brokenTimer = bCfg.brokenDuration;
            this.spawnBridgeShatter(br);
            if (global.AudioSystem) {
              global.AudioSystem.playIceShatter();
            }
            if (typeof global.showNotification === "function") {
              global.showNotification("Ice bridge collapsed! Jump or wait for it to refreeze.", 2.2);
            }
          }
        } else if (br.state === "broken") {
          br.brokenTimer -= dt;
          if (br.brokenTimer <= 0) {
            br.state = "refreezing";
            br.refreezeTimer = bCfg.refreezeDuration;
          }
        } else if (br.state === "refreezing") {
          br.refreezeTimer -= dt;
          if (br.refreezeTimer <= 0) {
            br.state = "intact";
            br.refreezeTimer = 0;
          }
        }
        br.steppedThisFrame = false;
      }

      // Animate falling ice shards from collapsed bridge
      for (let i = this.bridgeShards.length - 1; i >= 0; i -= 1) {
        const sh = this.bridgeShards[i];
        sh.life += dt;
        sh.vy += 680 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += sh.rotSpeed * dt;
        if (sh.life >= sh.maxLife) {
          this.bridgeShards.splice(i, 1);
        }
      }
    },

    render(ctx, width, height, state) {
      const colors = global.GAME_CONFIG.colors;
      const baseTheme = this.getLevelTheme(state.level);
      const theme = global.SunSystem ? global.SunSystem.getDynamicTheme(baseTheme) : baseTheme;
      const sunX = global.SunSystem ? global.SunSystem.x : WORLD_DATA.sunPos.x;
      const sunY = global.SunSystem ? global.SunSystem.y : WORLD_DATA.sunPos.y;
      const t = state.elapsedTime;
      const horizonY = 472;

      // 1. Atmospheric Polar Sky, Stars, Aurora, Solar Arc & Dynamic Sun
      this.drawSky(ctx, width, horizonY, theme, colors);
      this.drawStars(ctx, width, horizonY, t, theme.starOpacity);
      this.drawAurora(ctx, width, horizonY, t, theme, theme.auroraOpacity);
      if (global.SunSystem) {
        global.SunSystem.renderArcPath(ctx, state.showDebug);
      }
      this.drawSolarBeacon(ctx, sunX, sunY, t, theme, colors);

      // 2. Towering Distant Snowy Mountains & Spindrift Plumes
      this.drawSnowyMountains(ctx, width, horizonY);
      this.drawSpindrift(ctx);

      // 3. Mid Glacial Valley Wall, Calving Seracs & Horizon Mist
      this.drawMidGlacierWall(ctx, width, horizonY);
      this.drawValleyMist(ctx, width, horizonY, t);

      // 4. Deep Glacial Crevasses & Rising Cold Haze (behind ground rims & bridges)
      this.drawCrevasses(ctx, t, colors);

      // 5. Flanking Sculpted Glaciers framing the single-screen world
      this.drawFlankingGlaciers(ctx, colors);

      // 6. Main Icefield Ground Blocks, Elevated Platforms, Narrow Ledges & Ice Bridges
      this.drawIceBridges(ctx, t, colors);
      this.drawGroundBlocks(ctx, colors, t);
      this.drawFrozenPlatforms(ctx, colors, t);
      this.drawNarrowLedges(ctx, t);
      this.drawBridgeShards(ctx);
      this.drawCrevasseWarnings(ctx, t);

      // 7. Crystalline Ice Spires & Subtle Atmospheric Vignette
      this.drawIceCrystals(ctx, t);
      this.drawVignette(ctx, width, height);
    },

    drawSky(ctx, width, horizonY, theme, colors) {
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
      sky.addColorStop(0, theme.skyTop || colors.skyTop);
      sky.addColorStop(0.52, theme.skyMid || colors.skyMid);
      sky.addColorStop(0.84, theme.skyHorizon || colors.skyHorizon);
      sky.addColorStop(1, colors.skyGlow);

      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY + 60);
    },

    drawStars(ctx, width, horizonY, t, opacityScale) {
      const scale = opacityScale !== undefined ? opacityScale : 1;
      ctx.save();
      for (let i = 0; i < STARS.length; i += 1) {
        const s = STARS[i];
        const twinkle = 0.35 + 0.65 * (Math.sin(t * s.speed + s.phase) * 0.5 + 0.5);
        ctx.fillStyle = `rgba(229, 248, 255, ${twinkle * 0.72 * scale})`;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * horizonY, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawAurora(ctx, width, horizonY, t, theme, opacityScale) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = opacityScale !== undefined ? opacityScale : 1;

      const ribbons = [
        { baseY: 112, amp: 24, freq: 0.0042, speed: 0.32, color: theme.auroraA, thickness: 92 },
        { baseY: 158, amp: 18, freq: 0.0056, speed: -0.22, color: theme.auroraB, thickness: 72 },
      ];

      ribbons.forEach((ribbon) => {
        const grad = ctx.createLinearGradient(
          0,
          ribbon.baseY - ribbon.thickness,
          0,
          ribbon.baseY + ribbon.thickness
        );
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(0.5, ribbon.color);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, ribbon.baseY + ribbon.thickness);
        for (let x = 0; x <= width; x += 32) {
          const wave =
            Math.sin(x * ribbon.freq + t * ribbon.speed) * ribbon.amp +
            Math.cos(x * ribbon.freq * 0.5 - t * ribbon.speed * 0.7) * (ribbon.amp * 0.45);
          ctx.lineTo(x, ribbon.baseY + wave - ribbon.thickness * 0.4);
        }
        for (let x = width; x >= 0; x -= 32) {
          const wave =
            Math.sin(x * ribbon.freq + t * ribbon.speed) * ribbon.amp +
            Math.cos(x * ribbon.freq * 0.5 - t * ribbon.speed * 0.7) * (ribbon.amp * 0.45);
          ctx.lineTo(x, ribbon.baseY + wave + ribbon.thickness * 0.6);
        }
        ctx.closePath();
        ctx.fill();
      });

      ctx.restore();
    },

    drawSolarBeacon(ctx, x, y, t, theme, colors) {
      const pulse = Math.sin(t * 1.1) * 0.5 + 0.5;
      const haloRadius = 158 + pulse * 26;

      // Wide atmospheric halo
      const glow = ctx.createRadialGradient(x, y, 8, x, y, haloRadius);
      glow.addColorStop(0, colors.sunCore);
      glow.addColorStop(0.22, theme.sunTint || colors.sunGlow);
      glow.addColorStop(0.62, "rgba(162, 228, 250, 0.12)");
      glow.addColorStop(1, "rgba(162, 228, 250, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // Incoming sunlight shafts oriented along the real live sun->icefield direction
      ctx.save();
      const baseRayAngle = global.SunSystem
        ? Math.atan2(global.SunSystem.dirX, global.SunSystem.dirY)
        : 0;
      const intensity = global.SunSystem ? global.SunSystem.intensity : 0.75;
      const rayOffsets = [-0.46, -0.22, 0.0, 0.22, 0.46];
      rayOffsets.forEach((offset, idx) => {
        const angle = baseRayAngle + offset + Math.sin(t * 0.28 + idx * 1.1) * 0.025;
        const spread = 0.068 + (idx % 2) * 0.025;
        const len = 620;
        const grad = ctx.createLinearGradient(
          x,
          y,
          x + Math.sin(angle) * len,
          y + Math.cos(angle) * len
        );
        grad.addColorStop(0, `rgba(255, 238, 186, ${(0.055 + pulse * 0.02) * intensity})`);
        grad.addColorStop(1, "rgba(255, 238, 186, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.sin(angle - spread) * len, y + Math.cos(angle - spread) * len);
        ctx.lineTo(x + Math.sin(angle + spread) * len, y + Math.cos(angle + spread) * len);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();

      // Subtle calibration halo ring
      ctx.strokeStyle = colors.sunRing;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, y, 52 + pulse * 7, 0, Math.PI * 2);
      ctx.stroke();

      // Bright polar sun core
      ctx.fillStyle = colors.sunCore;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
    },

    drawFacetedMountain(ctx, peakX, peakY, leftX, rightX, baseY, snowLit, rockShadow, crestShift) {
      const spineX = peakX + (crestShift || 0);

      // Sunlit snow-covered left face
      const litGrad = ctx.createLinearGradient(leftX, baseY, peakX, peakY);
      litGrad.addColorStop(0, "#4f8db2");
      litGrad.addColorStop(0.55, snowLit);
      litGrad.addColorStop(1, "#f2fbff");
      ctx.fillStyle = litGrad;
      ctx.beginPath();
      ctx.moveTo(leftX, baseY);
      ctx.lineTo(peakX - (peakX - leftX) * 0.56, baseY - (baseY - peakY) * 0.44);
      ctx.lineTo(peakX - (peakX - leftX) * 0.3, baseY - (baseY - peakY) * 0.72);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(spineX, baseY);
      ctx.closePath();
      ctx.fill();

      // Shadowed glacial rock/ice right face
      const shadowGrad = ctx.createLinearGradient(peakX, peakY, rightX, baseY);
      shadowGrad.addColorStop(0, "#3b769d");
      shadowGrad.addColorStop(0.55, rockShadow);
      shadowGrad.addColorStop(1, "#12324c");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX + (rightX - peakX) * 0.28, baseY - (baseY - peakY) * 0.68);
      ctx.lineTo(peakX + (rightX - peakX) * 0.62, baseY - (baseY - peakY) * 0.36);
      ctx.lineTo(rightX, baseY);
      ctx.lineTo(spineX, baseY);
      ctx.closePath();
      ctx.fill();

      // Crisp upper snowcap polygon on shadowed flank for realism
      ctx.fillStyle = "rgba(182, 224, 245, 0.34)";
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX + (rightX - peakX) * 0.16, peakY + (baseY - peakY) * 0.22);
      ctx.lineTo(peakX + (rightX - peakX) * 0.06, peakY + (baseY - peakY) * 0.28);
      ctx.lineTo(spineX + (peakX - spineX) * 0.78, peakY + (baseY - peakY) * 0.19);
      ctx.closePath();
      ctx.fill();

      // Subtle snow couloir highlight along sunlit side
      ctx.strokeStyle = "rgba(235, 250, 255, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(spineX, baseY - (baseY - peakY) * 0.35);
      ctx.stroke();
    },

    drawSnowyMountains(ctx, width, horizonY) {
      // Far horizon mountain range
      this.drawFacetedMountain(ctx, 175, 154, -90, 420, horizonY, "#8cc6e3", "#235375", 18);
      this.drawFacetedMountain(ctx, 428, 214, 210, 650, horizonY, "#7cb7d6", "#1e4b6b", -12);
      this.drawFacetedMountain(ctx, 640, 286, 460, 820, horizonY, "#8ec8e4", "#275a7d", 10);
      this.drawFacetedMountain(ctx, 862, 188, 635, 1085, horizonY, "#8ac4e2", "#205070", 16);
      this.drawFacetedMountain(ctx, 1112, 146, 880, width + 110, horizonY, "#94cee9", "#214e6d", -18);

      // Mid sharp ridges adding parallax layering
      this.drawFacetedMountain(ctx, 304, 288, 90, 520, horizonY, "#69a8ca", "#173d5a", 12);
      this.drawFacetedMountain(ctx, 976, 278, 760, 1190, horizonY, "#6ba9cb", "#163b57", -14);
    },

    drawSpindrift(ctx) {
      ctx.save();
      for (let i = 0; i < this.spindriftParticles.length; i += 1) {
        const s = this.spindriftParticles[i];
        const fade = Math.sin(s.life * Math.PI);
        const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.size);
        grad.addColorStop(0, `rgba(232, 248, 255, ${fade * 0.24})`);
        grad.addColorStop(1, "rgba(232, 248, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawMidGlacierWall(ctx, width, horizonY) {
      // Distant stratified glacial ice shelf sitting beneath the peaks
      const shelfTop = horizonY - 62;
      const wallGrad = ctx.createLinearGradient(0, shelfTop, 0, horizonY + 80);
      wallGrad.addColorStop(0, "#b8e4f7");
      wallGrad.addColorStop(0.28, "#4b94ba");
      wallGrad.addColorStop(0.75, "#1a4d70");
      wallGrad.addColorStop(1, "#0b243b");

      ctx.fillStyle = wallGrad;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 80);
      ctx.lineTo(0, shelfTop + 14);
      ctx.lineTo(130, shelfTop - 8);
      ctx.lineTo(270, shelfTop + 18);
      ctx.lineTo(410, shelfTop + 4);
      ctx.lineTo(545, shelfTop + 26);
      ctx.lineTo(660, shelfTop + 10);
      ctx.lineTo(790, shelfTop + 24);
      ctx.lineTo(930, shelfTop - 2);
      ctx.lineTo(1080, shelfTop + 18);
      ctx.lineTo(width, shelfTop + 6);
      ctx.lineTo(width, horizonY + 80);
      ctx.closePath();
      ctx.fill();

      // Vertical serac facets & striations across the distant glacier wall
      ctx.save();
      for (let x = 24; x < width; x += 48) {
        const shade = (x / 48) % 2 === 0 ? "rgba(218, 246, 255, 0.14)" : "rgba(6, 24, 42, 0.18)";
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.moveTo(x, shelfTop + 12 + Math.sin(x * 0.04) * 10);
        ctx.lineTo(x + 24, shelfTop + 18 + Math.cos(x * 0.05) * 8);
        ctx.lineTo(x + 18, horizonY + 60);
        ctx.lineTo(x - 6, horizonY + 60);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },

    drawValleyMist(ctx, width, horizonY, t) {
      const drift = Math.sin(t * 0.25) * 28;
      const mist = ctx.createLinearGradient(0, horizonY - 56, 0, horizonY + 78);
      mist.addColorStop(0, "rgba(195, 237, 250, 0)");
      mist.addColorStop(0.55, "rgba(195, 237, 250, 0.24)");
      mist.addColorStop(1, "rgba(195, 237, 250, 0)");

      ctx.fillStyle = mist;
      ctx.fillRect(0, horizonY - 56, width, 134);

      // Soft rolling fog puffs
      ctx.save();
      for (let i = 0; i < 6; i += 1) {
        const fx = (i * 250 + drift * (i % 2 === 0 ? 1 : -1)) % (width + 160);
        const fy = horizonY + 12 + (i % 2) * 14;
        const puff = ctx.createRadialGradient(fx, fy, 12, fx, fy, 160);
        puff.addColorStop(0, "rgba(218, 245, 255, 0.16)");
        puff.addColorStop(1, "rgba(218, 245, 255, 0)");
        ctx.fillStyle = puff;
        ctx.beginPath();
        ctx.arc(fx, fy, 160, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawCrevasses(ctx, t, colors) {
      WORLD_DATA.crevasses.forEach((c) => {
        const grad = ctx.createLinearGradient(c.x, c.topY - 12, c.x, c.bottomY);
        grad.addColorStop(0, "#124264");
        grad.addColorStop(0.28, "#08253d");
        grad.addColorStop(0.7, "#041424");
        grad.addColorStop(1, "#020b15");

        ctx.fillStyle = grad;
        ctx.fillRect(c.x - 2, c.topY - 12, c.w + 4, c.bottomY - c.topY + 12);

        // Cold cyan glow rising from deep inside the glacial chasm
        const pulse = Math.sin(t * 0.9 + c.x * 0.01) * 0.5 + 0.5;
        const abyssGlow = ctx.createRadialGradient(
          c.x + c.w / 2,
          c.bottomY - 8,
          14,
          c.x + c.w / 2,
          c.bottomY - 8,
          c.w * 0.95
        );
        abyssGlow.addColorStop(0, `rgba(92, 224, 250, ${0.28 + pulse * 0.12})`);
        abyssGlow.addColorStop(0.6, "rgba(38, 134, 178, 0.14)");
        abyssGlow.addColorStop(1, "rgba(38, 134, 178, 0)");
        ctx.fillStyle = abyssGlow;
        ctx.fillRect(c.x - 4, c.topY - 12, c.w + 8, c.bottomY - c.topY + 12);

        // Jagged recessed ice ribs lining the crevasse interior walls
        ctx.fillStyle = "rgba(86, 182, 218, 0.16)";
        ctx.beginPath();
        ctx.moveTo(c.x, c.topY);
        ctx.lineTo(c.x + 26, c.topY + 46);
        ctx.lineTo(c.x + 14, c.topY + 102);
        ctx.lineTo(c.x + 34, c.topY + 158);
        ctx.lineTo(c.x + 12, c.bottomY);
        ctx.lineTo(c.x, c.bottomY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "rgba(6, 22, 38, 0.45)";
        ctx.beginPath();
        ctx.moveTo(c.x + c.w, c.topY);
        ctx.lineTo(c.x + c.w - 30, c.topY + 42);
        ctx.lineTo(c.x + c.w - 16, c.topY + 114);
        ctx.lineTo(c.x + c.w - 38, c.topY + 168);
        ctx.lineTo(c.x + c.w - 14, c.bottomY);
        ctx.lineTo(c.x + c.w, c.bottomY);
        ctx.closePath();
        ctx.fill();
      });

      // Rising cold mist particles inside both chasms
      ctx.save();
      for (let i = 0; i < this.mistParticles.length; i += 1) {
        const p = this.mistParticles[i];
        const mistGrad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.radius);
        mistGrad.addColorStop(0, `rgba(176, 236, 255, ${p.alpha})`);
        mistGrad.addColorStop(1, "rgba(176, 236, 255, 0)");
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },

    drawFlankingGlaciers(ctx, colors) {
      // Left monumental sculpted glacier
      this.drawGlacierMass(ctx, -12, 524, [
        [0, 260],
        [44, 246],
        [72, 308],
        [98, 286],
        [118, 378],
        [102, 524],
      ], "left", colors);

      // Right monumental sculpted glacier
      this.drawGlacierMass(ctx, 1292, 524, [
        [1280, 248],
        [1234, 232],
        [1208, 298],
        [1182, 278],
        [1162, 372],
        [1178, 524],
      ], "right", colors);
    },

    drawGlacierMass(ctx, baseX, baseY, points, side, colors) {
      const grad = ctx.createLinearGradient(
        side === "left" ? 0 : 1160,
        240,
        side === "left" ? 120 : 1280,
        524
      );
      grad.addColorStop(0, side === "left" ? "#a6e0f7" : "#1c5478");
      grad.addColorStop(0.55, "#3b8bb4");
      grad.addColorStop(1, side === "left" ? "#164668" : "#8bd0ed");

      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      points.forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.closePath();
      ctx.fill();

      // Refractive angular facet highlight
      ctx.fillStyle = "rgba(220, 247, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      ctx.lineTo(points[1][0], points[1][1]);
      ctx.lineTo(points[2][0], points[2][1]);
      ctx.lineTo(points[1][0] + (side === "left" ? -14 : 14), baseY - 26);
      ctx.closePath();
      ctx.fill();

      // Crisp specular rim highlight
      ctx.strokeStyle = colors.snowBright;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      points.slice(0, 4).forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    },

    drawGroundBlocks(ctx, colors, t) {
      WORLD_DATA.groundBlocks.forEach((b) => {
        // Deep stratified glacial ice body
        const bodyGrad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
        bodyGrad.addColorStop(0, "#5eb2d4");
        bodyGrad.addColorStop(0.22, "#2e7aa0");
        bodyGrad.addColorStop(0.62, "#154668");
        bodyGrad.addColorStop(1, "#092136");

        ctx.fillStyle = bodyGrad;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // Internal crystalline diagonal strata planes
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.x, b.y, b.w, b.h);
        ctx.clip();

        ctx.fillStyle = "rgba(182, 234, 252, 0.14)";
        for (let offset = -b.h; offset < b.w + b.h; offset += 82) {
          ctx.beginPath();
          ctx.moveTo(b.x + offset, b.y);
          ctx.lineTo(b.x + offset + 32, b.y);
          ctx.lineTo(b.x + offset - 28, b.y + b.h);
          ctx.lineTo(b.x + offset - 52, b.y + b.h);
          ctx.closePath();
          ctx.fill();
        }

        // Subtle glacial fracture cracks carved into the ice face
        ctx.strokeStyle = "rgba(9, 32, 54, 0.55)";
        ctx.lineWidth = 1.4;
        const crackCount = Math.floor(b.w / 105);
        for (let i = 1; i <= crackCount; i += 1) {
          const cx = b.x + i * 96 - 18;
          ctx.beginPath();
          ctx.moveTo(cx, b.y + b.snowDepth + 6);
          ctx.lineTo(cx - 10, b.y + 52);
          ctx.lineTo(cx + 8, b.y + 92);
          ctx.lineTo(cx - 4, b.y + 132);
          ctx.stroke();

          ctx.strokeStyle = "rgba(210, 245, 255, 0.2)";
          ctx.beginPath();
          ctx.moveTo(cx + 2, b.y + b.snowDepth + 6);
          ctx.lineTo(cx - 8, b.y + 52);
          ctx.lineTo(cx + 10, b.y + 92);
          ctx.stroke();
          ctx.strokeStyle = "rgba(9, 32, 54, 0.55)";
        }

        ctx.restore();

        // Crisp bevel highlights along crevasse rims
        ctx.strokeStyle = "rgba(182, 238, 255, 0.35)";
        ctx.lineWidth = 2;
        if (b.x > 0) {
          ctx.beginPath();
          ctx.moveTo(b.x + 1, b.y);
          ctx.lineTo(b.x + 1, b.y + b.h);
          ctx.stroke();
        }
        if (b.x + b.w < 1280) {
          ctx.beginPath();
          ctx.moveTo(b.x + b.w - 1, b.y);
          ctx.lineTo(b.x + b.w - 1, b.y + b.h);
          ctx.stroke();
        }

        // Layered overhanging snow cap
        this.drawSnowCap(ctx, b.x, b.y, b.w, b.snowDepth, colors, t);
      });
    },

    drawFrozenPlatforms(ctx, colors, t) {
      WORLD_DATA.platforms.forEach((p) => {
        // Subtle floating drop shadow haze below platform
        const shadow = ctx.createRadialGradient(
          p.x + p.w / 2,
          p.y + p.h + 18,
          12,
          p.x + p.w / 2,
          p.y + p.h + 18,
          p.w * 0.55
        );
        shadow.addColorStop(0, "rgba(4, 18, 32, 0.36)");
        shadow.addColorStop(1, "rgba(4, 18, 32, 0)");
        ctx.fillStyle = shadow;
        ctx.fillRect(p.x - 16, p.y + p.h, p.w + 32, 46);

        // Sculpted tapered translucent ice underside polygon
        const iceGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h + 20);
        iceGrad.addColorStop(0, "#8ad8f5");
        iceGrad.addColorStop(0.35, "#3a8cb4");
        iceGrad.addColorStop(0.75, "#195278");
        iceGrad.addColorStop(1, "#0d2e49");

        ctx.fillStyle = iceGrad;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 8);
        ctx.lineTo(p.x + p.w, p.y + 8);
        ctx.lineTo(p.x + p.w - 14, p.y + p.h);
        ctx.lineTo(p.x + p.w * 0.72, p.y + p.h + 14);
        ctx.lineTo(p.x + p.w * 0.48, p.y + p.h + 6);
        ctx.lineTo(p.x + p.w * 0.24, p.y + p.h + 16);
        ctx.lineTo(p.x + 14, p.y + p.h);
        ctx.closePath();
        ctx.fill();

        // Faceted inner crystal sheen
        ctx.fillStyle = "rgba(218, 247, 255, 0.22)";
        ctx.beginPath();
        ctx.moveTo(p.x + 12, p.y + 12);
        ctx.lineTo(p.x + p.w * 0.56, p.y + 12);
        ctx.lineTo(p.x + p.w * 0.42, p.y + p.h + 4);
        ctx.lineTo(p.x + 18, p.y + p.h - 2);
        ctx.closePath();
        ctx.fill();

        // Rim stroke around underside
        ctx.strokeStyle = "rgba(176, 232, 252, 0.35)";
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Hanging translucent icicles
        this.drawIcicles(ctx, p.x, p.y + p.h + 2, p.icicles);

        // Overhanging bright snow cap
        this.drawSnowCap(ctx, p.x - 4, p.y, p.w + 8, p.snowDepth, colors, t);
      });
    },

    drawIcicles(ctx, startX, baseY, offsets) {
      if (!offsets) {
        return;
      }
      offsets.forEach((ox, idx) => {
        const len = 14 + (idx % 3) * 9;
        const halfW = 3.2 + (idx % 2) * 1.4;
        const x = startX + ox;

        const grad = ctx.createLinearGradient(x, baseY, x, baseY + len);
        grad.addColorStop(0, "rgba(214, 246, 255, 0.92)");
        grad.addColorStop(1, "rgba(96, 198, 232, 0.42)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x - halfW, baseY - 2);
        ctx.lineTo(x + halfW, baseY - 2);
        ctx.lineTo(x, baseY + len);
        ctx.closePath();
        ctx.fill();
      });
    },

    drawSnowCap(ctx, x, y, w, depth, colors, t) {
      // Soft blue underside snow drift shadow
      ctx.fillStyle = colors.snowShadow;
      ctx.beginPath();
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x + w, y + 6);
      const segments = Math.max(4, Math.floor(w / 34));
      const segW = w / segments;
      for (let i = segments; i >= 0; i -= 1) {
        const sx = x + i * segW;
        const wave = Math.sin(i * 1.7 + x * 0.03) * 4.5 + depth;
        ctx.lineTo(sx, y + wave);
      }
      ctx.closePath();
      ctx.fill();

      // Main crisp snow cap body
      const capGrad = ctx.createLinearGradient(x, y - 2, x, y + depth);
      capGrad.addColorStop(0, colors.snowBright);
      capGrad.addColorStop(0.65, colors.snowMid);
      capGrad.addColorStop(1, "#9bd0e8");
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(x, y - 2, w, depth - 1, [6, 6, 4, 4]);
      ctx.fill();

      // Gently moving sunlit specular glint along top snow rim
      const shimmerPos = ((t * 0.14 + x * 0.001) % 1) * w;
      const glint = ctx.createLinearGradient(x + shimmerPos - 60, y, x + shimmerPos + 60, y);
      glint.addColorStop(0, "rgba(255, 255, 255, 0)");
      glint.addColorStop(0.5, "rgba(255, 250, 232, 0.85)");
      glint.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = glint;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + 6, y - 1);
      ctx.lineTo(x + w - 6, y - 1);
      ctx.stroke();
    },

    drawIceBridges(ctx, t, colors) {
      const bCfg = global.GAME_CONFIG.bridges;

      this.bridges.forEach((b) => {
        if (b.state === "broken") {
          // Subtle ghost outline showing where the bridge will reform
          const midX = (b.x1 + b.x2) / 2;
          const midY = (b.y1 + b.y2) / 2 - b.archDrop;
          ctx.save();
          ctx.setLineDash([6, 8]);
          ctx.strokeStyle = "rgba(123, 226, 245, 0.25)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.quadraticCurveTo(midX, midY, b.x2, b.y2);
          ctx.stroke();
          ctx.restore();
          return;
        }

        const crackRatio = b.state === "cracking" ? Math.min(1, b.crackTimer / bCfg.crackDuration) : 0;
        const shakeX = b.state === "cracking" ? Math.sin(t * 58) * (1.5 + crackRatio * 2.5) : 0;
        const shakeY = b.state === "cracking" ? Math.cos(t * 64) * (1 + crackRatio * 1.8) : 0;
        const refreezeAlpha =
          b.state === "refreezing" ? 1 - Math.max(0, b.refreezeTimer / bCfg.refreezeDuration) : 1;

        const midX = (b.x1 + b.x2) / 2;
        const midY = (b.y1 + b.y2) / 2 - b.archDrop;

        // Translucent sculpted arch span body
        const bridgeGrad = ctx.createLinearGradient(b.x1, midY, b.x2, midY + 46);
        bridgeGrad.addColorStop(0, "rgba(188, 240, 255, 0.94)");
        bridgeGrad.addColorStop(0.5, b.state === "cracking" ? "rgba(142, 206, 232, 0.88)" : "rgba(92, 190, 226, 0.88)");
        bridgeGrad.addColorStop(1, "rgba(44, 130, 174, 0.9)");

        ctx.save();
        ctx.translate(shakeX, shakeY);
        ctx.globalAlpha = 0.25 + 0.75 * refreezeAlpha;
        ctx.fillStyle = bridgeGrad;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.quadraticCurveTo(midX, midY, b.x2, b.y2);
        ctx.lineTo(b.x2, b.y2 + b.thickness);
        ctx.quadraticCurveTo(midX, midY + b.thickness + (b.type === "arch" ? 12 : 4), b.x1, b.y1 + b.thickness);
        ctx.closePath();
        ctx.fill();

        // Frosty inner glow rib
        ctx.strokeStyle = "rgba(225, 248, 255, 0.58)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1 + 5);
        ctx.quadraticCurveTo(midX, midY + 5, b.x2, b.y2 + 5);
        ctx.stroke();

        // Walkway surface rim (bright icy glaze on slick floating span)
        ctx.strokeStyle = b.surface === "ice" ? "#d6f6ff" : colors.snowBright;
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.x1 + 2, b.y1 - 1);
        ctx.quadraticCurveTo(midX, midY - 1, b.x2 - 2, b.y2 - 1);
        ctx.stroke();

        // Fracture fissures appear & glow coral/gold as fragile bridge cracks
        if (b.fragile) {
          const crackAlpha = b.state === "cracking" ? 0.45 + crackRatio * 0.55 : 0.24;
          ctx.strokeStyle =
            b.state === "cracking"
              ? `rgba(255, 178, 128, ${crackAlpha})`
              : `rgba(12, 42, 68, ${crackAlpha})`;
          ctx.lineWidth = b.state === "cracking" ? 2.2 : 1.4;
          for (let i = 1; i <= 4; i += 1) {
            const frac = i / 5;
            const px = (1 - frac) * (1 - frac) * b.x1 + 2 * (1 - frac) * frac * midX + frac * frac * b.x2;
            const py = (1 - frac) * (1 - frac) * b.y1 + 2 * (1 - frac) * frac * midY + frac * frac * b.y2;
            ctx.beginPath();
            ctx.moveTo(px - 4, py);
            ctx.lineTo(px + 3, py + b.thickness * 0.55);
            ctx.lineTo(px - 2, py + b.thickness + 3);
            ctx.stroke();
          }
        }

        // Subtle crystalline underside struts / floating anchor details
        if (b.type === "arch") {
          for (let i = 1; i <= 5; i += 1) {
            const frac = i / 6;
            const px = (1 - frac) * (1 - frac) * b.x1 + 2 * (1 - frac) * frac * midX + frac * frac * b.x2;
            const py =
              (1 - frac) * (1 - frac) * (b.y1 + b.thickness) +
              2 * (1 - frac) * frac * (midY + b.thickness + 12) +
              frac * frac * (b.y2 + b.thickness);
            const drop = 12 + (i % 2) * 8;
            ctx.fillStyle = "rgba(182, 238, 255, 0.62)";
            ctx.beginPath();
            ctx.moveTo(px - 3, py - 2);
            ctx.lineTo(px + 3, py - 2);
            ctx.lineTo(px, py + drop);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          // Floating crystal bridge underside keel & rim beacons so open chasm gaps read clearly
          ctx.fillStyle = "rgba(123, 226, 245, 0.65)";
          ctx.beginPath();
          ctx.moveTo(b.x1 + 8, b.y1 + b.thickness);
          ctx.lineTo(midX, midY + b.thickness + 24);
          ctx.lineTo(b.x2 - 8, b.y2 + b.thickness);
          ctx.closePath();
          ctx.fill();

          const pulse = Math.sin(t * 2.2) * 0.5 + 0.5;
          ctx.strokeStyle = `rgba(255, 238, 178, ${0.28 + pulse * 0.25})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(b.x1 + 6, b.y1 + b.thickness * 0.55);
          ctx.quadraticCurveTo(midX, midY + b.thickness * 0.65, b.x2 - 6, b.y2 + b.thickness * 0.55);
          ctx.stroke();
        }

        ctx.restore();
      });
    },

    drawNarrowLedges(ctx, t) {
      WORLD_DATA.ledges.forEach((l) => {
        ctx.save();

        // Crisp translucent crystal-ice body
        const grad = ctx.createLinearGradient(l.x, l.y, l.x, l.y + l.h + 12);
        grad.addColorStop(0, "rgba(214, 248, 255, 0.96)");
        grad.addColorStop(0.32, "rgba(104, 206, 242, 0.9)");
        grad.addColorStop(1, "rgba(28, 96, 140, 0.88)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y + 3);
        ctx.lineTo(l.x + l.w, l.y + 3);
        ctx.lineTo(l.x + l.w - 8, l.y + l.h);
        ctx.lineTo(l.x + l.w * 0.54, l.y + l.h + 9);
        ctx.lineTo(l.x + 8, l.y + l.h);
        ctx.closePath();
        ctx.fill();

        // Glossy slick-ice top sheen (visually differentiates slippery ledges from snow!)
        const sheenPos = ((t * 0.28 + l.x * 0.002) % 1) * l.w;
        const sheen = ctx.createLinearGradient(l.x + sheenPos - 36, l.y, l.x + sheenPos + 36, l.y);
        sheen.addColorStop(0, "rgba(255, 255, 255, 0.55)");
        sheen.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
        sheen.addColorStop(1, "rgba(255, 255, 255, 0.55)");
        ctx.strokeStyle = sheen;
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(l.x + 2, l.y + 1);
        ctx.lineTo(l.x + l.w - 2, l.y + 1);
        ctx.stroke();

        // Delicate rim outline
        ctx.strokeStyle = "rgba(218, 248, 255, 0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();

        this.drawIcicles(ctx, l.x, l.y + l.h, l.icicles);
        ctx.restore();
      });
    },

    drawBridgeShards(ctx) {
      if (!this.bridgeShards.length) {
        return;
      }
      ctx.save();
      this.bridgeShards.forEach((sh) => {
        const alpha = Math.max(0, 1 - sh.life / sh.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = "#b8ecff";
        ctx.strokeStyle = "#f2fbff";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-sh.w / 2, -sh.h / 2);
        ctx.lineTo(sh.w / 2, -sh.h * 0.2);
        ctx.lineTo(sh.w * 0.25, sh.h / 2);
        ctx.lineTo(-sh.w * 0.35, sh.h * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    },

    drawCrevasseWarnings(ctx, t) {
      const pulse = Math.sin(t * 2.8) * 0.5 + 0.5;
      ctx.save();
      // Subtle amber-cyan glint marks right beside the east open chasm gaps
      [
        { x: 794, y: 508, dir: -1 },
        { x: 938, y: 522, dir: 1 },
      ].forEach((edge) => {
        ctx.fillStyle = `rgba(255, 196, 118, ${0.42 + pulse * 0.34})`;
        ctx.beginPath();
        ctx.moveTo(edge.x, edge.y + 4);
        ctx.lineTo(edge.x + edge.dir * 10, edge.y + 12);
        ctx.lineTo(edge.x, edge.y + 20);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    },

    drawIceCrystals(ctx, t) {
      WORLD_DATA.crystals.forEach((cr, idx) => {
        const pulse = Math.sin(t * 1.6 + idx * 0.9) * 0.5 + 0.5;

        ctx.save();
        ctx.translate(cr.x, cr.y);
        ctx.rotate(cr.tilt);

        // Soft icy aura
        const aura = ctx.createRadialGradient(0, -cr.h * 0.5, 2, 0, -cr.h * 0.5, cr.h * 0.9);
        aura.addColorStop(0, `rgba(130, 232, 255, ${0.16 + pulse * 0.12})`);
        aura.addColorStop(1, "rgba(130, 232, 255, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, -cr.h * 0.5, cr.h * 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Lit left facet
        ctx.fillStyle = "rgba(196, 244, 255, 0.88)";
        ctx.beginPath();
        ctx.moveTo(0, -cr.h);
        ctx.lineTo(-cr.w * 0.55, -cr.h * 0.25);
        ctx.lineTo(-cr.w * 0.35, 2);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();

        // Shaded right facet
        ctx.fillStyle = "rgba(70, 172, 212, 0.82)";
        ctx.beginPath();
        ctx.moveTo(0, -cr.h);
        ctx.lineTo(cr.w * 0.55, -cr.h * 0.25);
        ctx.lineTo(cr.w * 0.35, 2);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      });
    },

    drawVignette(ctx, width, height) {
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        height * 0.4,
        width / 2,
        height / 2,
        width * 0.68
      );
      vig.addColorStop(0, "rgba(6, 21, 38, 0)");
      vig.addColorStop(1, "rgba(3, 12, 22, 0.42)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    },

    drawDebugBounds(ctx) {
      if (!global.GAME_CONFIG.environment.showHitboxesInDebug) {
        return;
      }

      ctx.save();
      ctx.lineWidth = 1.6;
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

      // Solid ground blocks with cliff side walls (solid cyan)
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(103, 232, 249, 0.9)";
      WORLD_DATA.groundBlocks.forEach((p) => {
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      });

      // Elevated platforms & slick narrow ledges (dashed sky)
      ctx.setLineDash([6, 4]);
      [...WORLD_DATA.platforms, ...WORLD_DATA.ledges].forEach((p) => {
        ctx.strokeStyle =
          p.surface === "ice" ? "rgba(186, 245, 255, 0.95)" : "rgba(103, 232, 249, 0.78)";
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        if (p.surface === "ice") {
          ctx.fillStyle = "rgba(214, 248, 255, 0.9)";
          ctx.fillText("ICE", p.x + 6, p.y - 5);
        }
      });

      // Ice bridges (amber when active, dim coral when broken)
      this.bridges.forEach((b) => {
        ctx.strokeStyle =
          b.state === "broken"
            ? "rgba(255, 118, 118, 0.55)"
            : b.state === "cracking"
              ? "rgba(255, 168, 92, 0.95)"
              : "rgba(255, 210, 116, 0.92)";
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.quadraticCurveTo((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2 - b.archDrop, b.x2, b.y2);
        ctx.stroke();
      });

      // Crevasse hazard zones (coral dashed)
      ctx.strokeStyle = "rgba(255, 126, 126, 0.85)";
      WORLD_DATA.crevasses.forEach((c) => {
        ctx.strokeRect(c.x, c.topY, c.w, c.bottomY - c.topY);
      });

      ctx.restore();
    },
  };

  global.Environment = Environment;
})(window);
