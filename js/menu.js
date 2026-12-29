/* Glacier Heliostat - Main Menu UI Controller (Phase 2) */

(function (global) {
  "use strict";

  const MenuUI = {
    overlay: null,
    panels: {},
    levelGrid: null,
    selectedLabel: null,
    exitMessage: null,
    onStateChange: null,

    init(options) {
      this.onStateChange = options && typeof options.onStateChange === "function" ? options.onStateChange : null;

      this.overlay = document.getElementById("menu-overlay");
      this.panels = {
        main: document.getElementById("menu-panel-main"),
        levels: document.getElementById("menu-panel-levels"),
        instructions: document.getElementById("menu-panel-instructions"),
        exit: document.getElementById("menu-panel-exit"),
      };
      this.levelGrid = document.getElementById("level-grid");
      this.selectedLabel = document.getElementById("selected-level-label");
      this.exitMessage = document.getElementById("exit-message");

      if (!this.overlay) {
        return this;
      }

      this.buildLevelCards();
      this.bindEvents();
      this.sync();
      return this;
    },

    buildLevelCards() {
      if (!this.levelGrid) {
        return;
      }

      this.levelGrid.innerHTML = "";
      const levels = global.GAME_CONFIG.levels;

      levels.forEach((level) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.dataset.levelId = String(level.id);
        card.setAttribute("aria-label", `Level ${level.id}: ${level.name}, ${level.difficulty}`);

        const difficultyClass = `diff-${level.difficulty.toLowerCase()}`;
        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num">0${level.id}</span>
            <span class="level-diff ${difficultyClass}">${level.difficulty}</span>
          </div>
          <h3 class="level-name">${level.name}</h3>
          <p class="level-desc">${level.description}</p>
          <div class="level-meta">
            <span>${level.elevation}</span>
            <span>${level.mirrors} mirrors</span>
          </div>
        `;

        card.addEventListener("click", () => {
          global.selectLevel(level.id);
          this.updateSelectedLevelUI();
          this.notify();
        });

        card.addEventListener("dblclick", () => {
          global.startLevel(level.id);
          this.sync();
          this.notify();
        });

        this.levelGrid.appendChild(card);
      });
    },

    bindEvents() {
      this.overlay.querySelectorAll("[data-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.handleAction(btn.dataset.action);
        });
      });
    },

    handleAction(action) {
      const state = global.GAME_STATE;

      switch (action) {
        case "play":
          global.startLevel(state.selectedLevel);
          break;
        case "open-levels":
          state.menuPanel = "levels";
          break;
        case "open-instructions":
          state.menuPanel = "instructions";
          break;
        case "open-exit":
          state.exitConfirmed = false;
          state.menuPanel = "exit";
          break;
        case "back-main":
          state.exitConfirmed = false;
          state.menuPanel = "main";
          break;
        case "launch-selected":
          global.startLevel(state.selectedLevel);
          break;
        case "confirm-exit":
          state.exitConfirmed = true;
          try {
            global.close();
          } catch (_err) {
            // Browser tabs not opened via script disallow window.close().
          }
          break;
        default:
          return;
      }

      this.sync();
      this.notify();
    },

    handleEscape() {
      const state = global.GAME_STATE;
      if (state.status === global.GAME_STATUS.MENU) {
        if (state.menuPanel !== "main") {
          state.exitConfirmed = false;
          state.menuPanel = "main";
          this.sync();
          this.notify();
          return true;
        }
        return false;
      }

      global.returnToMenu("main");
      this.sync();
      this.notify();
      return true;
    },

    updateSelectedLevelUI() {
      if (!this.levelGrid) {
        return;
      }
      const selectedId = global.GAME_STATE.selectedLevel;
      const completed = Array.isArray(global.GAME_STATE.completedLevels)
        ? global.GAME_STATE.completedLevels
        : [];
      this.levelGrid.querySelectorAll(".level-card").forEach((card) => {
        const lvlId = Number(card.dataset.levelId);
        const isSelected = lvlId === selectedId;
        const isDone = completed.includes(lvlId);
        card.classList.toggle("is-selected", isSelected);
        card.classList.toggle("is-completed", isDone);
        card.setAttribute("aria-pressed", String(isSelected));
      });

      if (this.selectedLabel) {
        const level = global.GAME_CONFIG.levels.find((l) => l.id === selectedId);
        const best = global.GAME_STATE.highScore || 0;
        const bestSuffix = best > 0 ? `  ·  Best: ${best}` : "";
        this.selectedLabel.textContent = level
          ? `Selected: Level ${level.id} — ${level.name}${bestSuffix}`
          : "";
      }
    },

    sync() {
      if (!this.overlay) {
        return;
      }

      const state = global.GAME_STATE;
      const showMenu = state.status === global.GAME_STATUS.MENU;

      this.overlay.classList.toggle("is-hidden", !showMenu);
      this.overlay.setAttribute("aria-hidden", String(!showMenu));

      Object.entries(this.panels).forEach(([key, panelEl]) => {
        if (!panelEl) {
          return;
        }
        const isActive = key === state.menuPanel;
        panelEl.classList.toggle("is-active", isActive);
        panelEl.hidden = !isActive;
      });

      if (this.exitMessage) {
        this.exitMessage.textContent = state.exitConfirmed
          ? "Session ended. You can safely close this browser tab, or return to the menu anytime."
          : "Your expedition progress for this session is ready. Would you like to exit Glacier Heliostat?";
      }

      this.updateSelectedLevelUI();
    },

    notify() {
      if (this.onStateChange) {
        this.onStateChange();
      }
    },
  };

  global.MenuUI = MenuUI;
})(window);
