/* Glacier Heliostat - Lightweight Energy Token System (Phase 11) */

(function (global) {
  "use strict";

  // 5 lightweight energy tokens placed across terraces, narrow icy ledges & bridges
  const TOKEN_DEFS = Object.freeze([
    Object.freeze({ id: "T1", name: "Overlook Cell", x: 146, y: 370 }),
    Object.freeze({ id: "T2", name: "West Ledge Core", x: 382, y: 424 }),
    Object.freeze({ id: "T3", name: "Arch Bridge Shard", x: 416, y: 472 }),
    Object.freeze({ id: "T4", name: "Summit Step Cell", x: 590, y: 392 }),
    Object.freeze({ id: "T5", name: "East Ledge Core", x: 848, y: 410 }),
  ]);

  const TokenSystem = {
    tokens: [],
    currentWind: 0, // px/s^2 horizontal gust acceleration
    windPhase: 0,
    nearestTokenId: null,
    frostSparks: [],

    init() {
      this.reset();
      return this;
    },

    reset() {
      const cfg = global.GAME_CONFIG.tokens;
      this.tokens = TOKEN_DEFS.map((def) => ({
        id: def.id,
        name: def.name,
        x: def.x,
        y: def.y,
        w: cfg.width,
        h: cfg.height,
        vx: 0,
        vy: 0,
        rot: 0,
        spin: 0,
        onGround: false,
        surfaceType: "snow",
        groundType: "air",
        inCrevasse: false,
        secured: false,
        lost: false,
        nearEdge: false,
        dangerPulse: 0,
      }));
      this.currentWind = 0;
      this.windPhase = 0;
      this.nearestTokenId = null;
      this.frostSparks = [];
      this.syncToState();
    },

    syncToState() {
      const secured = this.tokens.filter((t) => t.secured).length;
      const lost = this.tokens.filter((t) => t.lost).length;
      const alive = this.tokens.length - lost;

      global.GAME_STATE.entities.tokens = this.tokens.map((t) => ({
        id: t.id,
        x: Math.round(t.x),
        y: Math.round(t.y),
        vx: Math.round(t.vx),
        vy: Math.round(t.vy),
        onGround: t.onGround,
        surfaceType: t.surfaceType,
        inCrevasse: t.inCrevasse,
        secured: t.secured,
        lost: t.lost,
      }));

      global.GAME_STATE.tokensSummary = {
        total: this.tokens.length,
        secured,
        lost,
        alive,
        wind: Math.round(this.currentWind),
      };
    },

    getSecuredCount() {
      return this.tokens.filter((t) => t.secured).length;
    },

    getLostCount() {
      return this.tokens.filter((t) => t.lost).length;
    },

    getActiveCount() {
      return this.tokens.filter((t) => !t.lost).length;
    },

    findNearestToken(x, y, maxRadius) {
      let best = null;
      let bestDist = maxRadius;

      for (let i = 0; i < this.tokens.length; i += 1) {
        const tok = this.tokens[i];
        if (tok.lost || tok.secured) {
          continue;
        }
        const dist = Math.hypot(tok.x + tok.w / 2 - x, tok.y + tok.h / 2 - y);
        if (dist <= bestDist) {
          bestDist = dist;
          best = tok;
        }
      }
      return best;
    },

    secureToken(tokenId) {
      const tok = this.tokens.find((t) => t.id === (tokenId || this.nearestTokenId));
      if (!tok || tok.lost || tok.secured) {
        return false;
      }

      const cfg = global.GAME_CONFIG.tokens;
      tok.secured = true;
      tok.vx = 0;
      tok.vy = 0;
      tok.inCrevasse = false;
      tok.spin = 0;

      const state = global.GAME_STATE;
      state.score += cfg.securePoints;
      if (state.score > state.highScore) {
        state.highScore = state.score;
      }

      this.spawnSparks(tok.x + tok.w / 2, tok.y + tok.h / 2, "#8ef7cc", 12);
      if (global.AudioSystem) {
        global.AudioSystem.playTokenSecure();
      }
      if (typeof global.showNotification === "function") {
        global.showNotification(`${tok.id} (${tok.name}) secured & shielded! (+${cfg.securePoints})`, 2.4);
      }

      this.syncToState();
      return true;
    },

    spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 35 + Math.random() * 75;
        this.frostSparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 25,
          r: 1.6 + Math.random() * 2.2,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.28,
          color,
        });
      }
    },

    // Check if an unanchored token is near the edge of its supporting surface
    isNearDropEdge(tok) {
      if (!tok.onGround || !global.Environment) {
        return false;
      }
      const cx = tok.x + tok.w / 2;
      const platforms = global.Environment.getPlatforms();
      const surf = platforms.find((p) => p.id === tok.groundType);
      if (surf) {
        return cx - surf.x < 16 || surf.x + surf.w - cx < 16;
      }
      const br = global.Environment.getBridges().find((b) => b.id === tok.groundType);
      if (br) {
        return br.state === "cracking" || cx - br.x1 < 18 || br.x2 - cx < 18;
      }
      return false;
    },

    update(dt, elapsedTime) {
      const cfg = global.GAME_CONFIG.tokens;
      const state = global.GAME_STATE;
      const worldW = state.screen.width;
      const collision = global.CollisionSystem;
      const env = global.Environment;
      const player = global.Player;

      // Sync wind acceleration from WindSystem (falls back to gentle internal wave)
      if (global.WindSystem) {
        this.currentWind = global.WindSystem.windAccel;
      } else {
        this.windPhase = elapsedTime * cfg.windCycleSpeed;
        const gustWave = Math.sin(this.windPhase) * 0.6 + Math.sin(this.windPhase * 2.3) * 0.4;
        this.currentWind = cfg.windBaseAccel * Math.sign(gustWave || 1) * 0.35 + gustWave * cfg.windGustAccel;
      }

      // Track nearest securable token to the explorer
      if (state.status === global.GAME_STATUS.PLAYING && player) {
        const px = player.x + player.w / 2;
        const py = player.y + player.h / 2;
        const near = this.findNearestToken(px, py, cfg.secureRadius);
        this.nearestTokenId = near ? near.id : null;
      } else {
        this.nearestTokenId = null;
      }

      const platforms = env ? env.getPlatforms() : [];
      const bridges = env ? env.getBridges() : [];
      const crevasses = env ? env.getCrevasses() : [];

      for (let i = 0; i < this.tokens.length; i += 1) {
        const tok = this.tokens[i];
        if (tok.lost) {
          continue;
        }

        // Secured tokens hover softly in place protected by an energy shield
        if (tok.secured) {
          tok.rot = Math.sin(elapsedTime * 2.2 + i) * 0.14;
          tok.nearEdge = false;
          tok.dangerPulse = 0;
          continue;
        }

        // Keep tokens settled on their spawn surfaces while on the main menu
        if (state.status !== global.GAME_STATUS.PLAYING) {
          if (collision) {
            tok.vy = Math.min(tok.vy + cfg.gravity * dt, cfg.maxFallSpeed);
            const res = collision.moveAndCollide(tok, dt, worldW);
            if (res.landed) {
              tok.onGround = true;
              tok.surfaceType = res.landed.surface || "snow";
              tok.groundType = res.landed.id;
              tok.vy = 0;
            }
          }
          continue;
        }

        // 1. Player-to-token lightweight push collision
        if (player && collision) {
          if (
            collision.rectsOverlap(
              player.x,
              player.y,
              player.w,
              player.h,
              tok.x,
              tok.y,
              tok.w,
              tok.h
            )
          ) {
            const pCx = player.x + player.w / 2;
            const tCx = tok.x + tok.w / 2;
            const pushDir = tCx >= pCx ? 1 : -1;
            const transferSpeed = Math.max(85, Math.abs(player.vx) * cfg.pushStrength);
            tok.vx = pushDir * Math.max(Math.abs(tok.vx), transferSpeed);
            tok.vy = Math.min(tok.vy, -95);
            tok.spin = pushDir * 4.2;
          }
        }

        // 2. Alpine wind gust pushes exposed lightweight tokens (stronger on slick ice & bridges!)
        tok.shieldedByPlayer = Boolean(
          global.WindSystem && global.WindSystem.isTokenShielded(tok)
        );
        const shieldMult = tok.shieldedByPlayer ? 0.18 : 1.0;

        if (tok.onGround) {
          const surfaceWindFactor =
            tok.surfaceType === "ice" ? 0.85 : tok.surfaceType === "bridge" ? 0.56 : 0.24;
          tok.vx += this.currentWind * surfaceWindFactor * shieldMult * dt;

          // Surface friction slows tokens on snow, glides smoothly on ice
          const drag = tok.surfaceType === "ice" ? 26 : tok.surfaceType === "bridge" ? 88 : 185;
          const step = drag * dt;
          if (Math.abs(tok.vx) <= step) {
            tok.vx = 0;
          } else {
            tok.vx -= Math.sign(tok.vx) * step;
          }
        } else {
          // Mid-air drift while falling through gusts
          tok.vx += this.currentWind * 0.36 * shieldMult * dt;
        }

        // Clamp horizontal speed so lightweight tokens stay readable
        tok.vx = Math.max(-280, Math.min(280, tok.vx));

        // 3. Gravity (accelerates inside dangerous crevasses)
        const grav = tok.inCrevasse ? cfg.gravity * cfg.crevasseGravityMultiplier : cfg.gravity;
        tok.vy = Math.min(tok.vy + grav * dt, cfg.maxFallSpeed);

        const prevVy = tok.vy;
        const wasInCrevasse = tok.inCrevasse;

        // 4. Separate-axis collision detection using shared CollisionSystem
        if (collision) {
          collision.resolveHorizontal(tok, tok.vx * dt, platforms, worldW);
          const landed = collision.resolveVertical(tok, tok.vy * dt, platforms, bridges);

          if (landed) {
            // Subtle elastic hop on fast landing
            if (!tok.onGround && prevVy > 220) {
              tok.vy = -prevVy * cfg.bounce;
              tok.onGround = false;
              this.spawnSparks(tok.x + tok.w / 2, landed.y, "#dff6ff", 3);
            } else {
              tok.onGround = true;
              tok.vy = 0;
            }
            tok.surfaceType = landed.surface || "snow";
            tok.groundType = landed.id;
            tok.inCrevasse = false;
            tok.spin = tok.vx * 0.025;
          } else {
            tok.onGround = false;
            const crev = collision.checkCrevasseDanger(tok, crevasses);
            tok.inCrevasse = Boolean(crev);
            tok.groundType = crev ? crev.id : "air";
            tok.surfaceType = "air";
          }
        } else {
          tok.x += tok.vx * dt;
          tok.y += tok.vy * dt;
        }

        // Subtle tumble rotation proportional to velocity
        tok.rot += (tok.onGround ? tok.vx * 0.015 : tok.spin + Math.sign(tok.vx || 1) * 1.6) * dt;

        // First frame dropping into a crevasse triggers danger pulse
        if (tok.inCrevasse && !wasInCrevasse) {
          tok.dangerPulse = 1;
          this.spawnSparks(tok.x + tok.w / 2, tok.y + tok.h / 2, "#ff9a9a", 5);
        }

        tok.nearEdge = this.isNearDropEdge(tok);
        if (tok.dangerPulse > 0) {
          tok.dangerPulse = Math.max(0, tok.dangerPulse - dt * 1.5);
        }

        // Token lost in the abyss beneath the crevasse
        if (tok.y > cfg.lostY) {
          tok.lost = true;
          tok.inCrevasse = true;
          if (global.WindSystem && typeof global.WindSystem.markTokenLost === "function") {
            global.WindSystem.markTokenLost();
          }
          state.dangerFlash = Math.max(state.dangerFlash, 0.55);
          if (typeof global.showNotification === "function") {
            global.showNotification(`Hazard! Energy token ${tok.id} fell into the crevasse!`, 2.6);
          }

          // Check critical token failure condition immediately
          const aliveCount = this.getActiveCount();
          const ps = global.PuzzleSystem;
          const reqTokens = ps && ps.definition ? ps.definition.requiredTokens || 0 : 0;
          const maxLost = ps && ps.definition && typeof ps.definition.maxLostTokens === "number"
            ? ps.definition.maxLostTokens
            : null;
          if (
            (reqTokens > 0 && aliveCount < reqTokens) ||
            (maxLost !== null && this.getLostCount() > maxLost)
          ) {
            if (typeof global.triggerFailure === "function") {
              global.triggerFailure(
                `Too many critical energy tokens were lost (${aliveCount} remaining, ${reqTokens || this.tokens.length - maxLost} required).`,
                "Critical Tokens Lost"
              );
            }
          }
        }
      }

      // Animate frost spark particles
      for (let i = this.frostSparks.length - 1; i >= 0; i -= 1) {
        const sp = this.frostSparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 190 * dt;
        if (sp.life >= sp.maxLife) {
          this.frostSparks.splice(i, 1);
        }
      }

      this.syncToState();
    },

    render(ctx, state) {
      const t = state.elapsedTime;
      const isPlaying = state.status === global.GAME_STATUS.PLAYING;
      const pulse = Math.sin(t * 3.8) * 0.5 + 0.5;

      // Subtle wind breeze streaks showing current push direction on slick ledges
      if (isPlaying && Math.abs(this.currentWind) > 25) {
        const dir = Math.sign(this.currentWind);
        const alpha = Math.min(0.32, Math.abs(this.currentWind) / 280);
        ctx.save();
        ctx.strokeStyle = `rgba(210, 245, 255, ${alpha})`;
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        for (let i = 0; i < 6; i += 1) {
          const sx = ((t * 140 * dir + i * 230) % 1280 + 1280) % 1280;
          const sy = 355 + (i % 3) * 42;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + dir * (28 + (i % 2) * 18), sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw each energy token
      this.tokens.forEach((tok, idx) => {
        if (tok.lost) {
          return;
        }

        const cx = tok.x + tok.w / 2;
        const cy = tok.y + tok.h / 2 + Math.sin(t * 3.2 + idx * 1.1) * (tok.secured ? 3.2 : 1.5);
        const isDanger = tok.inCrevasse || tok.nearEdge;
        const isNearPrompt = isPlaying && tok.id === this.nearestTokenId;

        ctx.save();

        // Soft ground contact shadow when close to a platform
        if (global.Environment && typeof global.Environment.findShadowSurfaceY === "function") {
          const sy = global.Environment.findShadowSurfaceY(cx, tok.y + tok.h);
          if (sy !== null && sy - (tok.y + tok.h) < 90) {
            const scale = Math.max(0.3, 1 - (sy - (tok.y + tok.h)) / 95);
            ctx.fillStyle = `rgba(4, 18, 32, ${0.3 * scale})`;
            ctx.beginPath();
            ctx.ellipse(cx, sy + 1, 9 * scale, 3 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Ambient energy halo
        const haloR = tok.secured ? 24 + pulse * 4 : isDanger ? 22 + pulse * 6 : 18 + pulse * 4;
        const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, haloR);
        if (tok.secured) {
          halo.addColorStop(0, "rgba(134, 255, 208, 0.72)");
          halo.addColorStop(1, "rgba(134, 255, 208, 0)");
        } else if (isDanger) {
          halo.addColorStop(0, "rgba(255, 128, 112, 0.72)");
          halo.addColorStop(1, "rgba(255, 128, 112, 0)");
        } else {
          halo.addColorStop(0, "rgba(103, 226, 250, 0.68)");
          halo.addColorStop(1, "rgba(103, 226, 250, 0)");
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Faceted lightweight energy crystal capsule
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tok.rot);

        ctx.fillStyle = tok.secured ? "#6ef2c2" : isDanger ? "#ff9e82" : "#6ce4fa";
        ctx.strokeStyle = "#f4fdff";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7.5, -2);
        ctx.lineTo(5.5, 9);
        ctx.lineTo(-5.5, 9);
        ctx.lineTo(-7.5, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner bright white-gold energy filament
        ctx.fillStyle = tok.secured ? "#effff8" : "#fff7d6";
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Protective energy dome ring when secured
        if (tok.secured) {
          ctx.strokeStyle = "rgba(142, 247, 204, 0.72)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, 14, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Floating [E] SECURE prompt when explorer stands beside token
        if (isNearPrompt) {
          const py = cy - 26 - pulse * 3;
          ctx.fillStyle = "rgba(6, 20, 35, 0.88)";
          ctx.strokeStyle = "#7be2f5";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(cx - 42, py - 9, 84, 18, 999);
          ctx.fill();
          ctx.stroke();
          ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#e8f8ff";
          ctx.fillText("[E] SECURE", cx, py + 0.5);
        } else if (tok.shieldedByPlayer && isPlaying) {
          ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = "center";
          ctx.fillStyle = "#8ef7cc";
          ctx.fillText("SHELTERED", cx, cy - 18);
        } else if (isDanger && isPlaying) {
          ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffb4a8";
          ctx.fillText(tok.inCrevasse ? "FALLING!" : "EDGE!", cx, cy - 18);
        }

        ctx.restore();
      });

      // Render frost spark particles
      if (this.frostSparks.length > 0) {
        ctx.save();
        this.frostSparks.forEach((sp) => {
          const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }
    },

    drawDebugBounds(ctx) {
      ctx.save();
      ctx.lineWidth = 1.2;
      this.tokens.forEach((tok) => {
        if (tok.lost) {
          return;
        }
        ctx.strokeStyle = tok.secured
          ? "#6ef2c2"
          : tok.inCrevasse
            ? "#ff7a7a"
            : "#7be2f5";
        ctx.strokeRect(tok.x, tok.y, tok.w, tok.h);

        // Velocity vector line
        if (Math.hypot(tok.vx, tok.vy) > 4) {
          ctx.beginPath();
          ctx.moveTo(tok.x + tok.w / 2, tok.y + tok.h / 2);
          ctx.lineTo(tok.x + tok.w / 2 + tok.vx * 0.2, tok.y + tok.h / 2 + tok.vy * 0.2);
          ctx.stroke();
        }
      });
      ctx.restore();
    },
  };

  global.TokenSystem = TokenSystem;
})(window);
