/* Glacier Heliostat - Alpine Explorer Player Character (Phase 4) */

(function (global) {
  "use strict";

  const Player = {
    x: 140,
    y: 472,
    w: 28,
    h: 50,
    vx: 0,
    vy: 0,
    facing: 1, // 1 = right, -1 = left
    onGround: false,
    groundType: "air",
    surfaceType: "air",
    inCrevasse: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    animState: "idle", // "idle" | "walk" | "jump" | "fall" | "interact"
    animTime: 0,
    interactTimer: 0,
    nearestInteractableId: null,
    nearestMirrorId: null,
    nearestTokenId: null,
    interactions: 0,
    safeX: 140,
    safeY: 472,
    stepTimer: 0,
    snowPuffs: [],
    pulseRings: [],

    init() {
      const cfg = global.GAME_CONFIG.player;
      this.w = cfg.width;
      this.h = cfg.height;
      this.reset();
      return this;
    },

    reset() {
      const cfg = global.GAME_CONFIG.player;
      this.x = cfg.spawnX;
      this.y = cfg.spawnY;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = true;
      this.groundType = "west-terrace";
      this.surfaceType = "snow";
      this.inCrevasse = false;
      this.coyoteTimer = cfg.coyoteTime;
      this.jumpBufferTimer = 0;
      this.animState = "idle";
      this.animTime = 0;
      this.interactTimer = 0;
      this.nearestInteractableId = null;
      this.nearestMirrorId = null;
      this.nearestTokenId = null;
      this.interactions = 0;
      this.safeX = cfg.spawnX;
      this.safeY = cfg.spawnY;
      this.stepTimer = 0;
      this.snowPuffs = [];
      this.pulseRings = [];
      this.syncToState();
    },

    syncToState() {
      global.GAME_STATE.entities.player = {
        x: this.x,
        y: this.y,
        w: this.w,
        h: this.h,
        vx: this.vx,
        vy: this.vy,
        facing: this.facing,
        onGround: this.onGround,
        groundType: this.groundType,
        surfaceType: this.surfaceType,
        inCrevasse: this.inCrevasse,
        animState: this.animState,
        interactions: this.interactions,
      };
    },

    queueJump() {
      this.jumpBufferTimer = global.GAME_CONFIG.player.jumpBufferTime;
    },

    triggerInteract() {
      // If currently calibrating a mirror, E locks it and returns to walking
      if (global.HeliostatSystem && global.HeliostatSystem.isCalibrating()) {
        this.interactTimer = 0.25;
        global.HeliostatSystem.toggleCalibration();
        this.syncToState();
        return true;
      }

      this.interactTimer = 0.36;
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h * 0.44;
      this.pulseRings.push({ x: cx, y: cy, r: 8, maxR: 56, alpha: 0.9 });

      // Prefer whichever interactive target is closest (token vs mirror mount vs expedition object)
      if (this.nearestTokenId && global.TokenSystem) {
        if (global.TokenSystem.secureToken(this.nearestTokenId)) {
          this.interactions += 1;
          this.syncToState();
          return true;
        }
      }

      if (this.nearestMirrorId && global.HeliostatSystem) {
        global.HeliostatSystem.toggleCalibration(this.nearestMirrorId);
        this.syncToState();
        return true;
      }

      if (!global.Environment || !this.nearestInteractableId) {
        return false;
      }

      const result = global.Environment.interactWith(this.nearestInteractableId);
      if (result && result.ok) {
        this.interactions += 1;
        if (result.firstTime) {
          global.GAME_STATE.score += result.points || 50;
          if (global.GAME_STATE.score > global.GAME_STATE.highScore) {
            global.GAME_STATE.highScore = global.GAME_STATE.score;
          }
        }
        this.spawnBurst(result.x, result.y - 24, result.color || "#ffd274", 12);
        if (typeof global.showNotification === "function") {
          global.showNotification(result.message, 2.8);
        }
        this.syncToState();
        return true;
      }

      return false;
    },

    spawnSnowPuff(x, y, count) {
      for (let i = 0; i < count; i += 1) {
        this.snowPuffs.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y - 2,
          vx: (Math.random() - 0.5) * 75,
          vy: -18 - Math.random() * 48,
          r: 2 + Math.random() * 3.2,
          life: 0,
          maxLife: 0.32 + Math.random() * 0.24,
          color: "#e8f8ff",
        });
      }
    },

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const speed = 42 + Math.random() * 88;
        this.snowPuffs.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 20,
          r: 2 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.25,
          color,
        });
      }
    },

    update(dt, input, elapsedTime) {
      const cfg = global.GAME_CONFIG.player;
      const worldW = global.GAME_STATE.screen.width;
      const keys = (input && input.keys) || {};

      // Passive idle animation when on menu screen
      if (global.GAME_STATE.status !== global.GAME_STATUS.PLAYING) {
        this.animTime += dt;
        this.animState = "idle";
        this.nearestInteractableId = null;
        this.nearestMirrorId = null;
        this.nearestTokenId = null;
        this.updateEffects(dt);
        this.syncToState();
        return;
      }

      // While calibrating a mirror with E, hold explorer steady in focused interact pose
      if (global.HeliostatSystem && global.HeliostatSystem.isCalibrating()) {
        const activeMirror = global.HeliostatSystem.getMirrorById(
          global.HeliostatSystem.activeMirrorId
        );
        if (activeMirror) {
          this.facing = activeMirror.x >= this.x + this.w / 2 ? 1 : -1;
        }
        this.vx = 0;
        this.animState = "interact";
        this.animTime += dt;
        this.updateEffects(dt, elapsedTime);
        this.syncToState();
        return;
      }

      // Horizontal input (A/D and Left/Right arrow keys)
      const moveLeft = Boolean(keys.arrowleft || keys.a);
      const moveRight = Boolean(keys.arrowright || keys.d);
      const moveDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

      if (moveDir !== 0) {
        this.facing = moveDir;
      }

      const surfCfg =
        (this.onGround && global.GAME_CONFIG.surfaces[this.surfaceType]) ||
        global.GAME_CONFIG.surfaces.snow;
      const accel = (this.onGround ? cfg.accelGround : cfg.accelAir) * surfCfg.accelMult;
      const decel = (this.onGround ? cfg.decelGround : cfg.decelAir) * surfCfg.decelMult;
      const maxSpeed = cfg.maxSpeed * surfCfg.maxSpeedMult;

      if (moveDir !== 0) {
        const reversingOnIce =
          this.onGround && this.surfaceType === "ice" && Math.sign(this.vx) === -moveDir && Math.abs(this.vx) > 90;
        if (reversingOnIce && Math.random() < 0.35) {
          this.spawnSnowPuff(this.x + this.w / 2, this.y + this.h, 1);
        }
        this.vx += moveDir * accel * dt;
        if (Math.abs(this.vx) > maxSpeed) {
          this.vx = Math.sign(this.vx) * maxSpeed;
        }
      } else {
        const step = decel * dt;
        if (Math.abs(this.vx) <= step) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * step;
        }
      }

      // Timers for responsive platforming
      if (this.onGround) {
        this.coyoteTimer = cfg.coyoteTime;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.interactTimer > 0) {
        this.interactTimer = Math.max(0, this.interactTimer - dt);
      }

      // Execute buffered jump if grounded or within coyote window
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.vy = cfg.jumpVelocity;
        this.onGround = false;
        this.groundType = "air";
        this.surfaceType = "air";
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.spawnSnowPuff(this.x + this.w / 2, this.y + this.h, 6);
        if (global.AudioSystem) {
          global.AudioSystem.playJump();
        }
      }

      // Subtle sideways push on explorer during strong alpine wind gusts
      if (global.WindSystem && global.WindSystem.phase === "gust") {
        const wFactor = global.GAME_CONFIG.wind.playerGustFactor;
        const groundResist = this.onGround && this.surfaceType === "snow" ? 0.5 : 1.0;
        this.vx += global.WindSystem.windAccel * wFactor * groundResist * dt;
      }

      // Gravity (intensifies slightly once falling inside a deep crevasse)
      const grav = this.inCrevasse ? cfg.gravity * cfg.crevasseGravityMultiplier : cfg.gravity;
      this.vy = Math.min(this.vy + grav * dt, cfg.maxFallSpeed);

      const wasOnGround = this.onGround;
      const wasInCrevasse = this.inCrevasse;

      // Accurate separated-axis collision across ground walls, platforms, ledges, bridges & crevasses
      const collision = global.CollisionSystem
        ? global.CollisionSystem.moveAndCollide(this, dt, worldW)
        : { landed: null, crevasse: null };

      const landed = collision.landed;
      const inCrevasse = Boolean(collision.crevasse);

      if (landed) {
        const impactVy = this.vy;
        this.onGround = true;
        this.inCrevasse = false;
        this.groundType = landed.id;
        this.surfaceType = landed.surface || "snow";

        // Notify fragile ice bridges when stepped on so they shake & collapse
        if (landed.isBridge && landed.fragile && global.Environment) {
          global.Environment.stepOnBridge(landed.id);
        }

        // Save last solid non-bridge footing for safe crevasse recovery
        if (landed.kind === "ground" || landed.kind === "platform") {
          this.safeX = this.x;
          this.safeY = this.y;
        }

        if (!wasOnGround && impactVy > 180) {
          this.spawnSnowPuff(this.x + this.w / 2, landed.y, 7);
          if (global.AudioSystem) {
            global.AudioSystem.playLand(Math.min(1, impactVy / 650));
          }
        }
      } else {
        this.onGround = false;
        this.groundType = inCrevasse ? collision.crevasse.id : "air";
        this.surfaceType = "air";
        this.inCrevasse = inCrevasse;
      }

      // Warn briefly the moment the explorer drops past a crevasse rim
      if (this.inCrevasse && !wasInCrevasse) {
        global.GAME_STATE.dangerFlash = 0.7;
        if (global.AudioSystem) {
          global.AudioSystem.playHazardHit();
        }
        if (typeof global.showNotification === "function") {
          global.showNotification("Falling into crevasse!", 1.5);
        }
      }

      // Abyss recovery when falling out the bottom of a crevasse
      if (this.y > cfg.respawnY) {
        const state = global.GAME_STATE;
        state.crevasseFalls += 1;
        state.lives = Math.max(0, state.lives - 1);
        state.dangerFlash = 0.95;

        this.x = this.safeX;
        this.y = this.safeY - 12;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.inCrevasse = false;

        // Restore collapsed bridges so the explorer is never stranded
        if (global.Environment && typeof global.Environment.resetBridges === "function") {
          global.Environment.resetBridges();
        }

        this.spawnSnowPuff(this.x + this.w / 2, this.y + this.h, 12);

        if (state.lives === 0) {
          if (typeof global.triggerFailure === "function") {
            global.triggerFailure(
              "You lost your final life falling into a glacial crevasse.",
              "Claimed by the Crevasse"
            );
          }
        } else if (typeof global.showNotification === "function") {
          global.showNotification(
            `Recovered from crevasse (${state.lives} ${state.lives === 1 ? "life" : "lives"} left)`,
            2.4
          );
        }
      }

      // Footstep snow puffs while running across snow
      if (this.onGround && Math.abs(this.vx) > 65) {
        this.stepTimer += dt;
        if (this.stepTimer >= 0.22) {
          this.stepTimer = 0;
          this.spawnSnowPuff(this.x + this.w / 2 - this.facing * 5, this.y + this.h, 2);
        }
      } else {
        this.stepTimer = 0;
      }

      // Nearest interactable / heliostat mirror / energy token (only show ONE closest [E] prompt)
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;
      let nearObj = null;
      let nearObjDist = Infinity;
      let nearMirror = null;
      let nearMirrorDist = Infinity;
      let nearToken = null;
      let nearTokenDist = Infinity;

      if (global.Environment && typeof global.Environment.findNearestInteractable === "function") {
        nearObj = global.Environment.findNearestInteractable(cx, cy, cfg.interactRadius);
        if (nearObj) {
          nearObjDist = Math.hypot(nearObj.x - cx, nearObj.y - 22 - cy);
        }
      }

      if (global.HeliostatSystem && typeof global.HeliostatSystem.findNearestMirror === "function") {
        const mRadius = global.GAME_CONFIG.heliostats.interactRadius;
        nearMirror = global.HeliostatSystem.findNearestMirror(cx, cy, mRadius);
        if (nearMirror) {
          nearMirrorDist = Math.hypot(nearMirror.x - cx, nearMirror.pivotY - cy);
        }
      }

      if (global.TokenSystem && typeof global.TokenSystem.findNearestToken === "function") {
        const tRadius = global.GAME_CONFIG.tokens.secureRadius;
        nearToken = global.TokenSystem.findNearestToken(cx, cy, tRadius);
        if (nearToken) {
          nearTokenDist = Math.hypot(nearToken.x + nearToken.w / 2 - cx, nearToken.y + nearToken.h / 2 - cy);
        }
      }

      if (nearToken && nearTokenDist <= nearMirrorDist && nearTokenDist <= nearObjDist) {
        this.nearestTokenId = nearToken.id;
        this.nearestMirrorId = null;
        this.nearestInteractableId = null;
      } else if (nearMirror && nearMirrorDist <= nearObjDist) {
        this.nearestMirrorId = nearMirror.id;
        this.nearestTokenId = null;
        this.nearestInteractableId = null;
      } else if (nearObj) {
        this.nearestInteractableId = nearObj.id;
        this.nearestTokenId = null;
        this.nearestMirrorId = null;
      } else {
        this.nearestTokenId = null;
        this.nearestMirrorId = null;
        this.nearestInteractableId = null;
      }

      // Choose animation state cleanly
      if (this.interactTimer > 0) {
        this.animState = "interact";
      } else if (!this.onGround) {
        this.animState = this.vy < 0 ? "jump" : "fall";
      } else if (Math.abs(this.vx) > 20) {
        this.animState = "walk";
      } else {
        this.animState = "idle";
      }

      this.animTime += dt * (this.animState === "walk" ? 1 + Math.abs(this.vx) / cfg.maxSpeed : 1);
      this.updateEffects(dt, elapsedTime);
      this.syncToState();
    },

    updateEffects(dt) {
      for (let i = this.snowPuffs.length - 1; i >= 0; i -= 1) {
        const p = this.snowPuffs[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        if (p.life >= p.maxLife) {
          this.snowPuffs.splice(i, 1);
        }
      }

      for (let i = this.pulseRings.length - 1; i >= 0; i -= 1) {
        const ring = this.pulseRings[i];
        ring.r += 160 * dt;
        ring.alpha = Math.max(0, 1 - ring.r / ring.maxR);
        if (ring.r >= ring.maxR) {
          this.pulseRings.splice(i, 1);
        }
      }
    },

    render(ctx, state) {
      const t = state.elapsedTime;

      // Render interaction pulse rings
      ctx.save();
      this.pulseRings.forEach((ring) => {
        ctx.strokeStyle = `rgba(255, 214, 120, ${ring.alpha})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();

      // Render footstep snow puffs & interaction sparks
      ctx.save();
      this.snowPuffs.forEach((p) => {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // Soft ground contact shadow projected straight onto nearest surface below
      this.drawContactShadow(ctx);

      const cx = this.x + this.w / 2;
      const footY = this.y + this.h;
      const walkPhase = this.animState === "walk" ? Math.sin(this.animTime * 8.5) : 0;
      const bob =
        this.animState === "walk"
          ? Math.abs(Math.cos(this.animTime * 8.5)) * -3
          : Math.sin(this.animTime * 2.4) * 1.4;
      const stretchY = this.animState === "jump" ? 1.07 : this.animState === "fall" ? 0.96 : 1;
      const stretchX = 1 / stretchY;

      ctx.save();
      ctx.translate(cx, footY);
      ctx.scale(this.facing * stretchX, stretchY);

      // Dynamic trailing alpine scarf
      this.drawScarf(ctx, bob, t);

      // Back leg
      this.drawLeg(ctx, -4, -15 + bob, -walkPhase * 0.6, "#14293d", "#0b1a29");

      // Expedition backpack with miniature brass heliostat disc
      ctx.fillStyle = "#4b5a69";
      ctx.beginPath();
      ctx.roundRect(-15, -36 + bob, 11, 20, 4);
      ctx.fill();
      ctx.fillStyle = "#ffd274";
      ctx.strokeStyle = "#fff5d2";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(-11, -28 + bob, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Warm terracotta/amber insulated parka torso (pops cleanly against blue ice)
      const parkaGrad = ctx.createLinearGradient(-8, -36 + bob, 10, -14 + bob);
      parkaGrad.addColorStop(0, "#f27e43");
      parkaGrad.addColorStop(1, "#b84523");
      ctx.fillStyle = parkaGrad;
      ctx.beginPath();
      ctx.roundRect(-9, -36 + bob, 18, 23, 6);
      ctx.fill();

      // Cream expedition chest stripe
      ctx.fillStyle = "#f2f6f9";
      ctx.fillRect(-8, -25 + bob, 16, 3.5);

      // Front leg
      this.drawLeg(ctx, 4, -15 + bob, walkPhase * 0.6, "#1d3852", "#0f2233");

      // Hood & fur trim
      ctx.fillStyle = "#d95b2b";
      ctx.beginPath();
      ctx.arc(0, -42 + bob, 10.5, 0, Math.PI * 2);
      ctx.fill();

      // Fur-lined hood rim
      ctx.strokeStyle = "#eff4f8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(2.5, -42 + bob, 8.2, -1.35, 1.35);
      ctx.stroke();

      // Face oval
      ctx.fillStyle = "#f3cfb0";
      ctx.beginPath();
      ctx.arc(3.5, -42 + bob, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // Reflective cyan glacier goggles
      ctx.fillStyle = "#162d42";
      ctx.beginPath();
      ctx.roundRect(1, -45.5 + bob, 10.5, 5.2, 2.2);
      ctx.fill();
      ctx.fillStyle = "#7be2f5";
      ctx.beginPath();
      ctx.roundRect(2.2, -44.6 + bob, 8.2, 3.4, 1.4);
      ctx.fill();
      // Subtle specular glint on goggles
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.fillRect(3.2, -44.2 + bob, 3, 1.2);

      // Front arm (reaches forward when interacting, swings when running, lifts on jump)
      let armAngle = walkPhase * 0.55;
      if (this.animState === "jump") {
        armAngle = -1.15;
      } else if (this.animState === "fall") {
        armAngle = -0.65;
      } else if (this.animState === "interact") {
        armAngle = -0.95;
      }
      ctx.save();
      ctx.translate(2, -31 + bob);
      ctx.rotate(armAngle);
      ctx.strokeStyle = "#d95b2b";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12);
      ctx.stroke();
      // Insulated glove
      ctx.fillStyle = "#1d3852";
      ctx.beginPath();
      ctx.arc(0, 13, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Small golden flare at glove tip when interacting
      if (this.animState === "interact") {
        ctx.fillStyle = "rgba(255, 218, 128, 0.9)";
        ctx.beginPath();
        ctx.arc(0, 15, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    },

    drawLeg(ctx, offsetX, hipY, angle, legColor, bootColor) {
      ctx.save();
      ctx.translate(offsetX, hipY);
      ctx.rotate(angle);
      ctx.strokeStyle = legColor;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 11);
      ctx.stroke();

      ctx.fillStyle = bootColor;
      ctx.beginPath();
      ctx.roundRect(-3.5, 9, 8.5, 5.5, 2);
      ctx.fill();
      ctx.restore();
    },

    drawScarf(ctx, bob, t) {
      const flutter = Math.sin(t * 7.5) * 4;
      const windPull = Math.abs(this.vx) * 0.04;
      const tailLen = 14 + windPull;
      const drop = this.animState === "jump" ? 8 : this.animState === "fall" ? -8 : 2;

      ctx.save();
      ctx.strokeStyle = "#5ed8f0";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-2, -34 + bob);
      ctx.quadraticCurveTo(-8 - windPull * 0.4, -33 + bob + flutter * 0.5, -tailLen, -31 + bob + drop + flutter);
      ctx.stroke();

      // Scarf collar wrap
      ctx.fillStyle = "#5ed8f0";
      ctx.beginPath();
      ctx.roundRect(-7, -36 + bob, 14, 4.5, 2);
      ctx.fill();
      ctx.restore();
    },

    drawContactShadow(ctx) {
      if (!global.Environment || typeof global.Environment.findShadowSurfaceY !== "function") {
        return;
      }
      const cx = this.x + this.w / 2;
      const footY = this.y + this.h;
      const surfaceY = global.Environment.findShadowSurfaceY(cx, footY);
      if (surfaceY === null) {
        return;
      }
      const dist = Math.max(0, surfaceY - footY);
      if (dist > 220) {
        return;
      }
      const scale = Math.max(0.35, 1 - dist / 240);
      ctx.save();
      ctx.fillStyle = `rgba(4, 18, 32, ${0.34 * scale})`;
      ctx.beginPath();
      ctx.ellipse(cx, surfaceY + 1, 15 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },

    drawDebugBounds(ctx) {
      const cfg = global.GAME_CONFIG.player;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(134, 239, 172, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(this.x, this.y, this.w, this.h);

      // Interaction radius circle
      ctx.strokeStyle = "rgba(255, 210, 116, 0.45)";
      ctx.beginPath();
      ctx.arc(this.x + this.w / 2, this.y + this.h / 2, cfg.interactRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
  };

  global.Player = Player;
})(window);
