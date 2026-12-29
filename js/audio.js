/* Glacier Heliostat - Procedural Web Audio Sound System (Phase 17) */

(function (global) {
  "use strict";

  const AudioSystem = {
    ctx: null,
    masterGain: null,
    noiseBuffer: null,
    windGain: null,
    windFilter: null,
    windSource: null,
    muted: false,
    unlocked: false,
    lastMirrorTick: 0,
    lastCrackTick: 0,
    lastFootstepTick: 0,
    muteBtnEl: null,

    init() {
      this.muteBtnEl = document.getElementById("footer-mute-btn");
      if (this.muteBtnEl) {
        this.muteBtnEl.addEventListener("click", () => {
          this.unlock();
          this.toggleMute();
        });
      }
      this.syncMuteButton();
      return this;
    },

    isAvailable() {
      return typeof global.AudioContext === "function" || typeof global.webkitAudioContext === "function";
    },

    unlock() {
      if (this.unlocked || !this.isAvailable()) {
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);

        // Pre-generate 2 seconds of soft filtered noise buffer (reused for wind, ice & snow)
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 2;
        this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < length; i += 1) {
          const white = Math.random() * 2 - 1;
          // Gentle pink-ish smoothing for warmer alpine wind
          b0 = 0.992 * b0 + white * 0.055;
          b1 = 0.94 * b1 + white * 0.14;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + white * 0.25) * 0.55));
        }

        // Start continuous dynamic wind bed
        this.windSource = this.ctx.createBufferSource();
        this.windSource.buffer = this.noiseBuffer;
        this.windSource.loop = true;

        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = "bandpass";
        this.windFilter.frequency.value = 260;
        this.windFilter.Q.value = 1.6;

        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.0;

        this.windSource.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);
        this.windSource.start();

        this.unlocked = true;
      } catch (_err) {
        this.unlocked = false;
      }
    },

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, now, 0.04);
      }
      this.syncMuteButton();
      if (typeof global.showNotification === "function") {
        global.showNotification(this.muted ? "Audio muted (M to unmute)" : "Audio enabled", 1.2);
      }
    },

    syncMuteButton() {
      if (!this.muteBtnEl) {
        return;
      }
      this.muteBtnEl.textContent = this.muted ? "🔇 Muted" : "🔊 Sound";
      this.muteBtnEl.setAttribute("aria-pressed", String(this.muted));
    },

    // Continuously modulate wind filter cutoff & volume from WindSystem
    update(dt) {
      if (!this.unlocked || !this.ctx || !this.windGain || !this.windFilter) {
        return;
      }

      const now = this.ctx.currentTime;
      const inMenu = global.GAME_STATE.status === global.GAME_STATUS.MENU;
      const paused = global.GAME_STATE.isPaused;
      const w = global.WindSystem;
      const strength = w ? w.strength : 0.1;

      let targetGain = 0;
      if (!paused) {
        targetGain = inMenu ? 0.06 : 0.05 + strength * 0.44;
      }
      const targetFreq = 220 + strength * 980;
      const targetQ = w && w.phase === "gust" ? 2.4 : 1.3;

      this.windGain.gain.setTargetAtTime(targetGain, now, Math.max(0.06, dt * 2));
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
      this.windFilter.Q.setTargetAtTime(targetQ, now, 0.12);
    },

    playMirrorTick(elevation) {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const nowMs = Date.now();
      if (nowMs - this.lastMirrorTick < 82) {
        return;
      }
      this.lastMirrorTick = nowMs;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240 + (elevation || 40) * 2.8, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.055);
    },

    playIceCrack(intensity) {
      if (!this.unlocked || this.muted || !this.ctx || !this.noiseBuffer) {
        return;
      }
      const nowMs = Date.now();
      if (nowMs - this.lastCrackTick < 160) {
        return;
      }
      this.lastCrackTick = nowMs;

      const vol = Math.min(0.45, 0.16 * (intensity || 1));
      const now = this.ctx.currentTime;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(1400 + Math.random() * 900, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 0.8, 0.16);
    },

    playIceShatter() {
      if (!this.unlocked || this.muted || !this.ctx || !this.noiseBuffer) {
        return;
      }
      const now = this.ctx.currentTime;

      // Low fracture thump
      const osc = this.ctx.createOscillator();
      const oscG = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      oscG.gain.setValueAtTime(0.32, now);
      oscG.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(oscG);
      oscG.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.32);

      // Shimmering crystal shatter burst
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400, now);
      bp.Q.value = 1.1;
      const nG = this.ctx.createGain();
      nG.gain.setValueAtTime(0.36, now);
      nG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(bp);
      bp.connect(nG);
      nG.connect(this.masterGain);
      src.start(now, 0.1, 0.45);
    },

    playJump() {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
    },

    playLand(strength) {
      if (!this.unlocked || this.muted || !this.ctx || !this.noiseBuffer) {
        return;
      }
      const nowMs = Date.now();
      if (nowMs - this.lastFootstepTick < 90) {
        return;
      }
      this.lastFootstepTick = nowMs;

      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 680;
      const gain = this.ctx.createGain();
      const vol = Math.min(0.22, 0.08 + (strength || 0.5) * 0.12);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 0.6, 0.1);
    },

    playCollectorLock() {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.001, now + i * 0.055);
        gain.gain.linearRampToValueAtTime(0.14, now + i * 0.055 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.42);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.45);
      });
    },

    playTokenSecure() {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const now = this.ctx.currentTime;
      [587.33, 880].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        gain.gain.setValueAtTime(0.13, now + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.26);
      });
    },

    playHazardHit() {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    },

    playPuzzleSolved() {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const t0 = now + i * 0.09;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.16, t0 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.68);
      });
    },

    playGameOver() {
      if (!this.unlocked || this.muted || !this.ctx) {
        return;
      }
      const now = this.ctx.currentTime;
      [311.13, 277.18, 220.0].forEach((freq, i) => {
        const t0 = now + i * 0.14;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t0 + 0.34);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(0.1, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.38);
      });
    },
  };

  global.AudioSystem = AudioSystem;
})(window);
