/* Glacier Heliostat - 2D Sunlight Reflection & Moving Collector System (Phase 9) */

(function (global) {
  "use strict";

  // Predefined suspended rail tracks spanning both crevasse bridges
  const TRACK_DEFS = Object.freeze({
    west: Object.freeze({
      id: "west-bridge-track",
      x1: 344,
      y1: 482,
      x2: 486,
      y2: 470,
      bow: 20, // follows west-arch-bridge curve overhead
      speed: 0.22, // full sweep factor per second
      phaseOffset: 0.0,
    }),
    east: Object.freeze({
      id: "east-bridge-track",
      x1: 798,
      y1: 468,
      x2: 934,
      y2: 476,
      bow: 10, // taut suspended rail spanning east open crevasse
      speed: 0.17,
      phaseOffset: 1.8,
    }),
  });

  // 3 static alpine collectors + 2 moving track collectors over crevasse bridges
  // normalAngleDeg defines the direction the ACTIVE receiving surface faces
  const COLLECTOR_DEFS = Object.freeze([
    Object.freeze({
      id: "C1",
      name: "West Receiver",
      moving: false,
      x: 310,
      baseY: 522,
      lensY: 472,
      normalAngleDeg: -102,
      halfW: 20,
      points: 150,
    }),
    Object.freeze({
      id: "C2",
      name: "Central Receiver",
      moving: false,
      x: 716,
      baseY: 508,
      lensY: 458,
      normalAngleDeg: -90,
      halfW: 22,
      points: 150,
    }),
    Object.freeze({
      id: "C3",
      name: "East Receiver",
      moving: false,
      x: 992,
      baseY: 522,
      lensY: 472,
      normalAngleDeg: -78,
      halfW: 20,
      points: 150,
    }),
    Object.freeze({
      id: "C4",
      name: "West Bridge Shuttle",
      moving: true,
      trackKey: "west",
      x: 415,
      baseY: 482,
      lensY: 452,
      normalAngleDeg: -90,
      halfW: 24,
      points: 200,
    }),
    Object.freeze({
      id: "C5",
      name: "East Chasm Shuttle",
      moving: true,
      trackKey: "east",
      x: 866,
      baseY: 472,
      lensY: 444,
      normalAngleDeg: -90,
      halfW: 24,
      points: 200,
    }),
  ]);

  // Exact law of reflection: r = d - 2(d . n)n
  function reflectVector(dx, dy, nx, ny) {
    const dot = dx * nx + dy * ny;
    return {
      x: dx - 2 * dot * nx,
      y: dy - 2 * dot * ny,
      dot,
    };
  }

  // Evaluate position & slope tangent along a curved track (u in [0, 1])
  function sampleTrack(track, u) {
    const clamped = Math.min(1, Math.max(0, u));
    const inv = 1 - clamped;
    const midX = (track.x1 + track.x2) / 2;
    const midY = (track.y1 + track.y2) / 2 - track.bow;

    const x = inv * inv * track.x1 + 2 * inv * clamped * midX + clamped * clamped * track.x2;
    const y = inv * inv * track.y1 + 2 * inv * clamped * midY + clamped * clamped * track.y2;

    // Exact Bezier derivative for subtle collector rail tilt
    const tx = 2 * inv * (midX - track.x1) + 2 * clamped * (track.x2 - midX);
    const ty = 2 * inv * (midY - track.y1) + 2 * clamped * (track.y2 - midY);
    const slopeAngleDeg = (Math.atan2(ty, tx) * 180) / Math.PI;

    return { x, y, slopeAngleDeg };
  }

  // Ray-circle intersection returning nearest positive distance t
  function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) {
      return null;
    }
    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / 2;
    if (t1 > 2) {
      return t1;
    }
    const t2 = (-b + sqrtDisc) / 2;
    if (t2 > 2) {
      return t2;
    }
    return null;
  }

  // Exact ray vs line-segment intersection (for active collector aperture plates)
  function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-6) {
      return null;
    }
    const qpx = ax - ox;
    const qpy = ay - oy;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;
    if (t > 2 && u >= 0 && u <= 1) {
      return t;
    }
    return null;
  }

  // Ray-AABB intersection returning nearest positive distance t (for ground blocks)
  function intersectRayRect(ox, oy, dx, dy, rx, ry, rw, rh) {
    let tmin = -Infinity;
    let tmax = Infinity;

    if (Math.abs(dx) > 1e-6) {
      const tx1 = (rx - ox) / dx;
      const tx2 = (rx + rw - ox) / dx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (ox < rx || ox > rx + rw) {
      return null;
    }

    if (Math.abs(dy) > 1e-6) {
      const ty1 = (ry - oy) / dy;
      const ty2 = (ry + rh - oy) / dy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    } else if (oy < ry || oy > ry + rh) {
      return null;
    }

    if (tmax < Math.max(tmin, 2)) {
      return null;
    }
    return tmin > 2 ? tmin : tmax > 2 ? tmax : null;
  }

  // Distance to viewport boundary rectangle
  function intersectViewport(ox, oy, dx, dy, width, height) {
    let t = 1600;
    if (dx > 1e-6) t = Math.min(t, (width - ox) / dx);
    if (dx < -1e-6) t = Math.min(t, -ox / dx);
    if (dy > 1e-6) t = Math.min(t, (height - oy) / dy);
    if (dy < -1e-6) t = Math.min(t, -oy / dy);
    return Math.max(0, t);
  }

  const OpticsSystem = {
    collectors: [],
    tracks: TRACK_DEFS,
    // 2. High-Pressure Finale (Level 2) complex track layout
    finaleTracks: false,
    trackSpeedOverrides: { west: null, east: null },
    primaryBeams: [], // Direct sun -> mirror rays
    reflectedBeams: [], // Mirror -> mirror / collector / terrain rays
    litMirrorIds: new Set(),
    glowMotes: [],

    init() {
      this.reset();
      return this;
    },

    reset() {
      this.collectors = COLLECTOR_DEFS.map((def) => ({
        ...def,
        trackU: 0.5,
        slopeAngleDeg: 0,
        charge: 0,
        energized: false,
        hitThisFrame: false,
        hitBackThisFrame: false,
        hitStrength: 0,
        hitX: def.x,
        hitY: def.lensY,
        glowIntensity: 0,
        moteTimer: 0,
      }));
      this.primaryBeams = [];
      this.reflectedBeams = [];
      this.litMirrorIds = new Set();
      this.glowMotes = [];
      this.updateMovingCollectors(0);
      this.syncToState();
    },

    syncToState() {
      global.GAME_STATE.entities.targets = this.collectors.map((c) => ({
        id: c.id,
        name: c.name,
        moving: c.moving,
        x: Math.round(c.x * 10) / 10,
        baseY: Math.round(c.baseY * 10) / 10,
        lensY: Math.round(c.lensY * 10) / 10,
        charge: Math.round(c.charge * 100),
        energized: c.energized,
        hit: c.hitThisFrame,
        illuminated: c.glowIntensity > 0.15,
      }));
    },

    getEnergizedCount() {
      return this.collectors.filter((c) => c.energized).length;
    },

    setTrackSpeeds(westSpeed, eastSpeed) {
      this.trackSpeedOverrides.west = typeof westSpeed === "number" ? westSpeed : null;
      this.trackSpeedOverrides.east = typeof eastSpeed === "number" ? eastSpeed : null;
    },

    setTrackProfile(profile) {
      this.finaleTracks = profile === "finale";
    },

    getIlluminatedCount() {
      return this.collectors.filter((c) => c.hitThisFrame).length;
    },

    // Exact world-space active aperture plate endpoints & outward normal vector
    getCollectorGeometry(collector) {
      const normalRad = ((collector.normalAngleDeg + collector.slopeAngleDeg * 0.45) * Math.PI) / 180;
      const nx = Math.cos(normalRad);
      const ny = Math.sin(normalRad);
      // Tangent perpendicular to outward normal
      const tx = -ny;
      const ty = nx;
      const hw = collector.halfW || global.GAME_CONFIG.optics.collectorApertureHalfW;

      return {
        nx,
        ny,
        tx,
        ty,
        ax: collector.x - tx * hw,
        ay: collector.lensY - ty * hw,
        bx: collector.x + tx * hw,
        by: collector.lensY + ty * hw,
      };
    },

    updateMovingCollectors(elapsedTime) {
      for (let i = 0; i < this.collectors.length; i += 1) {
        const c = this.collectors[i];
        if (!c.moving || !c.trackKey) {
          continue;
        }
        const track = this.tracks[c.trackKey];
        if (!track) {
          continue;
        }
        // Smooth ping-pong rail oscillation across the crevasse bridge
        const speedOverride =
          c.trackKey === "west"
            ? this.trackSpeedOverrides.west
            : c.trackKey === "east"
              ? this.trackSpeedOverrides.east
              : null;
        const speed = typeof speedOverride === "number" ? speedOverride : track.speed;
        const u = 0.5 + 0.46 * Math.sin(elapsedTime * speed * Math.PI * 2 + track.phaseOffset);
        const sample = sampleTrack(track, u);
        // Complex harmonic vertical wave on Level 2 High-Pressure Finale tracks
        const waveAmp = this.finaleTracks ? (c.trackKey === "west" ? 26 : 32) : 0;
        const waveY = waveAmp * Math.sin(u * Math.PI * 2 + (c.trackKey === "west" ? 0 : Math.PI));
        c.trackU = u;
        c.x = sample.x;
        c.baseY = sample.y + waveY;
        c.lensY = c.baseY - 26;
        c.slopeAngleDeg = sample.slopeAngleDeg + (waveAmp ? Math.cos(u * Math.PI * 2) * 14 : 0);
      }
    },

    // Trace one reflected ray against mirrors, collector ACTIVE surfaces, ground & edges
    traceSegment(ox, oy, dx, dy, strength, bounce, visited, screenW, screenH) {
      const cfg = global.GAME_CONFIG.optics;
      const mirrors = global.HeliostatSystem ? global.HeliostatSystem.mirrors : [];
      const solids =
        global.Environment && global.GAME_STATE.entities.world
          ? global.GAME_STATE.entities.world.groundBlocks
          : [];

      let bestT = intersectViewport(ox, oy, dx, dy, screenW, screenH);
      let hitType = "edge";
      let hitObj = null;
      let hitActiveFront = false;
      let hitAlignment = 1;

      // Check heliostat mirrors for multi-bounce chains
      for (let i = 0; i < mirrors.length; i += 1) {
        const m = mirrors[i];
        if (visited.has(m.id)) {
          continue;
        }
        const t = intersectRayCircle(ox, oy, dx, dy, m.x, m.pivotY, cfg.mirrorHitRadius);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = "mirror";
          hitObj = m;
          hitActiveFront = false;
        }
      }

      // Check solar collector ACTIVE receiving surface segments
      for (let i = 0; i < this.collectors.length; i += 1) {
        const c = this.collectors[i];
        const geom = this.getCollectorGeometry(c);
        const t = intersectRaySegment(ox, oy, dx, dy, geom.ax, geom.ay, geom.bx, geom.by);
        if (t !== null && t < bestT) {
          bestT = t;
          hitObj = c;
          const dot = dx * geom.nx + dy * geom.ny;
          if (dot < -0.08) {
            // Intersects the glowing front ACTIVE surface!
            hitType = "collector";
            hitActiveFront = true;
            hitAlignment = Math.min(1, -dot * 1.15);
          } else {
            // Hits rear metallic shield — blocks beam without charging collector
            hitType = "collector-back";
            hitActiveFront = false;
          }
        }
      }

      // Check solid ground blocks (snow impact flare)
      for (let i = 0; i < solids.length; i += 1) {
        const g = solids[i];
        const t = intersectRayRect(ox, oy, dx, dy, g.x, g.y, g.w, g.h);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = "ground";
          hitObj = g;
          hitActiveFront = false;
        }
      }

      const ex = ox + dx * bestT;
      const ey = oy + dy * bestT;

      this.reflectedBeams.push({
        x1: ox,
        y1: oy,
        x2: ex,
        y2: ey,
        dx,
        dy,
        strength,
        bounce,
        hitType,
      });

      if (hitType === "collector" && hitActiveFront && hitObj) {
        hitObj.hitThisFrame = true;
        hitObj.hitStrength = Math.max(hitObj.hitStrength, strength * hitAlignment);
        hitObj.hitX = ex;
        hitObj.hitY = ey;
      } else if (hitType === "collector-back" && hitObj) {
        hitObj.hitBackThisFrame = true;
      } else if (hitType === "mirror" && hitObj && bounce < cfg.maxBounces) {
        const normal = global.HeliostatSystem.getMirrorNormal(hitObj);
        const refl = reflectVector(dx, dy, normal.x, normal.y);
        if (refl.dot < -0.05) {
          this.litMirrorIds.add(hitObj.id);
          const nextVisited = new Set(visited);
          nextVisited.add(hitObj.id);
          this.traceSegment(
            hitObj.x,
            hitObj.pivotY,
            refl.x,
            refl.y,
            strength * cfg.beamAttenuation,
            bounce + 1,
            nextVisited,
            screenW,
            screenH
          );
        }
      }
    },

    spawnGlowMote(collector) {
      // Bound mote particle pool for silky 60fps performance
      if (this.glowMotes.length >= 60) {
        this.glowMotes.shift();
      }
      this.glowMotes.push({
        x: collector.x + (Math.random() - 0.5) * collector.halfW * 1.6,
        y: collector.lensY - 2,
        vx: (Math.random() - 0.5) * 18,
        vy: -24 - Math.random() * 28,
        r: 1.5 + Math.random() * 2.4,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        color: collector.energized ? "#98ffd6" : "#ffe69e",
      });
    },

    update(dt) {
      const cfg = global.GAME_CONFIG.optics;
      const state = global.GAME_STATE;
      const sun = global.SunSystem;
      const heliostats = global.HeliostatSystem;

      // Move rail-mounted collectors continuously along crevasse bridge tracks
      this.updateMovingCollectors(state.elapsedTime);

      this.primaryBeams = [];
      this.reflectedBeams = [];
      this.litMirrorIds = new Set();

      for (let i = 0; i < this.collectors.length; i += 1) {
        this.collectors[i].hitThisFrame = false;
        this.collectors[i].hitBackThisFrame = false;
        this.collectors[i].hitStrength = 0;
      }

      if (!sun || !heliostats) {
        this.syncToState();
        return;
      }

      const screenW = state.screen.width;
      const screenH = state.screen.height;

      // Cast primary sunlight ray from live sun position to each heliostat mirror
      for (let i = 0; i < heliostats.mirrors.length; i += 1) {
        const m = heliostats.mirrors[i];
        const inRay = sun.getIncomingRay(m.x, m.pivotY);
        const normal = heliostats.getMirrorNormal(m);
        const refl = reflectVector(inRay.x, inRay.y, normal.x, normal.y);

        if (refl.dot < -0.05) {
          const incidenceFactor = Math.min(1, -refl.dot * 1.15);
          const strength = Math.max(0.18, inRay.intensity * incidenceFactor);

          this.litMirrorIds.add(m.id);
          this.primaryBeams.push({
            x1: sun.x,
            y1: sun.y,
            x2: m.x,
            y2: m.pivotY,
            strength,
            mirrorId: m.id,
          });

          const visited = new Set([m.id]);
          this.traceSegment(
            m.x,
            m.pivotY,
            refl.x,
            refl.y,
            strength,
            1,
            visited,
            screenW,
            screenH
          );
        }
      }

      // Smooth illumination glow, luminous motes, and active charging
      for (let i = 0; i < this.collectors.length; i += 1) {
        const c = this.collectors[i];
        const targetGlow = c.energized ? 1 : c.hitThisFrame ? Math.max(0.55, c.hitStrength) : 0;
        c.glowIntensity += (targetGlow - c.glowIntensity) * Math.min(1, dt * 8);

        if (c.hitThisFrame || c.energized) {
          c.moteTimer += dt;
          if (c.moteTimer >= (c.energized ? 0.14 : 0.1)) {
            c.moteTimer = 0;
            this.spawnGlowMote(c);
          }
        }

        if (state.status === global.GAME_STATUS.PLAYING) {
          // Puzzle targets are governed by PuzzleSystem continuous-lock hold timers
          const managedByPuzzle =
            global.PuzzleSystem &&
            c.isPuzzleTarget &&
            global.PuzzleSystem.definition &&
            global.PuzzleSystem.definition.requiredIds.includes(c.id);

          if (!managedByPuzzle) {
            if (c.hitThisFrame) {
              if (!c.energized) {
                c.charge = Math.min(1, c.charge + cfg.chargeRate * c.hitStrength * dt);
                if (c.charge >= 1) {
                  c.energized = true;
                  const bonus = c.points || (c.moving ? cfg.movingCollectorPoints : cfg.collectorPoints);
                  state.score += bonus;
                  if (state.score > state.highScore) {
                    state.highScore = state.score;
                  }
                  if (typeof global.showNotification === "function") {
                    global.showNotification(
                      `${c.id} (${c.name}) fully energized! (+${bonus})`,
                      2.8
                    );
                  }
                }
              }
            } else if (!c.energized) {
              c.charge = Math.max(0, c.charge - cfg.decayRate * dt);
            }
          }
        }
      }

      // Animate luminous illumination motes
      for (let i = this.glowMotes.length - 1; i >= 0; i -= 1) {
        const mote = this.glowMotes[i];
        mote.life += dt;
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        if (mote.life >= mote.maxLife) {
          this.glowMotes.splice(i, 1);
        }
      }

      this.syncToState();
    },

    renderTracks(ctx) {
      ["west", "east"].forEach((key) => {
        const track = this.tracks[key];
        if (!track) {
          return;
        }
        const midX = (track.x1 + track.x2) / 2;
        const midY = (track.y1 + track.y2) / 2 - track.bow;
        const rider = this.collectors.find((c) => c.trackKey === key);
        const isLit = Boolean(rider && (rider.hitThisFrame || rider.energized));

        ctx.save();

        // Anchor rail pylons seated onto each crevasse rim
        [
          { x: track.x1, y: track.y1 },
          { x: track.x2, y: track.y2 },
        ].forEach((pt) => {
          ctx.fillStyle = "#223b52";
          ctx.fillRect(pt.x - 4, pt.y - 6, 8, 44);
          ctx.fillStyle = "#7be2f5";
          ctx.beginPath();
          ctx.arc(pt.x, pt.y - 6, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // Dark structural cable / rail underside (follows complex wave on Level 2 Finale)
        const sampleCount = this.finaleTracks ? 24 : 1;
        const drawCurve = (yOffset) => {
          ctx.beginPath();
          if (!this.finaleTracks) {
            ctx.moveTo(track.x1, track.y1 + yOffset);
            ctx.quadraticCurveTo(midX, midY + yOffset, track.x2, track.y2 + yOffset);
          } else {
            const waveAmp = key === "west" ? 26 : 32;
            const phase = key === "west" ? 0 : Math.PI;
            for (let s = 0; s <= sampleCount; s += 1) {
              const u = s / sampleCount;
              const pt = sampleTrack(track, u);
              const wy = waveAmp * Math.sin(u * Math.PI * 2 + phase);
              if (s === 0) ctx.moveTo(pt.x, pt.y + wy + yOffset);
              else ctx.lineTo(pt.x, pt.y + wy + yOffset);
            }
          }
          ctx.stroke();
        };

        ctx.strokeStyle = "rgba(18, 48, 72, 0.85)";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        drawCurve(0);

        // Frosted cyan rail guide gleam (illuminates gold/emerald while shuttle is lit!)
        ctx.strokeStyle =
          rider && rider.energized
            ? "rgba(134, 255, 208, 0.9)"
            : isLit
              ? "rgba(255, 224, 132, 0.88)"
              : this.finaleTracks
                ? "rgba(255, 198, 128, 0.72)"
                : "rgba(164, 232, 250, 0.68)";
        ctx.lineWidth = isLit ? 3 : 2;
        drawCurve(-1);

        ctx.restore();
      });
    },

    renderCollectors(ctx, state) {
      const t = state.elapsedTime;

      this.collectors.forEach((c) => {
        const pulse = Math.sin(t * 3.4 + c.x * 0.015) * 0.5 + 0.5;
        const geom = this.getCollectorGeometry(c);
        const lit = c.hitThisFrame || c.energized;
        const plateAngle = ((c.normalAngleDeg + c.slopeAngleDeg * 0.45) * Math.PI) / 180 + Math.PI / 2;

        ctx.save();

        // Support mount (rail carriage for moving shuttles, steel tower for static collectors)
        if (c.moving) {
          ctx.fillStyle = "#1c3448";
          ctx.beginPath();
          ctx.roundRect(c.x - 14, c.baseY - 6, 28, 12, 4);
          ctx.fill();
          ctx.strokeStyle = "#8ce0f8";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Tiny glowing carriage guide wheels
          ctx.fillStyle = lit ? "#ffe69e" : "#7be2f5";
          ctx.beginPath();
          ctx.arc(c.x - 8, c.baseY, 2.8, 0, Math.PI * 2);
          ctx.arc(c.x + 8, c.baseY, 2.8, 0, Math.PI * 2);
          ctx.fill();

          // Short hydraulic neck up to active receiver panel
          ctx.strokeStyle = "#62829e";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(c.x, c.baseY - 5);
          ctx.lineTo(c.x, c.lensY + 6);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#1c3448";
          ctx.beginPath();
          ctx.roundRect(c.x - 16, c.baseY - 8, 32, 8, 3);
          ctx.fill();

          ctx.fillStyle = "#3c5a74";
          ctx.beginPath();
          ctx.moveTo(c.x - 10, c.baseY - 6);
          ctx.lineTo(c.x - 4, c.lensY + 8);
          ctx.lineTo(c.x + 4, c.lensY + 8);
          ctx.lineTo(c.x + 10, c.baseY - 6);
          ctx.closePath();
          ctx.fill();
        }

        // Expanding glowing illumination bloom & ripple rings when receiving sunlight!
        if (c.glowIntensity > 0.04) {
          const glowR = (c.energized ? 52 : 42) + pulse * 14 * c.glowIntensity;
          const aura = ctx.createRadialGradient(c.x, c.lensY, 4, c.x, c.lensY, glowR);
          aura.addColorStop(
            0,
            c.energized
              ? `rgba(140, 255, 212, ${0.82 * c.glowIntensity})`
              : `rgba(255, 232, 136, ${0.78 * c.glowIntensity})`
          );
          aura.addColorStop(
            0.48,
            c.energized
              ? `rgba(72, 224, 182, ${0.34 * c.glowIntensity})`
              : `rgba(255, 198, 92, ${0.32 * c.glowIntensity})`
          );
          aura.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(c.x, c.lensY, glowR, 0, Math.PI * 2);
          ctx.fill();

          // Concentric animated halo ring while actively illuminated
          if (c.hitThisFrame || c.energized) {
            const rippleR = 20 + ((t * 1.4 + c.x * 0.01) % 1) * 26;
            const rippleAlpha = (1 - (rippleR - 20) / 26) * 0.58;
            ctx.strokeStyle = c.energized
              ? `rgba(166, 255, 222, ${rippleAlpha})`
              : `rgba(255, 234, 152, ${rippleAlpha})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(c.x, c.lensY, rippleR, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Oriented receiver panel: metallic rear casing + glowing ACTIVE front crystal surface
        ctx.save();
        ctx.translate(c.x, c.lensY);
        ctx.rotate(plateAngle);

        // Dark rear shield (non-receiving side)
        ctx.fillStyle = "#1f3548";
        ctx.beginPath();
        ctx.roundRect(-c.halfW - 2, 0, (c.halfW + 2) * 2, 9, [2, 2, 5, 5]);
        ctx.fill();

        // Active glowing front aperture surface
        const activeGrad = ctx.createLinearGradient(-c.halfW, -6, c.halfW, 0);
        if (c.energized) {
          activeGrad.addColorStop(0, "#72f5c8");
          activeGrad.addColorStop(0.5, "#f0fff9");
          activeGrad.addColorStop(1, "#5ce8b6");
        } else if (c.hitThisFrame) {
          activeGrad.addColorStop(0, "#ffcf6a");
          activeGrad.addColorStop(0.5, "#fffef0");
          activeGrad.addColorStop(1, "#ffca5c");
        } else {
          activeGrad.addColorStop(0, "#3b7fa1");
          activeGrad.addColorStop(0.5, "#a6e2f8");
          activeGrad.addColorStop(1, "#3b7fa1");
        }
        ctx.fillStyle = activeGrad;
        ctx.beginPath();
        ctx.roundRect(-c.halfW, -5, c.halfW * 2, 6, 3);
        ctx.fill();

        // Crisp aperture frame highlight
        ctx.strokeStyle = c.energized ? "#caffec" : lit ? "#fff6d2" : "rgba(182, 232, 248, 0.68)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        // Thin circular charge meter tucked neatly around center
        if (c.charge > 0) {
          ctx.strokeStyle = c.energized ? "#a6ffe0" : "#ffd274";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(c.x, c.lensY, c.halfW + 6, -Math.PI / 2, -Math.PI / 2 + c.charge * Math.PI * 2);
          ctx.stroke();
        }

        // Exact beam intersection hot-spot flare on the active surface
        if (c.hitThisFrame) {
          const spot = ctx.createRadialGradient(c.hitX, c.hitY, 1, c.hitX, c.hitY, 14);
          spot.addColorStop(0, "#ffffff");
          spot.addColorStop(0.45, "rgba(255, 232, 138, 0.85)");
          spot.addColorStop(1, "rgba(255, 214, 112, 0)");
          ctx.fillStyle = spot;
          ctx.beginPath();
          ctx.arc(c.hitX, c.hitY, 14, 0, Math.PI * 2);
          ctx.fill();
        }

        // Compact status badge during play
        if (state.status === global.GAME_STATUS.PLAYING) {
          const pct = Math.round(c.charge * 100);
          const tag = c.energized
            ? `${c.id} FULL`
            : c.hitThisFrame
              ? `${c.id} LIT ${pct}%`
              : `${c.id} ${pct}%`;
          ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillStyle = c.energized ? "#9efad7" : c.hitThisFrame ? "#ffe9a3" : "#d8effa";
          ctx.fillText(tag, c.x, c.lensY - 19);
        }

        // Store geom usage cleanly (kept here for easy visual debugging)
        void geom;
        ctx.restore();
      });

      // Render rising luminous motes from illuminated collectors
      if (this.glowMotes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        this.glowMotes.forEach((mote) => {
          const alpha = Math.max(0, 1 - mote.life / mote.maxLife);
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = mote.color;
          ctx.beginPath();
          ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }
    },

    renderBeams(ctx, state) {
      const t = state.elapsedTime;
      const shimmer = 0.92 + Math.sin(t * 7.5) * 0.08;

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.lineCap = "round";

      // 1. Subtle atmospheric incoming sunlight shafts (sun -> lit mirrors)
      this.primaryBeams.forEach((b) => {
        const alpha = 0.14 * b.strength * shimmer;
        const grad = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
        grad.addColorStop(0, `rgba(255, 236, 178, ${alpha * 1.4})`);
        grad.addColorStop(1, `rgba(255, 224, 132, ${alpha * 0.6})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 248, 214, ${alpha * 1.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      });

      // 2. Crisp multi-pass reflected sunlight beams
      this.reflectedBeams.forEach((b) => {
        const s = b.strength * shimmer;

        ctx.strokeStyle = `rgba(255, 206, 102, ${0.24 * s})`;
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 230, 142, ${0.58 * s})`;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 252, 232, ${0.95 * s})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Lightweight traveling photon pulses gliding along reflected beam
        for (let p = 0; p < 2; p += 1) {
          const u = (t * 0.72 + p * 0.5 + b.bounce * 0.2) % 1;
          const px = b.x1 + (b.x2 - b.x1) * u;
          const py = b.y1 + (b.y2 - b.y1) * u;
          ctx.fillStyle = `rgba(255, 254, 236, ${0.86 * s})`;
          ctx.beginPath();
          ctx.arc(px, py, 2.6 + s * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Impact caustic glint on ground, active collector, or cool spark on rear casing
        if (b.hitType === "ground" || b.hitType === "collector") {
          const r = b.hitType === "collector" ? 28 * s : 16 * s;
          const flare = ctx.createRadialGradient(b.x2, b.y2, 2, b.x2, b.y2, Math.max(4, r));
          flare.addColorStop(0, `rgba(255, 252, 232, ${0.95 * s})`);
          flare.addColorStop(0.45, `rgba(255, 214, 112, ${0.58 * s})`);
          flare.addColorStop(1, "rgba(255, 214, 112, 0)");
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, Math.max(4, r), 0, Math.PI * 2);
          ctx.fill();
        } else if (b.hitType === "collector-back") {
          ctx.fillStyle = "rgba(182, 224, 245, 0.72)";
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 3. Pivot lens glint on every sunlit mirror
      if (global.HeliostatSystem) {
        global.HeliostatSystem.mirrors.forEach((m) => {
          if (!this.litMirrorIds.has(m.id)) {
            return;
          }
          const flare = ctx.createRadialGradient(m.x, m.pivotY, 2, m.x, m.pivotY, 22);
          flare.addColorStop(0, "rgba(255, 252, 228, 0.92)");
          flare.addColorStop(0.45, "rgba(255, 218, 128, 0.42)");
          flare.addColorStop(1, "rgba(255, 218, 128, 0)");
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(m.x, m.pivotY, 22, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.restore();
    },

    drawDebugBounds(ctx) {
      ctx.save();
      this.collectors.forEach((c) => {
        const geom = this.getCollectorGeometry(c);
        // Active receiving surface line (emerald)
        ctx.setLineDash([]);
        ctx.strokeStyle = c.hitThisFrame ? "#ffe680" : "#5ef2be";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(geom.ax, geom.ay);
        ctx.lineTo(geom.bx, geom.by);
        ctx.stroke();

        // Outward normal arrow showing active face orientation
        ctx.strokeStyle = "rgba(154, 255, 218, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(c.x, c.lensY);
        ctx.lineTo(c.x + geom.nx * 20, c.lensY + geom.ny * 20);
        ctx.stroke();
      });
      ctx.restore();
    },
  };

  global.OpticsSystem = OpticsSystem;
  global.reflectVector = reflectVector;
  global.intersectRaySegment = intersectRaySegment;
})(window);
