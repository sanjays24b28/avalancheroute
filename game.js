(() => {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const STORAGE_KEY_BEST = "avalancheroute_best_score";
  const STORAGE_KEY_SOUND = "avalancheroute_sound_enabled";

  const LEVELS = Object.freeze({
    easy: { label: "Blue Ridge", speed: 12, multiplier: 1 },
    medium: { label: "Glacier Pass", speed: 17, multiplier: 1.5 },
    hard: { label: "Summit Drop", speed: 23, multiplier: 2.2 },
  });

  const GameState = Object.freeze({
    MENU: "menu",
    INSTRUCTIONS: "instructions",
    PLAYING: "playing",
    PAUSED: "paused",
    GAMEOVER: "gameover",
  });

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    distance: document.getElementById("hud-distance"),
    score: document.getElementById("hud-score"),
    best: document.getElementById("hud-best"),
    pauseBtn: document.getElementById("btn-pause"),
    startBtn: document.getElementById("btn-start"),
    instructionsBtn: document.getElementById("btn-instructions"),
    backMenuBtn: document.getElementById("btn-back-menu"),
    soundBtn: document.getElementById("btn-sound"),
    soundIcon: document.getElementById("sound-icon"),
    soundLabel: document.getElementById("sound-label"),
    levelButtons: document.querySelectorAll(".level-btn"),
    selectedLevelLabel: document.getElementById("selected-level-label"),
    resumeBtn: document.getElementById("btn-resume"),
    restartBtn: document.getElementById("btn-restart"),
    retryBtn: document.getElementById("btn-retry"),
    finalScore: document.getElementById("final-score"),
    menuOverlay: document.getElementById("overlay-menu"),
    instructionsOverlay: document.getElementById("overlay-instructions"),
    pauseOverlay: document.getElementById("overlay-pause"),
    gameoverOverlay: document.getElementById("overlay-gameover"),
  };

  const state = {
    mode: GameState.MENU,
    level: "easy",
    soundEnabled: localStorage.getItem(STORAGE_KEY_SOUND) !== "false",
    score: 0,
    distance: 0,
    bestScore: Number(localStorage.getItem(STORAGE_KEY_BEST)) || 0,
    lastTimestamp: 0,
    rafId: null,
    keys: new Set(),
    snowflakes: [],
    audioCtx: null,
  };

  function playBeep(freq = 520, duration = 0.07) {
    if (!state.soundEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!state.audioCtx) state.audioCtx = new AudioCtx();
    if (state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(() => {});
    }
    const osc = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, state.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, state.audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(state.audioCtx.destination);
    osc.start();
    osc.stop(state.audioCtx.currentTime + duration);
  }

  function updateSoundUI() {
    ui.soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
    ui.soundLabel.textContent = state.soundEnabled ? "Sound: On" : "Sound: Off";
    ui.soundBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    localStorage.setItem(STORAGE_KEY_SOUND, String(state.soundEnabled));
    updateSoundUI();
    if (state.soundEnabled) playBeep(620, 0.08);
  }

  function selectLevel(levelKey) {
    if (!LEVELS[levelKey]) return;
    state.level = levelKey;
    ui.levelButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.level === levelKey);
    });
    ui.selectedLevelLabel.textContent = LEVELS[levelKey].label;
    playBeep(440, 0.06);
  }

  function setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createSnowflakes(count = 70) {
    state.snowflakes = Array.from({ length: count }, () => ({
      x: Math.random() * LOGICAL_WIDTH,
      y: Math.random() * LOGICAL_HEIGHT,
      radius: 1 + Math.random() * 2.5,
      speedY: 28 + Math.random() * 55,
      speedX: -12 + Math.random() * 24,
      alpha: 0.35 + Math.random() * 0.55,
    }));
  }

  function updateHUD() {
    ui.distance.textContent = `${Math.floor(state.distance)} m`;
    ui.score.textContent = Math.floor(state.score).toString();
    ui.best.textContent = Math.floor(state.bestScore).toString();
    ui.pauseBtn.disabled = state.mode !== GameState.PLAYING && state.mode !== GameState.PAUSED;
    ui.pauseBtn.textContent = state.mode === GameState.PAUSED ? "Resume" : "Pause";
  }

  function syncOverlays() {
    ui.menuOverlay.classList.toggle("hidden", state.mode !== GameState.MENU);
    ui.instructionsOverlay.classList.toggle("hidden", state.mode !== GameState.INSTRUCTIONS);
    ui.pauseOverlay.classList.toggle("hidden", state.mode !== GameState.PAUSED);
    ui.gameoverOverlay.classList.toggle("hidden", state.mode !== GameState.GAMEOVER);
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    syncOverlays();
    updateHUD();
  }

  function resetRun() {
    state.score = 0;
    state.distance = 0;
    updateHUD();
  }

  function startGame() {
    playBeep(660, 0.1);
    resetRun();
    state.lastTimestamp = performance.now();
    setMode(GameState.PLAYING);
  }

  function togglePause() {
    if (state.mode === GameState.PLAYING) {
      setMode(GameState.PAUSED);
    } else if (state.mode === GameState.PAUSED) {
      state.lastTimestamp = performance.now();
      setMode(GameState.PLAYING);
    }
  }

  function update(dt) {
    // Animate ambient snowfall in all non-paused states
    if (state.mode !== GameState.PAUSED) {
      for (const flake of state.snowflakes) {
        flake.x += flake.speedX * dt;
        flake.y += flake.speedY * dt;

        if (flake.y > LOGICAL_HEIGHT + 4) {
          flake.y = -4;
          flake.x = Math.random() * LOGICAL_WIDTH;
        }
        if (flake.x < -4) flake.x = LOGICAL_WIDTH + 4;
        if (flake.x > LOGICAL_WIDTH + 4) flake.x = -4;
      }
    }

    if (state.mode !== GameState.PLAYING) return;

    // Placeholder progression loop (gameplay entities will be added in Phase 3)
    const activeLevel = LEVELS[state.level] || LEVELS.easy;
    state.distance += dt * activeLevel.speed;
    state.score = state.distance * 10 * activeLevel.multiplier;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      localStorage.setItem(STORAGE_KEY_BEST, Math.floor(state.bestScore).toString());
    }
    updateHUD();
  }

  function drawBackground() {
    // Alpine sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    sky.addColorStop(0, "#0b1a2a");
    sky.addColorStop(0.55, "#193652");
    sky.addColorStop(1, "#2c5373");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Distant mountain range
    ctx.fillStyle = "#162d42";
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 340);
    ctx.lineTo(140, 220);
    ctx.lineTo(290, 310);
    ctx.lineTo(470, 175);
    ctx.lineTo(650, 295);
    ctx.lineTo(810, 200);
    ctx.lineTo(LOGICAL_WIDTH, 300);
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Foreground snowy ridge
    ctx.fillStyle = "#203f5b";
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 395);
    ctx.lineTo(210, 325);
    ctx.lineTo(420, 410);
    ctx.lineTo(690, 330);
    ctx.lineTo(LOGICAL_WIDTH, 405);
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Slope surface
    const slope = ctx.createLinearGradient(0, 420, 0, LOGICAL_HEIGHT);
    slope.addColorStop(0, "#d7ecfa");
    slope.addColorStop(1, "#9cc3de");
    ctx.fillStyle = slope;
    ctx.fillRect(0, 445, LOGICAL_WIDTH, LOGICAL_HEIGHT - 445);
  }

  function drawSnow() {
    for (const flake of state.snowflakes) {
      ctx.fillStyle = `rgba(230, 244, 255, ${flake.alpha})`;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawBackground();
    drawSnow();

    if (state.mode === GameState.PLAYING) {
      ctx.fillStyle = "rgba(11, 22, 34, 0.55)";
      ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Game initialized — ready for Phase 2 gameplay & player controls",
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT - 32
      );
    }
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - state.lastTimestamp) / 1000, 0.05);
    state.lastTimestamp = timestamp;

    update(dt);
    render();

    state.rafId = requestAnimationFrame(loop);
  }

  function bindEvents() {
    ui.startBtn.addEventListener("click", startGame);
    ui.instructionsBtn.addEventListener("click", () => {
      playBeep(500, 0.06);
      setMode(GameState.INSTRUCTIONS);
    });
    ui.backMenuBtn.addEventListener("click", () => {
      playBeep(420, 0.06);
      setMode(GameState.MENU);
    });
    ui.soundBtn.addEventListener("click", toggleSound);
    ui.levelButtons.forEach((btn) => {
      btn.addEventListener("click", () => selectLevel(btn.dataset.level));
    });

    ui.pauseBtn.addEventListener("click", togglePause);
    ui.resumeBtn.addEventListener("click", togglePause);
    ui.restartBtn.addEventListener("click", startGame);
    ui.retryBtn.addEventListener("click", startGame);

    window.addEventListener("keydown", (event) => {
      state.keys.add(event.code);

      if (event.code === "Escape" && state.mode === GameState.INSTRUCTIONS) {
        setMode(GameState.MENU);
        return;
      }

      if (event.code === "KeyP" || event.code === "Escape") {
        if (state.mode === GameState.PLAYING || state.mode === GameState.PAUSED) {
          togglePause();
        }
      }
    });

    window.addEventListener("keyup", (event) => {
      state.keys.delete(event.code);
    });

    window.addEventListener("resize", setupCanvas);
  }

  function init() {
    setupCanvas();
    createSnowflakes();
    updateSoundUI();
    bindEvents();
    setMode(GameState.MENU);
    state.lastTimestamp = performance.now();
    state.rafId = requestAnimationFrame(loop);
  }

  init();
})();
