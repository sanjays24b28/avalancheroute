(() => {
  "use strict";

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const STORAGE_KEY_BEST = "avalancheroute_best_score";

  const GameState = Object.freeze({
    MENU: "menu",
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
    resumeBtn: document.getElementById("btn-resume"),
    restartBtn: document.getElementById("btn-restart"),
    retryBtn: document.getElementById("btn-retry"),
    finalScore: document.getElementById("final-score"),
    menuOverlay: document.getElementById("overlay-menu"),
    pauseOverlay: document.getElementById("overlay-pause"),
    gameoverOverlay: document.getElementById("overlay-gameover"),
  };

  const state = {
    mode: GameState.MENU,
    score: 0,
    distance: 0,
    bestScore: Number(localStorage.getItem(STORAGE_KEY_BEST)) || 0,
    lastTimestamp: 0,
    rafId: null,
    keys: new Set(),
    snowflakes: [],
  };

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

    // Placeholder progression loop (gameplay entities will be added in Phase 2)
    state.distance += dt * 12;
    state.score = state.distance * 10;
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
    ui.pauseBtn.addEventListener("click", togglePause);
    ui.resumeBtn.addEventListener("click", togglePause);
    ui.restartBtn.addEventListener("click", startGame);
    ui.retryBtn.addEventListener("click", startGame);

    window.addEventListener("keydown", (event) => {
      state.keys.add(event.code);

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
    bindEvents();
    setMode(GameState.MENU);
    state.lastTimestamp = performance.now();
    state.rafId = requestAnimationFrame(loop);
  }

  init();
})();
