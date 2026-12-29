/* Glacier Heliostat - Alpine Snowfall & Atmospheric Effects (Phase 2) */

(function (global) {
  "use strict";

  const SnowSystem = {
    init(width, height) {
      const cfg = global.GAME_CONFIG.snow;
      const flakes = [];

      for (let i = 0; i < cfg.count; i += 1) {
        // Depth layer (0 = distant, 1 = foreground) drives size, speed, and opacity
        const depth = Math.random();
        const radius = cfg.minRadius + depth * (cfg.maxRadius - cfg.minRadius);
        const speedY = cfg.minSpeed + depth * (cfg.maxSpeed - cfg.minSpeed);

        flakes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          depth,
          radius,
          speedY,
          swayAmp: 8 + depth * 22,
          swayFreq: 0.6 + Math.random() * 1.1,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.28 + depth * 0.58,
          isCrystal: depth > 0.72 && i % 5 === 0,
        });
      }

      global.GAME_STATE.entities.snowflakes = flakes;
    },

    update(dt, elapsedTime, width, height) {
      const flakes = global.GAME_STATE.entities.snowflakes;
      if (!flakes || flakes.length === 0) {
        this.init(width, height);
        return;
      }

      const cfg = global.GAME_CONFIG.snow;
      const wind = cfg.windBase + Math.sin(elapsedTime * 0.35) * cfg.windGust;

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        const depthFactor = 0.35 + flake.depth * 0.85;
        const sway = Math.sin(elapsedTime * flake.swayFreq + flake.phase) * flake.swayAmp;

        flake.y += flake.speedY * dt;
        flake.x += (wind * depthFactor + sway) * dt;

        // Wrap seamlessly around viewport margins
        if (flake.y - flake.radius > height) {
          flake.y = -flake.radius - Math.random() * 12;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + 16) {
          flake.x = -16;
        } else if (flake.x < -16) {
          flake.x = width + 16;
        }
      }
    },

    render(ctx) {
      const flakes = global.GAME_STATE.entities.snowflakes;
      if (!flakes || flakes.length === 0) {
        return;
      }

      ctx.save();
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];

        if (f.isCrystal) {
          // Subtle sparkling foreground snowflake star
          ctx.strokeStyle = `rgba(232, 249, 255, ${f.alpha})`;
          ctx.lineWidth = 1;
          const arm = f.radius * 1.45;
          ctx.beginPath();
          ctx.moveTo(f.x - arm, f.y);
          ctx.lineTo(f.x + arm, f.y);
          ctx.moveTo(f.x, f.y - arm);
          ctx.lineTo(f.x, f.y + arm);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(235, 250, 255, ${f.alpha})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };

  global.SnowSystem = SnowSystem;
})(window);
