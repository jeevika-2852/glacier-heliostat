/* Glacier Heliostat - Professional Frosted-Ice HUD Controller (Phase 16) */

(function (global) {
  "use strict";

  function formatSigned(deg) {
    const r = Math.round(deg);
    return r > 0 ? `+${r}°` : `${r}°`;
  }

  const HudUI = {
    root: null,
    els: {},
    updateAccum: 0,
    mounted: false,

    init() {
      this.root = document.getElementById("game-hud");
      if (!this.root) {
        this.mounted = false;
        return this;
      }

      this.els = {
        levelCode: document.getElementById("hud-level-code"),
        levelName: document.getElementById("hud-level-name"),
        score: document.getElementById("hud-score"),

        timeValue: document.getElementById("hud-time-value"),
        timePeriod: document.getElementById("hud-time-period"),
        timeBar: document.getElementById("hud-time-bar"),

        sunPct: document.getElementById("hud-sun-pct"),
        sunMeta: document.getElementById("hud-sun-meta"),

        mirrorStatus: document.getElementById("hud-mirror-status"),
        mirrorMeta: document.getElementById("hud-mirror-meta"),

        collectorPct: document.getElementById("hud-collector-pct"),
        collectorBar: document.getElementById("hud-collector-bar"),
        collectorChips: document.getElementById("hud-collector-chips"),

        tokenStatus: document.getElementById("hud-token-status"),
        tokenMeta: document.getElementById("hud-token-meta"),

        windArrow: document.getElementById("hud-wind-arrow"),
        windStatus: document.getElementById("hud-wind-status"),
        windSpeed: document.getElementById("hud-wind-speed"),
        windBar: document.getElementById("hud-wind-bar"),

        playerLives: document.getElementById("hud-player-lives"),
        playerState: document.getElementById("hud-player-state"),
        playerSurface: document.getElementById("hud-player-surface"),
      };

      this.mounted = true;
      this.sync(true);
      return this;
    },

    isMounted() {
      return this.mounted;
    },

    update(dt) {
      if (!this.mounted) {
        return;
      }
      this.updateAccum += dt;
      // 12 Hz crisp refresh avoids per-frame DOM thrashing
      if (this.updateAccum >= 0.083) {
        this.updateAccum = 0;
        this.sync(false);
      }
    },

    sync() {
      if (!this.mounted || !this.root) {
        return;
      }

      const state = global.GAME_STATE;
      const inActivePlay =
        state.status === global.GAME_STATUS.PLAYING ||
        state.status === global.GAME_STATUS.PAUSED ||
        state.status === global.GAME_STATUS.VICTORY ||
        state.status === global.GAME_STATUS.GAME_OVER ||
        state.status === global.GAME_STATUS.READY;

      this.root.hidden = !inActivePlay || state.showDebug;
      if (this.root.hidden) {
        return;
      }

      const level =
        global.GAME_CONFIG.levels.find((l) => l.id === state.level) ||
        global.GAME_CONFIG.levels[0];

      // 1. Current Level & Score
      if (this.els.levelCode) this.els.levelCode.textContent = `LVL 0${level.id}`;
      if (this.els.levelName) this.els.levelName.textContent = level.name;
      if (this.els.score) this.els.score.textContent = String(state.score).padStart(4, "0");

      // 2. Simulated Time (6 AM -> 6 PM)
      const sun = state.entities.sun;
      if (sun) {
        if (this.els.timeValue) this.els.timeValue.textContent = sun.formattedTime;
        if (this.els.timePeriod) this.els.timePeriod.textContent = `${sun.period} · ${sun.speed}x`;
        if (this.els.timeBar) this.els.timeBar.style.width = `${Math.round(sun.progress * 100)}%`;

        // 3. Sunlight Detection
        const litMirrors = global.OpticsSystem ? global.OpticsSystem.litMirrorIds.size : 0;
        const totalMirrors = state.entities.mirrors ? state.entities.mirrors.length : 0;
        const sunPct = Math.round((sun.intensity || 0) * 100);
        if (this.els.sunPct) this.els.sunPct.textContent = `${sunPct}%`;
        if (this.els.sunMeta) {
          this.els.sunMeta.textContent = `EL ${Math.round(sun.elevationDeg)}° · ${litMirrors}/${totalMirrors} LIT`;
        }
      }

      // 4. Mirror Alignment
      const hs = global.HeliostatSystem;
      const ps = global.PuzzleSystem;
      const focusMirror =
        hs &&
        (hs.getMirrorById(hs.activeMirrorId) ||
          hs.getMirrorById(hs.draggingMirrorId) ||
          hs.getMirrorById(hs.hoveredMirrorId) ||
          hs.getMirrorById(hs.nearestMirrorId));
      const align = ps && ps.bestAlignment;

      if (this.els.mirrorStatus && this.els.mirrorMeta) {
        if (focusMirror && align) {
          this.els.mirrorStatus.textContent = align.status;
          this.els.mirrorStatus.dataset.tone =
            align.status === "ALIGNED"
              ? "good"
              : align.status === "CLOSE"
                ? "warn"
                : align.status === "BACKSIDE"
                  ? "danger"
                  : "info";
          this.els.mirrorMeta.textContent =
            `${focusMirror.id} ${formatSigned(focusMirror.azimuth)}/${Math.round(focusMirror.elevation)}°` +
            (align.targetId ? ` · Δ${Math.round(align.errorDeg)}°` : "");
        } else {
          this.els.mirrorStatus.textContent = "STANDBY";
          this.els.mirrorStatus.dataset.tone = "info";
          this.els.mirrorMeta.textContent = "Hover or press E near mirror";
        }
      }

      // 5. Collector Illumination Percentage
      const targets = state.entities.targets || [];
      const reqIds = ps && ps.definition ? ps.definition.requiredIds : targets.map((t) => t.id);
      const reqTargets = targets.filter((t) => reqIds.includes(t.id));
      const avgPct =
        reqTargets.length > 0
          ? Math.round(reqTargets.reduce((sum, t) => sum + (t.charge || 0), 0) / reqTargets.length)
          : 0;

      if (this.els.collectorPct) this.els.collectorPct.textContent = `${avgPct}%`;
      if (this.els.collectorBar) {
        this.els.collectorBar.style.width = `${avgPct}%`;
        this.els.collectorBar.dataset.tone = avgPct >= 100 ? "good" : avgPct > 0 ? "warn" : "info";
      }
      if (this.els.collectorChips) {
        const html = reqTargets
          .map((t) => {
            const cls = t.energized ? "is-locked" : t.hit ? "is-lit" : "";
            const label = t.energized ? `${t.id} ✓` : `${t.id}${t.moving ? "⇄" : ""} ${t.charge}%`;
            return `<span class="hud-chip ${cls}">${label}</span>`;
          })
          .join("");
        if (this.els.collectorChips.innerHTML !== html) {
          this.els.collectorChips.innerHTML = html;
        }
      }

      // 6. Token Safety
      const ts = global.TokenSystem;
      if (ts && this.els.tokenStatus && this.els.tokenMeta) {
        const secured = ts.getSecuredCount();
        const lost = ts.getLostCount();
        const total = ts.tokens.length;
        const atRisk = ts.tokens.some((t) => !t.lost && !t.secured && (t.inCrevasse || t.nearEdge));

        let status = "EXPOSED";
        let tone = "info";
        if (lost > 0) {
          status = `${lost} LOST`;
          tone = "danger";
        } else if (atRisk) {
          status = "AT RISK";
          tone = "warn";
        } else if (secured === total) {
          status = "ALL SAFE";
          tone = "good";
        } else if (secured > 0) {
          status = "PARTIAL";
          tone = "good";
        }

        const reqTok = ps && ps.definition && ps.definition.requiredTokens ? ` (goal ${ps.definition.requiredTokens})` : "";
        this.els.tokenStatus.textContent = status;
        this.els.tokenStatus.dataset.tone = tone;
        this.els.tokenMeta.textContent = `${secured}/${total} shielded${reqTok}`;
      }

      // 7. Wind Intensity
      const w = state.wind;
      if (w) {
        if (this.els.windArrow) {
          this.els.windArrow.style.transform = w.direction < 0 ? "scaleX(-1)" : "scaleX(1)";
        }
        if (this.els.windStatus) {
          const label =
            w.phase === "gust"
              ? "GUST!"
              : w.phase === "warning"
                ? "INCOMING"
                : w.phase === "subside"
                  ? "EASING"
                  : "CALM";
          this.els.windStatus.textContent = label;
          this.els.windStatus.dataset.tone =
            w.phase === "gust" ? "warn" : w.phase === "warning" ? "danger" : "info";
        }
        if (this.els.windSpeed) this.els.windSpeed.textContent = `${w.speedKmh} km/h`;
        if (this.els.windBar) {
          const pct = Math.min(100, Math.round((w.strength || 0) * 100));
          this.els.windBar.style.width = `${pct}%`;
          this.els.windBar.dataset.tone =
            w.strength > 0.65 ? "danger" : w.strength > 0.35 ? "warn" : "info";
        }
      }

      // 8. Player Status
      const p = state.entities.player;
      if (this.els.playerLives) {
        let hearts = "";
        for (let i = 0; i < 3; i += 1) {
          hearts += `<span class="hud-pip ${i < state.lives ? "is-on" : ""}" aria-hidden="true"></span>`;
        }
        if (this.els.playerLives.innerHTML !== hearts) {
          this.els.playerLives.innerHTML = hearts;
        }
      }
      if (p) {
        if (this.els.playerState) {
          const pose = p.inCrevasse ? "FALLING!" : p.animState.toUpperCase();
          this.els.playerState.textContent = pose;
          this.els.playerState.dataset.tone = p.inCrevasse ? "danger" : p.animState === "interact" ? "warn" : "info";
        }
        if (this.els.playerSurface) {
          this.els.playerSurface.textContent = (p.surfaceType || "air").toUpperCase();
        }
      }
    },
  };

  global.HudUI = HudUI;
})(window);
