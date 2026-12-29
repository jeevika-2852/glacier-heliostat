/* Glacier Heliostat - 2D Sunlight Reflection & Collector Optics (Phase 8) */

(function (global) {
  "use strict";

  // Solar collectors placed cleanly on free terrain across the icefield
  const COLLECTOR_DEFS = Object.freeze([
    Object.freeze({
      id: "C1",
      name: "West Receiver",
      x: 310,
      baseY: 522,
      lensY: 472,
    }),
    Object.freeze({
      id: "C2",
      name: "Central Receiver",
      x: 716,
      baseY: 508,
      lensY: 458,
    }),
    Object.freeze({
      id: "C3",
      name: "East Receiver",
      x: 992,
      baseY: 522,
      lensY: 472,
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
    primaryBeams: [], // Direct sun -> mirror rays
    reflectedBeams: [], // Mirror -> mirror / collector / terrain rays
    litMirrorIds: new Set(),

    init() {
      this.reset();
      return this;
    },

    reset() {
      this.collectors = COLLECTOR_DEFS.map((def) => ({
        ...def,
        charge: 0,
        energized: false,
        hitThisFrame: false,
        hitStrength: 0,
      }));
      this.primaryBeams = [];
      this.reflectedBeams = [];
      this.litMirrorIds = new Set();
      this.syncToState();
    },

    syncToState() {
      global.GAME_STATE.entities.targets = this.collectors.map((c) => ({
        id: c.id,
        name: c.name,
        x: c.x,
        baseY: c.baseY,
        lensY: c.lensY,
        charge: Math.round(c.charge * 100),
        energized: c.energized,
        hit: c.hitThisFrame,
      }));
    },

    getEnergizedCount() {
      return this.collectors.filter((c) => c.energized).length;
    },

    // Trace one reflected ray against mirrors, collectors, solid ground & screen bounds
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
        }
      }

      // Check solar collectors
      for (let i = 0; i < this.collectors.length; i += 1) {
        const c = this.collectors[i];
        const t = intersectRayCircle(ox, oy, dx, dy, c.x, c.lensY, cfg.collectorHitRadius);
        if (t !== null && t < bestT) {
          bestT = t;
          hitType = "collector";
          hitObj = c;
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

      if (hitType === "collector" && hitObj) {
        hitObj.hitThisFrame = true;
        hitObj.hitStrength = Math.max(hitObj.hitStrength, strength);
      } else if (hitType === "mirror" && hitObj && bounce < cfg.maxBounces) {
        const normal = global.HeliostatSystem.getMirrorNormal(hitObj);
        const refl = reflectVector(dx, dy, normal.x, normal.y);
        // Only reflect if hitting the glossy front side of the next mirror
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

    update(dt) {
      const cfg = global.GAME_CONFIG.optics;
      const state = global.GAME_STATE;
      const sun = global.SunSystem;
      const heliostats = global.HeliostatSystem;

      this.primaryBeams = [];
      this.reflectedBeams = [];
      this.litMirrorIds = new Set();

      for (let i = 0; i < this.collectors.length; i += 1) {
        this.collectors[i].hitThisFrame = false;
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

        // Mirror catches sunlight cleanly on its reflective front face (dot < 0)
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

      // Charge / cool down solar collectors during active gameplay
      if (state.status === global.GAME_STATUS.PLAYING) {
        for (let i = 0; i < this.collectors.length; i += 1) {
          const c = this.collectors[i];
          if (c.hitThisFrame) {
            if (!c.energized) {
              c.charge = Math.min(1, c.charge + cfg.chargeRate * c.hitStrength * dt);
              if (c.charge >= 1) {
                c.energized = true;
                state.score += cfg.collectorPoints;
                if (state.score > state.highScore) {
                  state.highScore = state.score;
                }
                if (typeof global.showNotification === "function") {
                  global.showNotification(
                    `${c.id} (${c.name}) fully energized! (+${cfg.collectorPoints})`,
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

      this.syncToState();
    },

    renderCollectors(ctx, state) {
      const t = state.elapsedTime;

      this.collectors.forEach((c) => {
        const pulse = Math.sin(t * 3.1 + c.x * 0.01) * 0.5 + 0.5;
        const lit = c.hitThisFrame || c.energized;

        ctx.save();

        // Anchored steel receiver tower
        ctx.fillStyle = "#1c3448";
        ctx.beginPath();
        ctx.roundRect(c.x - 16, c.baseY - 8, 32, 8, 3);
        ctx.fill();

        ctx.fillStyle = "#3c5a74";
        ctx.beginPath();
        ctx.moveTo(c.x - 10, c.baseY - 6);
        ctx.lineTo(c.x - 4, c.lensY + 12);
        ctx.lineTo(c.x + 4, c.lensY + 12);
        ctx.lineTo(c.x + 10, c.baseY - 6);
        ctx.closePath();
        ctx.fill();

        // Ambient glow behind lens when hit or energized
        if (lit || c.charge > 0.02) {
          const r = c.energized ? 44 + pulse * 10 : 28 + c.charge * 18;
          const aura = ctx.createRadialGradient(c.x, c.lensY, 4, c.x, c.lensY, r);
          aura.addColorStop(
            0,
            c.energized ? "rgba(130, 255, 206, 0.72)" : "rgba(255, 224, 128, 0.68)"
          );
          aura.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(c.x, c.lensY, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Outer metallic cradle ring
        ctx.strokeStyle = c.energized ? "#8ef7cc" : lit ? "#ffd878" : "#6b8ba6";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(c.x, c.lensY, 16, 0, Math.PI * 2);
        ctx.stroke();

        // Progress charge arc around lens ring
        if (c.charge > 0) {
          ctx.strokeStyle = c.energized ? "#a6ffe0" : "#ffd274";
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(c.x, c.lensY, 20, -Math.PI / 2, -Math.PI / 2 + c.charge * Math.PI * 2);
          ctx.stroke();
        }

        // Inner faceted solar crystal orb
        const orbGrad = ctx.createRadialGradient(c.x - 3, c.lensY - 3, 2, c.x, c.lensY, 12);
        if (c.energized) {
          orbGrad.addColorStop(0, "#f2fff9");
          orbGrad.addColorStop(0.6, "#6ef2c2");
          orbGrad.addColorStop(1, "#1e8f76");
        } else if (lit) {
          orbGrad.addColorStop(0, "#fffdf0");
          orbGrad.addColorStop(0.6, "#ffd26a");
          orbGrad.addColorStop(1, "#c47d24");
        } else {
          orbGrad.addColorStop(0, "#9ecce0");
          orbGrad.addColorStop(0.6, "#3a7698");
          orbGrad.addColorStop(1, "#163850");
        }
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(c.x, c.lensY, 11.5, 0, Math.PI * 2);
        ctx.fill();

        // Compact collector label underneath base when playing
        if (state.status === global.GAME_STATUS.PLAYING) {
          ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillStyle = c.energized ? "#9efad7" : "#e8f8ff";
          const pct = Math.round(c.charge * 100);
          ctx.fillText(c.energized ? `${c.id} FULL` : `${c.id} ${pct}%`, c.x, c.lensY - 32);
        }

        ctx.restore();
      });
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

        // Wide warm outer glow
        ctx.strokeStyle = `rgba(255, 206, 102, ${0.24 * s})`;
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Focused golden shaft
        ctx.strokeStyle = `rgba(255, 230, 142, ${0.58 * s})`;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Brilliant white-gold core
        ctx.strokeStyle = `rgba(255, 252, 232, ${0.95 * s})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Impact caustic glint on collector or snow surface
        if (b.hitType === "ground" || b.hitType === "collector") {
          const r = b.hitType === "collector" ? 26 * s : 16 * s;
          const flare = ctx.createRadialGradient(b.x2, b.y2, 2, b.x2, b.y2, Math.max(4, r));
          flare.addColorStop(0, `rgba(255, 252, 232, ${0.95 * s})`);
          flare.addColorStop(0.45, `rgba(255, 214, 112, ${0.55 * s})`);
          flare.addColorStop(1, "rgba(255, 214, 112, 0)");
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, Math.max(4, r), 0, Math.PI * 2);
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
      const cfg = global.GAME_CONFIG.optics;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(134, 247, 200, 0.75)";
      ctx.lineWidth = 1.3;
      this.collectors.forEach((c) => {
        ctx.beginPath();
        ctx.arc(c.x, c.lensY, cfg.collectorHitRadius, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    },
  };

  global.OpticsSystem = OpticsSystem;
  global.reflectVector = reflectVector;
})(window);
