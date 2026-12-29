/* Glacier Heliostat - Dual-Axis Heliostat Mirror System (Phase 6) */

(function (global) {
  "use strict";

  // 5 heliostat mirrors positioned across every altitude of the single-screen icefield
  const MIRROR_DEFS = Object.freeze([
    Object.freeze({
      id: "M1",
      name: "Terrace Array",
      x: 92,
      baseY: 522,
      azimuth: 24,
      elevation: 38,
    }),
    Object.freeze({
      id: "M2",
      name: "Overlook Dish",
      x: 248,
      baseY: 394,
      azimuth: 18,
      elevation: 44,
    }),
    Object.freeze({
      id: "M3",
      name: "Summit Relay",
      x: 640,
      baseY: 416,
      azimuth: 0,
      elevation: 52,
    }),
    Object.freeze({
      id: "M4",
      name: "Ridge Collector",
      x: 1084,
      baseY: 522,
      azimuth: -28,
      elevation: 36,
    }),
    Object.freeze({
      id: "M5",
      name: "Plateau Beacon",
      x: 1170,
      baseY: 374,
      azimuth: -34,
      elevation: 48,
    }),
  ]);

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function formatSigned(deg) {
    const rounded = Math.round(deg);
    return rounded > 0 ? `+${rounded}°` : `${rounded}°`;
  }

  const HeliostatSystem = {
    mirrors: [],
    activeMirrorId: null, // Set when calibrating via E key
    hoveredMirrorId: null,
    draggingMirrorId: null,
    nearestMirrorId: null,

    init() {
      this.reset();
      return this;
    },

    reset() {
      const cfg = global.GAME_CONFIG.heliostats;
      this.mirrors = MIRROR_DEFS.map((def) => ({
        ...def,
        pivotY: def.baseY - cfg.mountHeight,
        azimuth: def.azimuth,
        elevation: def.elevation,
        targetAzimuth: def.azimuth,
        targetElevation: def.elevation,
        adjusted: false,
      }));
      this.activeMirrorId = null;
      this.hoveredMirrorId = null;
      this.draggingMirrorId = null;
      this.nearestMirrorId = null;
      this.syncToState();
    },

    syncToState() {
      global.GAME_STATE.entities.mirrors = this.mirrors.map((m) => ({
        id: m.id,
        name: m.name,
        x: m.x,
        baseY: m.baseY,
        pivotY: m.pivotY,
        azimuth: Math.round(m.azimuth * 10) / 10,
        elevation: Math.round(m.elevation * 10) / 10,
        adjusted: m.adjusted,
      }));
    },

    isCalibrating() {
      return Boolean(this.activeMirrorId);
    },

    getMirrorById(id) {
      return this.mirrors.find((m) => m.id === id) || null;
    },

    // Exact mirror blade tilt angle in radians matching the drawn glass front face
    getBladeTiltRad(mirror) {
      const sign = mirror.azimuth >= 0 ? 1 : -1;
      return ((90 - mirror.elevation) * Math.PI) / 180 * sign;
    },

    // Exact 2D unit outward normal perpendicular to the reflective glass face
    getMirrorNormal(mirror) {
      const theta = this.getBladeTiltRad(mirror);
      return {
        x: Math.sin(theta),
        y: -Math.cos(theta),
      };
    },

    findNearestMirror(x, y, maxRadius) {
      let best = null;
      let bestDist = maxRadius;

      for (let i = 0; i < this.mirrors.length; i += 1) {
        const m = this.mirrors[i];
        const dist = Math.hypot(m.x - x, m.pivotY - y);
        if (dist <= bestDist) {
          bestDist = dist;
          best = m;
        }
      }
      return best;
    },

    findMirrorAtPoint(px, py) {
      const hitR = global.GAME_CONFIG.heliostats.hitRadius;
      return this.findNearestMirror(px, py, hitR);
    },

    toggleCalibration(mirrorId) {
      if (this.activeMirrorId) {
        const closing = this.getMirrorById(this.activeMirrorId);
        this.activeMirrorId = null;
        if (closing && typeof global.showNotification === "function") {
          global.showNotification(
            `${closing.id} locked · AZ ${formatSigned(closing.azimuth)}  EL ${Math.round(closing.elevation)}°`,
            2.1
          );
        }
        return false;
      }

      const target = this.getMirrorById(mirrorId || this.nearestMirrorId);
      if (!target) {
        return false;
      }

      this.activeMirrorId = target.id;
      if (typeof global.showNotification === "function") {
        global.showNotification(
          `Calibrating ${target.id} (${target.name}) · WASD/Arrows or Mouse · E to lock`,
          2.6
        );
      }
      return true;
    },

    exitCalibration() {
      if (!this.activeMirrorId) {
        return false;
      }
      const closing = this.getMirrorById(this.activeMirrorId);
      this.activeMirrorId = null;
      this.draggingMirrorId = null;
      if (closing && typeof global.showNotification === "function") {
        global.showNotification(
          `${closing.id} alignment saved · AZ ${formatSigned(closing.azimuth)}  EL ${Math.round(closing.elevation)}°`,
          2.0
        );
      }
      return true;
    },

    setMirrorAngles(mirror, nextAz, nextEl) {
      const cfg = global.GAME_CONFIG.heliostats;
      const clampedAz = clamp(nextAz, cfg.minAzimuth, cfg.maxAzimuth);
      const clampedEl = clamp(nextEl, cfg.minElevation, cfg.maxElevation);
      if (
        Math.abs(clampedAz - mirror.targetAzimuth) > 0.25 ||
        Math.abs(clampedEl - mirror.targetElevation) > 0.25
      ) {
        if (global.AudioSystem) {
          global.AudioSystem.playMirrorTick(clampedEl);
        }
      }
      mirror.targetAzimuth = clampedAz;
      mirror.targetElevation = clampedEl;
      mirror.adjusted = true;
    },

    // Maps mouse pointer offset relative to mirror pivot into smooth horizontal + vertical angles
    aimMirrorToward(mirror, px, py) {
      const cfg = global.GAME_CONFIG.heliostats;
      const dx = px - mirror.x;
      const dy = mirror.pivotY - py;

      // Horizontal mouse offset (-150..+150 px) maps linearly across full azimuth range
      const az = (dx / 150) * cfg.maxAzimuth;
      // Vertical elevation derived from pointer angle above horizontal
      const el = (Math.atan2(dy, Math.max(24, Math.abs(dx) * 0.65 + 48)) * 180) / Math.PI;
      this.setMirrorAngles(mirror, az, el);
    },

    handlePointerMove(px, py) {
      if (global.GAME_STATE.status !== global.GAME_STATUS.PLAYING) {
        this.hoveredMirrorId = null;
        return;
      }

      if (this.draggingMirrorId) {
        const m = this.getMirrorById(this.draggingMirrorId);
        if (m) {
          this.aimMirrorToward(m, px, py);
        }
        return;
      }

      const hit = this.findMirrorAtPoint(px, py);
      this.hoveredMirrorId = hit ? hit.id : null;
    },

    handlePointerDown(px, py) {
      if (global.GAME_STATE.status !== global.GAME_STATUS.PLAYING) {
        return false;
      }

      // Direct click on any mirror starts dragging it immediately
      const hit = this.findMirrorAtPoint(px, py);
      if (hit) {
        this.draggingMirrorId = hit.id;
        this.hoveredMirrorId = hit.id;
        this.aimMirrorToward(hit, px, py);
        return true;
      }

      // While in E-key calibration mode, clicking anywhere aims the active mirror
      if (this.activeMirrorId) {
        const active = this.getMirrorById(this.activeMirrorId);
        if (active) {
          this.draggingMirrorId = active.id;
          this.aimMirrorToward(active, px, py);
          return true;
        }
      }

      return false;
    },

    handlePointerUp() {
      if (this.draggingMirrorId) {
        const m = this.getMirrorById(this.draggingMirrorId);
        if (m && typeof global.showNotification === "function") {
          global.showNotification(
            `${m.id} · AZ ${formatSigned(m.targetAzimuth)}  EL ${Math.round(m.targetElevation)}°`,
            1.4
          );
        }
        this.draggingMirrorId = null;
      }
    },

    handleWheel(deltaY, px, py) {
      if (global.GAME_STATE.status !== global.GAME_STATUS.PLAYING) {
        return false;
      }
      const target =
        this.getMirrorById(this.activeMirrorId) ||
        this.findMirrorAtPoint(px, py) ||
        this.getMirrorById(this.nearestMirrorId);

      if (!target) {
        return false;
      }

      const step = global.GAME_CONFIG.heliostats.wheelStep;
      const dir = deltaY < 0 ? 1 : -1;
      this.setMirrorAngles(target, target.targetAzimuth, target.targetElevation + dir * step);
      return true;
    },

    update(dt, input) {
      const cfg = global.GAME_CONFIG.heliostats;
      const keys = (input && input.keys) || {};
      const state = global.GAME_STATE;

      if (state.status === global.GAME_STATUS.PLAYING && global.Player) {
        const px = global.Player.x + global.Player.w / 2;
        const py = global.Player.y + global.Player.h / 2;
        const nearest = this.findNearestMirror(px, py, cfg.interactRadius);
        this.nearestMirrorId = nearest ? nearest.id : null;
      } else {
        this.nearestMirrorId = null;
        if (state.status !== global.GAME_STATUS.PLAYING) {
          this.activeMirrorId = null;
          this.draggingMirrorId = null;
          this.hoveredMirrorId = null;
        }
      }

      // Keyboard dual-axis rotation when calibrating a mirror via E
      if (this.activeMirrorId && state.status === global.GAME_STATUS.PLAYING) {
        const m = this.getMirrorById(this.activeMirrorId);
        if (m) {
          const azDir = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
          const elDir = (keys.arrowup || keys.w ? 1 : 0) - (keys.arrowdown || keys.s ? 1 : 0);
          if (azDir !== 0 || elDir !== 0) {
            this.setMirrorAngles(
              m,
              m.targetAzimuth + azDir * cfg.rotateSpeed * dt,
              m.targetElevation + elDir * cfg.rotateSpeed * dt
            );
          }
        }
      }

      // Smoothly interpolate all gimbals toward target azimuth & elevation
      const blend = 1 - Math.exp(-cfg.smoothing * dt);
      for (let i = 0; i < this.mirrors.length; i += 1) {
        const m = this.mirrors[i];
        m.azimuth += (m.targetAzimuth - m.azimuth) * blend;
        m.elevation += (m.targetElevation - m.elevation) * blend;
      }

      this.syncToState();
    },

    renderMounts(ctx, state, isPlaying) {
      const t = state.elapsedTime;
      const cfg = global.GAME_CONFIG.heliostats;

      this.mirrors.forEach((m) => {
        const isActive = isPlaying && m.id === this.activeMirrorId;
        const isHovered = isPlaying && m.id === this.hoveredMirrorId;
        const isDragging = isPlaying && m.id === this.draggingMirrorId;
        const isFocused = isActive || isHovered || isDragging;
        const pulse = Math.sin(t * 2.4 + m.x * 0.02) * 0.5 + 0.5;

        ctx.save();

        // Ground focus ring when hovered, dragging, or actively calibrating
        if (isFocused) {
          ctx.strokeStyle = isActive || isDragging
            ? `rgba(255, 214, 120, ${0.65 + pulse * 0.3})`
            : "rgba(123, 226, 245, 0.72)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(m.x, m.pivotY, 38 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Subtle dashed optical normal ray showing exact combined aim direction
        const normal = this.getMirrorNormal(m);
        const rayLen = isFocused ? 86 : 46;
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = isFocused
          ? "rgba(255, 224, 140, 0.78)"
          : "rgba(154, 232, 255, 0.34)";
        ctx.lineWidth = isFocused ? 2 : 1.25;
        ctx.beginPath();
        ctx.moveTo(m.x, m.pivotY);
        ctx.lineTo(m.x + normal.x * rayLen, m.pivotY + normal.y * rayLen);
        ctx.stroke();
        ctx.restore();

        // 1. Anchored steel tripod base resting on snow
        ctx.fillStyle = "#1c3448";
        ctx.beginPath();
        ctx.roundRect(m.x - 16, m.baseY - 7, 32, 7, 3);
        ctx.fill();

        // Tripod diagonal struts
        ctx.strokeStyle = "#486780";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(m.x - 12, m.baseY - 4);
        ctx.lineTo(m.x, m.baseY - 24);
        ctx.lineTo(m.x + 12, m.baseY - 4);
        ctx.stroke();

        // Vertical mast pole
        const poleGrad = ctx.createLinearGradient(m.x - 4, 0, m.x + 4, 0);
        poleGrad.addColorStop(0, "#243e54");
        poleGrad.addColorStop(0.5, "#7496b2");
        poleGrad.addColorStop(1, "#1b3042");
        ctx.fillStyle = poleGrad;
        ctx.fillRect(m.x - 3.5, m.pivotY, 7, cfg.mountHeight - 4);

        // 2. Horizontal azimuth swivel dial collar with tick & live pointer dot
        const azNorm = m.azimuth / cfg.maxAzimuth; // -1 .. +1
        ctx.fillStyle = "#223b52";
        ctx.strokeStyle = isFocused ? "#ffd274" : "rgba(162, 224, 246, 0.52)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(m.x, m.baseY - 24, 15, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Brass azimuth indicator notch slides horizontally across swivel ring
        ctx.fillStyle = "#ffd274";
        ctx.beginPath();
        ctx.arc(m.x + azNorm * 11, m.baseY - 22, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // 3. Gimbal yoke arms & rotating mirror blade (horizontal foreshortening + vertical tilt)
        const cosAz = Math.max(0.32, Math.cos((m.azimuth * Math.PI) / 180));
        const mirrorVisualLen = cfg.mirrorLength * cosAz;
        // Mirror surface perpendicular to exact outward glass normal
        const bladeTilt = this.getBladeTiltRad(m);

        ctx.save();
        ctx.translate(m.x, m.pivotY);

        // Yoke fork
        ctx.strokeStyle = "#8ca9c2";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 4, 11, Math.PI, 0, true);
        ctx.stroke();

        // Rotate blade by vertical elevation angle
        ctx.rotate(bladeTilt);

        // Metallic rear housing
        ctx.fillStyle = "#2f475e";
        ctx.beginPath();
        ctx.roundRect(-mirrorVisualLen / 2, -2, mirrorVisualLen, cfg.mirrorThickness, 3);
        ctx.fill();

        // Reflective glass front face
        const glassGrad = ctx.createLinearGradient(-mirrorVisualLen / 2, -6, mirrorVisualLen / 2, 0);
        glassGrad.addColorStop(0, "#7cdbf2");
        glassGrad.addColorStop(0.45, "#f0fbff");
        glassGrad.addColorStop(0.75, isFocused ? "#ffe49e" : "#9be4fa");
        glassGrad.addColorStop(1, "#4aa4cc");
        ctx.fillStyle = glassGrad;
        ctx.beginPath();
        ctx.roundRect(-mirrorVisualLen / 2 + 1, -5.5, mirrorVisualLen - 2, 5, 2);
        ctx.fill();

        // Specular bevel highlight rim
        ctx.strokeStyle = isFocused ? "#fff4cf" : "#dff6ff";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-mirrorVisualLen / 2 + 1, -5.5, mirrorVisualLen - 2, 5);

        ctx.restore();

        // Central pivot brass bolt
        ctx.fillStyle = isFocused ? "#ffd274" : "#b8cedf";
        ctx.beginPath();
        ctx.arc(m.x, m.pivotY, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });
    },

    // Rendered above player & snow so alignment angles stay crystal-clear
    renderOverlays(ctx, state, isPlaying, showMirrorPromptId) {
      if (!isPlaying) {
        return;
      }

      const t = state.elapsedTime;
      const pulse = Math.sin(t * 2.8) * 0.5 + 0.5;

      this.mirrors.forEach((m) => {
        const isActive = m.id === this.activeMirrorId;
        const isHovered = m.id === this.hoveredMirrorId || m.id === this.draggingMirrorId;
        const isNearPrompt = m.id === showMirrorPromptId && !isActive;
        const isFocused = isActive || isHovered;

        const label = `${m.id} ${formatSigned(m.azimuth)} / ${Math.round(m.elevation)}°`;
        const tagY = m.pivotY - 38;

        ctx.save();
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        const tw = ctx.measureText(label).width;
        const pw = tw + 16;
        const ph = 19;

        ctx.fillStyle = isFocused ? "rgba(8, 24, 42, 0.92)" : "rgba(6, 20, 35, 0.72)";
        ctx.strokeStyle = isActive
          ? "#ffd274"
          : isHovered
            ? "#7be2f5"
            : "rgba(154, 224, 246, 0.34)";
        ctx.lineWidth = isFocused ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(m.x - pw / 2, tagY - ph / 2, pw, ph, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isActive ? "#ffe4a3" : "#e8f8ff";
        ctx.fillText(label, m.x, tagY + 0.5);

        // Floating [E] AIM badge when explorer is closest to this mirror
        if (isNearPrompt) {
          const promptY = tagY - 22 - pulse * 3;
          ctx.fillStyle = "rgba(6, 20, 35, 0.9)";
          ctx.strokeStyle = "#ffd274";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(m.x - 42, promptY - 10, 84, 20, 999);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fff4d2";
          ctx.fillText("[E] AIM", m.x, promptY + 0.5);
        }

        ctx.restore();
      });

      // Compact dual-axis alignment inspector card (shown when calibrating, hovering, or dragging)
      const inspectMirror =
        this.getMirrorById(this.activeMirrorId) ||
        this.getMirrorById(this.draggingMirrorId) ||
        this.getMirrorById(this.hoveredMirrorId);

      if (inspectMirror) {
        this.drawAlignmentCard(ctx, state.screen.height, inspectMirror);
      }
    },

    drawAlignmentCard(ctx, screenHeight, mirror) {
      const cfg = global.GAME_CONFIG.heliostats;
      const x = 18;
      const w = 264;
      const h = 92;
      const y = screenHeight - h - 54;

      const azFrac = (mirror.azimuth - cfg.minAzimuth) / (cfg.maxAzimuth - cfg.minAzimuth);
      const elFrac = (mirror.elevation - cfg.minElevation) / (cfg.maxElevation - cfg.minElevation);

      ctx.save();
      ctx.fillStyle = "rgba(6, 20, 36, 0.86)";
      ctx.strokeStyle =
        this.activeMirrorId === mirror.id ? "#ffd274" : "rgba(123, 226, 245, 0.52)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "#ffd274";
      ctx.fillText(`${mirror.id} · ${mirror.name.toUpperCase()}`, x + 12, y + 10);

      // Horizontal azimuth gauge
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "#c9eaf8";
      ctx.fillText(`HORIZ (AZ) : ${formatSigned(mirror.azimuth)}`, x + 12, y + 32);
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(x + 12, y + 47, w - 24, 5);
      ctx.fillStyle = "#7be2f5";
      ctx.fillRect(x + 12 + azFrac * (w - 32), y + 46, 8, 7);

      // Vertical elevation gauge
      ctx.fillStyle = "#c9eaf8";
      ctx.fillText(`VERT  (EL) : ${Math.round(mirror.elevation)}°`, x + 12, y + 58);
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(x + 12, y + 73, w - 24, 5);
      ctx.fillStyle = "#ffd274";
      ctx.fillRect(x + 12 + elFrac * (w - 32), y + 72, 8, 7);

      ctx.restore();
    },

    drawDebugBounds(ctx) {
      const cfg = global.GAME_CONFIG.heliostats;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(255, 210, 116, 0.45)";
      ctx.lineWidth = 1.2;
      this.mirrors.forEach((m) => {
        ctx.beginPath();
        ctx.arc(m.x, m.pivotY, cfg.interactRadius, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    },
  };

  global.HeliostatSystem = HeliostatSystem;
})(window);
