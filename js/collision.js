/* Glacier Heliostat - Accurate Platform, Bridge & Crevasse Collision System (Phase 5) */

(function (global) {
  "use strict";

  const CollisionSystem = {
    // Generic AABB intersection test
    rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    },

    // Evaluate exact quadratic Bezier top walkway Y for a curved crevasse bridge
    getBridgeSurfaceY(bridge, x) {
      const span = bridge.x2 - bridge.x1;
      if (span <= 0) {
        return bridge.y1;
      }
      const midY = (bridge.y1 + bridge.y2) / 2 - bridge.archDrop;
      const u = Math.min(1, Math.max(0, (x - bridge.x1) / span));
      const inv = 1 - u;
      return inv * inv * bridge.y1 + 2 * inv * u * midY + u * u * bridge.y2;
    },

    // Resolve horizontal movement against solid cliff/ice block sides
    resolveHorizontal(body, dx, solids, worldWidth) {
      body.x += dx;
      const sideMargin = 12;

      // Clamp to outer screen walls
      if (body.x < sideMargin) {
        body.x = sideMargin;
        body.vx = 0;
      } else if (body.x + body.w > worldWidth - sideMargin) {
        body.x = worldWidth - sideMargin - body.w;
        body.vx = 0;
      }

      // Solid cliff faces (ground blocks) prevent walking through crevasse walls
      for (let i = 0; i < solids.length; i += 1) {
        const s = solids[i];
        if (!s.solidSides) {
          continue;
        }
        // Ignore shallow lip contact so player smoothly steps onto the very top surface
        const lipForgiveness = 8;
        if (
          this.rectsOverlap(
            body.x,
            body.y,
            body.w,
            body.h - lipForgiveness,
            s.x,
            s.y,
            s.w,
            s.h
          )
        ) {
          if (dx > 0) {
            body.x = s.x - body.w;
            body.vx = 0;
          } else if (dx < 0) {
            body.x = s.x + s.w;
            body.vx = 0;
          }
        }
      }
    },

    // Swept vertical landing check prevents tunneling through narrow ledges & bridges
    resolveVertical(body, dy, platforms, bridges) {
      const prevFootY = body.y + body.h;
      body.y += dy;
      const nextFootY = body.y + body.h;

      // Do not snap to one-way surfaces while traveling upward
      if (body.vy < 0) {
        return null;
      }

      const centerX = body.x + body.w * 0.5;
      const footHalfW = body.w * 0.42;
      const topSlop = 8;
      const snapSlack = 2;
      const candidates = [];

      // Solid ground blocks, elevated platforms, and narrow icy ledges
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (centerX + footHalfW > p.x && centerX - footHalfW < p.x + p.w) {
          if (prevFootY <= p.y + topSlop && nextFootY >= p.y - snapSlack) {
            candidates.push({
              id: p.id,
              kind: p.kind,
              surface: p.surface || "snow",
              y: p.y,
              isBridge: false,
            });
          }
        }
      }

      // Active (non-collapsed) crevasse bridges
      for (let i = 0; i < bridges.length; i += 1) {
        const br = bridges[i];
        if (br.state === "broken") {
          continue;
        }
        // Strict horizontal edges on open-gap bridges so players drop cleanly into crevasses
        const pad = br.edgePad !== undefined ? br.edgePad : 2;
        if (centerX + pad >= br.x1 && centerX - pad <= br.x2) {
          const surfaceY = this.getBridgeSurfaceY(br, centerX);
          const bridgeSlop = br.type === "arch" ? 13 : 6;
          if (prevFootY <= surfaceY + bridgeSlop && nextFootY >= surfaceY - snapSlack) {
            candidates.push({
              id: br.id,
              kind: "bridge",
              surface: br.surface || "bridge",
              y: surfaceY,
              isBridge: true,
              fragile: Boolean(br.fragile),
            });
          }
        }
      }

      if (candidates.length === 0) {
        return null;
      }

      // Choose the highest crossed surface (prevents snapping down through an upper ledge)
      candidates.sort((a, b) => a.y - b.y);
      const best = candidates[0];
      body.y = best.y - body.h;
      body.vy = 0;
      return best;
    },

    // Detect when the player has entered a dangerous crevasse drop zone
    checkCrevasseDanger(body, crevasses) {
      const centerX = body.x + body.w * 0.5;
      const footY = body.y + body.h;

      for (let i = 0; i < crevasses.length; i += 1) {
        const c = crevasses[i];
        if (centerX > c.x + 2 && centerX < c.x + c.w - 2 && footY > c.topY + 14) {
          return c;
        }
      }
      return null;
    },

    // Project contact shadow onto the nearest solid surface directly below the player
    findShadowSurfaceY(x, footY, platforms, bridges) {
      let best = null;
      const consider = (y) => {
        if (y >= footY - 8 && (best === null || y < best)) {
          best = y;
        }
      };

      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (x >= p.x && x <= p.x + p.w) {
          consider(p.y);
        }
      }

      for (let i = 0; i < bridges.length; i += 1) {
        const br = bridges[i];
        if (br.state === "broken") {
          continue;
        }
        if (x >= br.x1 && x <= br.x2) {
          consider(this.getBridgeSurfaceY(br, x));
        }
      }

      return best;
    },

    // Full step helper for the explorer character
    moveAndCollide(body, dt, worldWidth) {
      const env = global.Environment;
      if (!env) {
        body.x += body.vx * dt;
        body.y += body.vy * dt;
        return { landed: null, crevasse: null };
      }

      const platforms = env.getPlatforms();
      const bridges = env.getBridges();
      const crevasses = env.getCrevasses();

      // 1. Horizontal axis with solid cliff wall resolution
      this.resolveHorizontal(body, body.vx * dt, platforms, worldWidth);

      // 2. Vertical axis with swept top-surface collision across platforms, ledges & bridges
      const landed = this.resolveVertical(body, body.vy * dt, platforms, bridges);

      // 3. Dangerous crevasse entry check (only when not standing on an intact bridge)
      const crevasse = landed ? null : this.checkCrevasseDanger(body, crevasses);

      return { landed, crevasse };
    },
  };

  global.CollisionSystem = CollisionSystem;
})(window);
