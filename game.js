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

  const TERRAIN_TYPES = Object.freeze({
    safe: {
      key: "safe",
      label: "Safe Terrain",
      color: "#56ccf2",
      topColor: "#f2f9ff",
      midColor: "#d8ecfb",
      bottomColor: "#a7cbe6",
      drag: 1.0,
      slopePull: 0,
      sprayRate: 0.65,
      riskLevel: "low",
      riskLabel: "LOW RISK",
      riskBars: 1,
      riskColor: "#5ce1a0",
    },
    slope: {
      key: "slope",
      label: "Dangerous Slope",
      color: "#ff6b6b",
      topColor: "#dff3ff",
      midColor: "#b8ddf5",
      bottomColor: "#7eaed1",
      drag: 0.92,
      slopePull: 65,
      sprayRate: 0.9,
      riskLevel: "high",
      riskLabel: "HIGH RISK",
      riskBars: 3,
      riskColor: "#ff6b6b",
    },
    rocky: {
      key: "rocky",
      label: "Rocky Area",
      color: "#b8c7d4",
      topColor: "#dce6ee",
      midColor: "#b6c5d1",
      bottomColor: "#7c8e9e",
      drag: 1.08,
      slopePull: 0,
      sprayRate: 0.45,
      riskLevel: "medium",
      riskLabel: "MODERATE",
      riskBars: 2,
      riskColor: "#ffd166",
    },
    snow: {
      key: "snow",
      label: "Snow-Covered Path",
      color: "#e6f4ff",
      topColor: "#ffffff",
      midColor: "#e6f3fc",
      bottomColor: "#c2ddf0",
      drag: 1.32,
      slopePull: -20,
      sprayRate: 1.0,
      riskLevel: "medium",
      riskLabel: "MODERATE",
      riskBars: 2,
      riskColor: "#ffd166",
    },
    protected: {
      key: "protected",
      label: "Protected Route",
      color: "#5ce1a0",
      topColor: "#eefaf5",
      midColor: "#ccebe0",
      bottomColor: "#92c4b4",
      drag: 0.96,
      slopePull: 12,
      sprayRate: 0.55,
      riskLevel: "low",
      riskLabel: "LOW RISK",
      riskBars: 1,
      riskColor: "#5ce1a0",
    },
  });

  const TERRAIN_SEQUENCE = ["safe", "snow", "rocky", "slope", "protected"];
  const TERRAIN_SEGMENT_WIDTH = 420;

  const GameState = Object.freeze({
    MENU: "menu",
    INSTRUCTIONS: "instructions",
    PLAYING: "playing",
    PAUSED: "paused",
    GAMEOVER: "gameover",
    VICTORY: "victory",
  });

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    level: document.getElementById("hud-level"),
    terrain: document.getElementById("hud-terrain"),
    timer: document.getElementById("hud-timer"),
    safety: document.getElementById("hud-safety"),
    danger: document.getElementById("hud-danger"),
    progress: document.getElementById("hud-progress"),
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
    gameoverMenuBtn: document.getElementById("btn-gameover-menu"),
    gameoverReason: document.getElementById("gameover-reason"),
    finalScore: document.getElementById("final-score"),
    victoryEyebrow: document.getElementById("victory-eyebrow"),
    victoryReason: document.getElementById("victory-reason"),
    victoryScore: document.getElementById("victory-score"),
    nextLevelBtn: document.getElementById("btn-next-level"),
    victoryReplayBtn: document.getElementById("btn-victory-replay"),
    victoryMenuBtn: document.getElementById("btn-victory-menu"),
    touchLeft: document.getElementById("touch-left"),
    touchRight: document.getElementById("touch-right"),
    touchJump: document.getElementById("touch-jump"),
    menuOverlay: document.getElementById("overlay-menu"),
    instructionsOverlay: document.getElementById("overlay-instructions"),
    pauseOverlay: document.getElementById("overlay-pause"),
    gameoverOverlay: document.getElementById("overlay-gameover"),
    victoryOverlay: document.getElementById("overlay-victory"),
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
    stars: [],
    treesFar: [],
    treesNear: [],
    sprayParticles: [],
    terrainSegments: [],
    currentTerrain: "safe",
    routeOptions: [],
    routeCooldown: 0,
    routeFlashTimer: 0,
    hoveredRouteIndex: -1,
    nextForcedTerrain: null,
    dangerLevel: 0,
    warningBeepCooldown: 0,
    trainingActive: false,
    trainingSafePicks: 0,
    trainingMessage: "",
    trainingTone: "info",
    feedbackPopups: [],
    blockers: [],
    blockerSpawnTimer: 0,
    hitCooldown: 0,
    routeTimer: 0,
    routeTimerMax: 6,
    player: {
      x: 240,
      y: 444,
      vx: 0,
      vy: 0,
      jumpOffset: 0,
      grounded: true,
      tilt: 0,
      squash: 1,
      scarfPhase: 0,
    },
    scrollX: 0,
    time: 0,
    audioCtx: null,
  };

  function playTone(freq, duration = 0.08, type = "sine", volume = 0.06, endFreq = null) {
    if (!state.soundEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!state.audioCtx) state.audioCtx = new AudioCtx();
    if (state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(() => {});
    }
    const now = state.audioCtx.currentTime;
    const osc = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(state.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playBeep(freq = 520, duration = 0.07) {
    playTone(freq, duration, "sine", 0.06);
  }

  function playSfx(kind) {
    if (!state.soundEnabled) return;
    if (kind === "click") {
      playTone(620, 0.055, "triangle", 0.05, 500);
    } else if (kind === "jump") {
      playTone(280, 0.12, "sine", 0.05, 560);
    } else if (kind === "safe") {
      playTone(523, 0.09, "triangle", 0.06);
      setTimeout(() => playTone(784, 0.13, "triangle", 0.06), 75);
    } else if (kind === "moderate") {
      playTone(400, 0.09, "sine", 0.05, 360);
    } else if (kind === "warning") {
      playTone(300, 0.11, "sawtooth", 0.035);
      setTimeout(() => playTone(260, 0.11, "sawtooth", 0.035), 130);
    } else if (kind === "fail") {
      playTone(240, 0.16, "sawtooth", 0.045, 160);
      setTimeout(() => playTone(150, 0.24, "sawtooth", 0.045, 95), 140);
    } else if (kind === "victory") {
      playTone(523, 0.12, "triangle", 0.065);
      setTimeout(() => playTone(659, 0.12, "triangle", 0.065), 110);
      setTimeout(() => playTone(784, 0.24, "triangle", 0.07), 220);
    }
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

  function createSnowflakes(count = 95) {
    state.snowflakes = Array.from({ length: count }, (_, i) => {
      const layer = i < 45 ? 0 : 1; // 0 = far, 1 = near
      return {
        x: Math.random() * LOGICAL_WIDTH,
        y: Math.random() * LOGICAL_HEIGHT,
        radius: layer === 0 ? 0.8 + Math.random() * 1.4 : 1.8 + Math.random() * 2.4,
        speedY: layer === 0 ? 18 + Math.random() * 26 : 42 + Math.random() * 52,
        speedX: layer === 0 ? -10 - Math.random() * 10 : -26 - Math.random() * 18,
        driftPhase: Math.random() * Math.PI * 2,
        alpha: layer === 0 ? 0.28 + Math.random() * 0.32 : 0.55 + Math.random() * 0.4,
      };
    });
  }

  function createStars(count = 48) {
    state.stars = Array.from({ length: count }, () => ({
      x: Math.random() * LOGICAL_WIDTH,
      y: Math.random() * 210,
      radius: 0.7 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.2,
    }));
  }

  function createTrees() {
    state.treesFar = Array.from({ length: 18 }, (_, i) => ({
      x: (i / 18) * (LOGICAL_WIDTH + 160) + (Math.random() - 0.5) * 40,
      scale: 0.55 + Math.random() * 0.32,
      tint: Math.random() > 0.5 ? "#1f4259" : "#254d66",
    }));

    state.treesNear = Array.from({ length: 11 }, (_, i) => ({
      x: (i / 11) * (LOGICAL_WIDTH + 220) + (Math.random() - 0.5) * 55,
      scale: 0.9 + Math.random() * 0.42,
      tint: Math.random() > 0.5 ? "#123244" : "#183e52",
    }));
  }

  const ROUTE_COMBINATIONS_ADVANCED = [
    ["protected", "snow", "rocky", "slope"],
    ["safe", "rocky", "slope", "snow"],
    ["protected", "safe", "slope", "rocky"],
    ["safe", "snow", "slope", "slope"],
    ["protected", "rocky", "snow", "slope"],
  ];

  function generateRouteOptions() {
    // Level 1 training layout: 3 options (Low, Moderate, High) side by side
    // Level 2+ (Glacier Pass / Summit Drop): curated 4-route combinations
    const count = state.level === "easy" ? 3 : 4;
    let picked;
    if (state.trainingActive && state.trainingSafePicks === 0) {
      picked = ["protected", "snow", "slope"];
    } else if (count === 4) {
      const template =
        ROUTE_COMBINATIONS_ADVANCED[
          Math.floor(Math.random() * ROUTE_COMBINATIONS_ADVANCED.length)
        ];
      picked = [...template];
      for (let i = picked.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [picked[i], picked[j]] = [picked[j], picked[i]];
      }
    } else {
      const allKeys = Object.keys(TERRAIN_TYPES);
      picked = [];
      const safePool = ["safe", "protected"];
      picked.push(safePool[Math.floor(Math.random() * safePool.length)]);
      while (picked.length < count) {
        const candidate = allKeys[Math.floor(Math.random() * allKeys.length)];
        if (!picked.includes(candidate)) picked.push(candidate);
      }
    }

    const cardWidth = count === 4 ? 174 : 182;
    const cardHeight = 58;
    const gap = count === 4 ? 12 : 20;
    const totalWidth = picked.length * cardWidth + (picked.length - 1) * gap;
    const startX = (LOGICAL_WIDTH - totalWidth) / 2;
    const y = 310;

    // Reset decision countdown for Level 2+ (Level 1 has no time pressure)
    if (state.level === "medium") {
      state.routeTimerMax = 6.0;
      state.routeTimer = 6.0;
    } else if (state.level === "hard") {
      state.routeTimerMax = 4.5;
      state.routeTimer = 4.5;
    } else {
      state.routeTimerMax = 0;
      state.routeTimer = 0;
    }

    state.routeOptions = picked.map((key, index) => {
      const info = TERRAIN_TYPES[key] || TERRAIN_TYPES.safe;
      const exposure =
        info.riskLevel === "low"
          ? 10 + Math.floor(Math.random() * 14)
          : info.riskLevel === "medium"
            ? 36 + Math.floor(Math.random() * 24)
            : 72 + Math.floor(Math.random() * 22);
      return {
        index,
        key,
        label: info.label,
        color: info.color,
        exposure,
        x: startX + index * (cardWidth + gap),
        y,
        w: cardWidth,
        h: cardHeight,
        selected: false,
      };
    });
  }

  function selectRoute(index) {
    if (state.mode !== GameState.PLAYING) return;
    const option = state.routeOptions[index];
    if (!option) return;

    state.routeOptions.forEach((opt, i) => {
      opt.selected = i === index;
    });

    // Switch active terrain immediately to the chosen route
    state.currentTerrain = option.key;
    state.nextForcedTerrain = option.key;
    state.routeFlashTimer = 0.65;

    // Level 1 training feedback + immediate scoring & pop-up feedback
    const info = TERRAIN_TYPES[option.key] || TERRAIN_TYPES.safe;
    const minExposure = Math.min(...state.routeOptions.map((o) => o.exposure));
    const isSafestChoice = option.exposure === minExposure;

    if (info.riskLevel === "low") {
      playSfx("safe");
      const bonus = state.level === "easy" ? 50 : isSafestChoice ? 75 : 40;
      state.score += bonus;
      state.feedbackPopups.push({
        text: isSafestChoice ? `+${bonus} SAFEST ROUTE!` : `+${bonus} SAFE CHOICE`,
        color: "#5ce1a0",
        x: state.player.x,
        y: state.player.y - 62,
        life: 1.2,
        maxLife: 1.2,
      });
    } else if (info.riskLevel === "medium") {
      playSfx("moderate");
      if (state.level === "easy") state.score = Math.max(0, state.score - 15);
      state.feedbackPopups.push({
        text: state.level === "easy" ? "-15 MODERATE RISK" : "MODERATE RISK",
        color: "#ffd166",
        x: state.player.x,
        y: state.player.y - 62,
        life: 1.2,
        maxLife: 1.2,
      });
    } else {
      playBeep(240, 0.14);
      if (state.level === "easy") {
        state.score = Math.max(0, state.score - 30);
        state.feedbackPopups.push({
          text: "-30 UNSAFE ROUTE!",
          color: "#ff6b6b",
          x: state.player.x,
          y: state.player.y - 62,
          life: 1.3,
          maxLife: 1.3,
        });
      } else {
        triggerLose("You selected an unsafe avalanche route!");
        return;
      }
    }

    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      localStorage.setItem(STORAGE_KEY_BEST, Math.floor(state.bestScore).toString());
    }

    if (state.trainingActive) {
      if (info.riskLevel === "low") {
        state.trainingSafePicks += 1;
        state.trainingTone = "good";
        if (state.trainingSafePicks >= 3) {
          state.trainingActive = false;
          triggerWin(
            "Level 1 Completed",
            "You selected the safest routes and reached Blue Ridge base!"
          );
          return;
        } else {
          const remaining = 3 - state.trainingSafePicks;
          state.trainingMessage = `Nice! +50 pts. Pick ${remaining} more safe ${remaining === 1 ? "route" : "routes"} to complete Level 1!`;
        }
      } else {
        state.trainingTone = "warn";
        state.trainingMessage = "Watch out — unsafe routes lose points! Try the green LOW RISK route.";
      }
    }

    // Gently nudge player toward the chosen route's lane
    const laneCenter = option.x + option.w / 2;
    const deltaX = laneCenter - state.player.x;
    state.player.vx += Math.max(-220, Math.min(220, deltaX * 0.9));

    playBeep(580, 0.08);
    updateHUD();
  }

  function getCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function hitTestRoute(x, y) {
    for (let i = 0; i < state.routeOptions.length; i++) {
      const opt = state.routeOptions[i];
      if (x >= opt.x && x <= opt.x + opt.w && y >= opt.y && y <= opt.y + opt.h) {
        return i;
      }
    }
    return -1;
  }

  function getTerrainAt(screenX) {
    if (state.nextForcedTerrain && TERRAIN_TYPES[state.nextForcedTerrain]) {
      return TERRAIN_TYPES[state.nextForcedTerrain];
    }
    const worldX = screenX + state.scrollX * 0.65;
    const idx = Math.floor(Math.max(0, worldX) / TERRAIN_SEGMENT_WIDTH);
    const key = TERRAIN_SEQUENCE[idx % TERRAIN_SEQUENCE.length];
    return TERRAIN_TYPES[key] || TERRAIN_TYPES.safe;
  }

  function updateHUD() {
    const t = TERRAIN_TYPES[state.currentTerrain] || TERRAIN_TYPES.safe;
    const lvlInfo = LEVELS[state.level] || LEVELS.easy;
    const lvlNum = state.level === "hard" ? "L3" : state.level === "medium" ? "L2" : "L1";

    if (ui.level) ui.level.textContent = `${lvlNum} · ${lvlInfo.label}`;
    if (ui.terrain) {
      ui.terrain.textContent = t.label;
      ui.terrain.style.color = t.color;
    }
    if (ui.timer) {
      ui.timer.textContent =
        state.level === "easy" || state.routeTimerMax <= 0
          ? "No Limit"
          : `${Math.max(0, state.routeTimer).toFixed(1)}s`;
      ui.timer.style.color =
        state.level !== "easy" && state.routeTimer <= 2.0 ? "#ff6b6b" : "#e6f4ff";
    }
    if (ui.safety) {
      ui.safety.classList.remove("hud-safe", "hud-moderate", "hud-danger");
      if (t.riskLevel === "low") {
        ui.safety.textContent = "Safe";
        ui.safety.classList.add("hud-safe");
      } else if (t.riskLevel === "medium") {
        ui.safety.textContent = "Moderate";
        ui.safety.classList.add("hud-moderate");
      } else {
        ui.safety.textContent = "Unsafe";
        ui.safety.classList.add("hud-danger");
      }
    }
    if (ui.danger) {
      const pct = Math.round(state.dangerLevel);
      ui.danger.textContent = `${pct}%`;
      ui.danger.style.color = pct >= 65 ? "#ff6b6b" : pct >= 35 ? "#ffd166" : "#5ce1a0";
    }
    if (ui.progress) {
      ui.progress.textContent =
        state.level === "easy"
          ? `${Math.min(3, state.trainingSafePicks)} / 3 Safe`
          : `${Math.floor(state.distance)} m`;
    }
    if (ui.distance) ui.distance.textContent = `${Math.floor(state.distance)} m`;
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
    ui.victoryOverlay.classList.toggle("hidden", state.mode !== GameState.VICTORY);
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    syncOverlays();
    updateHUD();
  }

  function getGroundY(screenX) {
    return 444 + Math.sin((screenX + state.scrollX * 0.65) * 0.012) * 6;
  }

  function resetPlayer() {
    state.player.x = 240;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.jumpOffset = 0;
    state.player.grounded = true;
    state.player.tilt = 0;
    state.player.squash = 1;
    state.player.scarfPhase = 0;
    state.player.y = getGroundY(state.player.x);
    state.sprayParticles = [];
  }

  function resetRun() {
    state.score = 0;
    state.distance = 0;
    state.currentTerrain = "safe";
    state.nextForcedTerrain = null;
    state.routeCooldown = 0;
    state.routeFlashTimer = 0;
    state.hoveredRouteIndex = -1;
    state.dangerLevel = 0;
    state.warningBeepCooldown = 0;
    state.trainingActive = state.level === "easy";
    state.trainingSafePicks = 0;
    state.trainingTone = "info";
    state.trainingMessage = state.trainingActive
      ? "Level 1 Training (No Time Pressure): Select the green LOW RISK path to minimize exposure."
      : state.level === "medium"
        ? "Level 2: Glacier Pass — 4 route choices & active avalanche danger! Choose wisely."
        : state.level === "hard"
          ? "Level 3: Summit Drop — extreme speed & storm conditions!"
          : "";
    state.feedbackPopups = [];
    state.blockers = [];
    state.blockerSpawnTimer = 2.0;
    state.hitCooldown = 0;
    generateRouteOptions();
    resetPlayer();
    updateHUD();
  }

  function startGame() {
    playBeep(660, 0.1);
    resetRun();
    state.lastTimestamp = performance.now();
    setMode(GameState.PLAYING);
  }

  function triggerLose(reason) {
    if (state.mode !== GameState.PLAYING) return;
    if (ui.gameoverReason) ui.gameoverReason.textContent = reason;
    ui.finalScore.textContent = Math.floor(state.score).toString();
    playSfx("fail");
    setMode(GameState.GAMEOVER);
  }

  function triggerWin(eyebrow, reason) {
    if (state.mode !== GameState.PLAYING) return;
    if (ui.victoryEyebrow) ui.victoryEyebrow.textContent = eyebrow;
    if (ui.victoryReason) ui.victoryReason.textContent = reason;
    if (ui.nextLevelBtn) {
      ui.nextLevelBtn.style.display = state.level === "hard" ? "none" : "inline-block";
    }
    ui.victoryScore.textContent = Math.floor(state.score).toString();
    playSfx("victory");
    setMode(GameState.VICTORY);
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
    state.time += dt;

    // Animate ambient snowfall and parallax scroll in non-paused states
    if (state.mode !== GameState.PAUSED) {
      const activeLevel = LEVELS[state.level] || LEVELS.easy;
      const scrollSpeed =
        state.mode === GameState.PLAYING ? activeLevel.speed * 9 : 18;
      state.scrollX += scrollSpeed * dt;

      for (const flake of state.snowflakes) {
        const windBoost = state.level === "hard" ? 2.1 : state.level === "medium" ? 1.55 : 1;
        const sway = Math.sin(state.time * 1.4 + flake.driftPhase) * 14 * windBoost;
        flake.x += (flake.speedX * windBoost + sway) * dt;
        flake.y += flake.speedY * (0.9 + 0.25 * windBoost) * dt;

        if (flake.y > LOGICAL_HEIGHT + 6) {
          flake.y = -6;
          flake.x = Math.random() * LOGICAL_WIDTH;
        }
        if (flake.x < -6) flake.x = LOGICAL_WIDTH + 6;
        if (flake.x > LOGICAL_WIDTH + 6) flake.x = -6;
      }
    }

    if (state.mode !== GameState.PLAYING) return;

    // Progression loop (incremental so route bonuses & collision penalties are preserved)
    const activeLevel = LEVELS[state.level] || LEVELS.easy;
    state.distance += dt * activeLevel.speed;
    if (state.level !== "easy") {
      state.score += dt * activeLevel.speed * 10 * activeLevel.multiplier;
    }
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      localStorage.setItem(STORAGE_KEY_BEST, Math.floor(state.bestScore).toString());
    }

    // Winning condition: reach the destination distance on Level 2 / Level 3
    if (state.level === "medium" && state.distance >= 250) {
      triggerWin("Level 2 Completed", "You navigated Glacier Pass and reached the safe lodge!");
      return;
    }
    if (state.level === "hard" && state.distance >= 400) {
      triggerWin("Summit Drop Completed", "You conquered Avalanche Route and reached the valley!");
      return;
    }

    updatePlayer(dt);
    updateBlockers(dt);
    checkTerrainCollisions(dt);
    updateRouteTimer(dt);
    updateAvalancheDanger(dt);
    for (let i = state.feedbackPopups.length - 1; i >= 0; i--) {
      const pop = state.feedbackPopups[i];
      pop.y -= 36 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.feedbackPopups.splice(i, 1);
    }
    if (state.routeFlashTimer > 0) {
      state.routeFlashTimer = Math.max(0, state.routeFlashTimer - dt);
      if (state.routeFlashTimer === 0) {
        generateRouteOptions();
      }
    }
    updateHUD();
  }

  function checkTerrainCollisions(dt) {
    // Keep Level 1 calm for training
    if (state.level === "easy") return;
    if (state.hitCooldown > 0) return;

    const p = state.player;
    const terrain = getTerrainAt(p.x);

    // Check exposed granite rock obstacles in rocky terrain segments
    if (terrain.key === "rocky" && p.jumpOffset > -18) {
      const groundShift = state.scrollX * 0.65;
      const worldX = p.x + groundShift;
      const segIdx = Math.floor(Math.max(0, worldX) / TERRAIN_SEGMENT_WIDTH);
      const segStartX = segIdx * TERRAIN_SEGMENT_WIDTH - groundShift;
      const rocks = [
        { ox: 65, r: 16 },
        { ox: 175, r: 22 },
        { ox: 295, r: 14 },
        { ox: 365, r: 18 },
      ];

      for (const rk of rocks) {
        const rx = segStartX + rk.ox;
        const ry = getGroundY(rx) - rk.r * 0.45;
        const dist = Math.hypot(p.x - rx, (p.y - 12) - ry);
        if (dist < rk.r + 10) {
          state.hitCooldown = 1.0;
          state.dangerLevel = Math.min(100, state.dangerLevel + 10);
          state.score = Math.max(0, state.score - 15);
          p.vy = -240;
          p.grounded = false;
          playBeep(200, 0.12);
          state.feedbackPopups.push({
            text: "ROCK HIT! +10% DANGER",
            color: "#ffd166",
            x: p.x,
            y: p.y - 62,
            life: 1.15,
            maxLife: 1.15,
          });
          break;
        }
      }
    }
  }

  function updateRouteTimer(dt) {
    // No time pressure in Level 1
    if (state.level === "easy" || state.routeTimerMax <= 0) return;
    if (state.routeFlashTimer > 0) return;

    state.routeTimer -= dt;
    if (state.routeTimer <= 0) {
      triggerLose("Time ran out before you selected a safe route!");
      return;
    }
  }

  function updateBlockers(dt) {
    // Keep Level 1 calm and blocker-free for training
    if (state.level === "easy") return;

    if (state.hitCooldown > 0) {
      state.hitCooldown = Math.max(0, state.hitCooldown - dt);
    }

    state.blockerSpawnTimer -= dt;
    if (state.blockerSpawnTimer <= 0) {
      const isIce = Math.random() > 0.45;
      const radius = isIce ? 16 + Math.random() * 6 : 20 + Math.random() * 7;
      const baseSpeed = state.level === "hard" ? 310 : 230;
      state.blockers.push({
        x: LOGICAL_WIDTH + radius + 20,
        radius,
        speed: baseSpeed + Math.random() * 70,
        rotation: 0,
        type: isIce ? "ice" : "snowball",
      });
      state.blockerSpawnTimer =
        state.level === "hard"
          ? 1.5 + Math.random() * 1.1
          : 2.3 + Math.random() * 1.4;
    }

    const p = state.player;
    for (let i = state.blockers.length - 1; i >= 0; i--) {
      const b = state.blockers[i];
      b.x -= b.speed * dt;
      b.rotation -= (b.speed / b.radius) * dt * 0.65;

      // Trailing snow puff behind moving blocker
      if (Math.random() < 0.4) {
        const bgY = getGroundY(b.x);
        state.sprayParticles.push({
          x: b.x + b.radius * 0.6,
          y: bgY - 2,
          vx: 35 + Math.random() * 45,
          vy: -20 - Math.random() * 40,
          radius: 2 + Math.random() * 2.5,
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55,
        });
      }

      const by = getGroundY(b.x) - b.radius + 4;
      const dx = p.x - b.x;
      const dy = p.y - 22 - by;
      const dist = Math.hypot(dx, dy);

      if (dist < b.radius + 16 && state.hitCooldown === 0) {
        state.hitCooldown = 1.1;
        state.dangerLevel = Math.min(100, state.dangerLevel + 18);
        state.score = Math.max(0, state.score - 25);
        playBeep(170, 0.16);
        state.feedbackPopups.push({
          text: "BLOCKED! +18% DANGER",
          color: "#ff6b6b",
          x: p.x,
          y: p.y - 64,
          life: 1.2,
          maxLife: 1.2,
        });
      }

      if (b.x < -b.radius - 40) {
        state.blockers.splice(i, 1);
      }
    }
  }

  function drawBlockers() {
    for (const b of state.blockers) {
      const groundY = getGroundY(b.x);
      const by = groundY - b.radius + 4;

      // Ground shadow
      ctx.fillStyle = "rgba(11, 22, 34, 0.25)";
      ctx.beginPath();
      ctx.ellipse(b.x, groundY + 4, b.radius * 0.9, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(b.x, by);
      ctx.rotate(b.rotation);

      if (b.type === "snowball") {
        ctx.fillStyle = "#eef7ff";
        ctx.strokeStyle = "#b8d4e8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Swirling snow patches
        ctx.fillStyle = "rgba(155, 195, 222, 0.55)";
        ctx.beginPath();
        ctx.arc(-b.radius * 0.3, -b.radius * 0.2, b.radius * 0.28, 0, Math.PI * 2);
        ctx.arc(b.radius * 0.25, b.radius * 0.28, b.radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Jagged ice boulder
        ctx.fillStyle = "#6aa7cc";
        ctx.strokeStyle = "#d9f0ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const sides = 7;
        for (let s = 0; s < sides; s++) {
          const angle = (s / sides) * Math.PI * 2;
          const r = b.radius * (s % 2 === 0 ? 1.0 : 0.78);
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function updateAvalancheDanger(dt) {
    const terrain = TERRAIN_TYPES[state.currentTerrain] || TERRAIN_TYPES.safe;

    // Level 1 (Blue Ridge): no time pressure and no game-over from danger
    if (state.level === "easy") {
      const target = terrain.riskLevel === "high" ? 35 : terrain.riskLevel === "medium" ? 18 : 0;
      state.dangerLevel += (target - state.dangerLevel) * Math.min(1, dt * 2.5);
      return;
    }

    let rate = -14; // Low risk cools down danger
    if (terrain.riskLevel === "medium") rate = 6.5;
    else if (terrain.riskLevel === "high") rate = 22;

    state.dangerLevel = Math.max(0, Math.min(100, state.dangerLevel + rate * dt));

    if (state.warningBeepCooldown > 0) {
      state.warningBeepCooldown = Math.max(0, state.warningBeepCooldown - dt);
    }

    if ((terrain.riskLevel === "high" || state.dangerLevel >= 70) && state.warningBeepCooldown === 0) {
      playSfx("warning");
      state.warningBeepCooldown = 1.2;
    }

    if (state.dangerLevel >= 100) {
      triggerLose("Avalanche danger reached 100%!");
    }
  }

  function updatePlayer(dt) {
    const p = state.player;
    const moveLeft = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
    const moveRight = state.keys.has("ArrowRight") || state.keys.has("KeyD");
    const inputX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    const terrain = getTerrainAt(p.x);
    state.currentTerrain = terrain.key;

    // Smooth horizontal acceleration & damping (modified by terrain)
    const maxSpeed = 290;
    const accel = 1600;
    const friction = 9 * terrain.drag;
    if (inputX !== 0) {
      p.vx += inputX * accel * dt;
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
    } else {
      p.vx -= p.vx * Math.min(1, friction * dt);
      if (Math.abs(p.vx) < 2) p.vx = 0;
    }

    p.x += (p.vx + terrain.slopePull) * dt;
    p.x = Math.max(90, Math.min(LOGICAL_WIDTH - 90, p.x));

    // Jump physics
    const jumpPressed =
      state.keys.has("Space") || state.keys.has("ArrowUp") || state.keys.has("KeyW");
    if (jumpPressed && p.grounded) {
      p.vy = -440;
      p.grounded = false;
      p.squash = 1.18;
      playBeep(560, 0.08);
    }

    const gravity = 1280;
    if (!p.grounded) {
      p.vy += gravity * dt;
      p.jumpOffset += p.vy * dt;
      if (p.jumpOffset >= 0) {
        p.jumpOffset = 0;
        p.vy = 0;
        p.grounded = true;
        p.squash = 0.84;
        // Landing snow puff burst
        const landY = getGroundY(p.x);
        for (let k = 0; k < 8; k++) {
          state.sprayParticles.push({
            x: p.x + (Math.random() - 0.5) * 28,
            y: landY,
            vx: (Math.random() - 0.5) * 140 - 30,
            vy: -40 - Math.random() * 80,
            radius: 2 + Math.random() * 3.5,
            life: 0.4 + Math.random() * 0.25,
            maxLife: 0.65,
          });
        }
      }
    }

    // Smoothly return squash/stretch to 1
    p.squash += (1 - p.squash) * Math.min(1, dt * 12);

    // Follow ground slope + smooth body tilt
    const groundY = getGroundY(p.x);
    p.y = groundY + p.jumpOffset;
    const targetTilt = p.grounded
      ? (p.vx / maxSpeed) * 0.22 + 0.05
      : Math.max(-0.28, Math.min(0.28, p.vy * 0.00045));
    p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 10);
    p.scarfPhase += dt * (p.grounded ? 11 : 15);

    // Snow spray particles when grounded
    if (p.grounded && Math.random() < terrain.sprayRate) {
      state.sprayParticles.push({
        x: p.x - 16 + (Math.random() - 0.5) * 8,
        y: groundY - 2,
        vx: -85 - Math.random() * 90,
        vy: -25 - Math.random() * 55,
        radius: 1.8 + Math.random() * 2.8,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }

    for (let i = state.sprayParticles.length - 1; i >= 0; i--) {
      const s = state.sprayParticles[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 180 * dt;
      s.life -= dt;
      if (s.life <= 0) state.sprayParticles.splice(i, 1);
    }
  }

  function drawSkyAndAtmosphere() {
    // Winter twilight sky gradient (stormier glacier palette on Level 2+)
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT * 0.78);
    if (state.level === "medium") {
      sky.addColorStop(0, "#050d1a");
      sky.addColorStop(0.35, "#0d1f36");
      sky.addColorStop(0.7, "#1a3b59");
      sky.addColorStop(1, "#4e7694");
    } else if (state.level === "hard") {
      sky.addColorStop(0, "#080b14");
      sky.addColorStop(0.35, "#181d33");
      sky.addColorStop(0.7, "#2c3654");
      sky.addColorStop(1, "#5c6f8c");
    } else {
      sky.addColorStop(0, "#071525");
      sky.addColorStop(0.35, "#0f2740");
      sky.addColorStop(0.7, "#1e4466");
      sky.addColorStop(1, "#5c8eb2");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle aurora shimmer band
    const auroraShift = Math.sin(state.time * 0.35) * 18;
    const aurora = ctx.createLinearGradient(0, 40, LOGICAL_WIDTH, 180);
    aurora.addColorStop(0, "rgba(86, 204, 242, 0)");
    aurora.addColorStop(0.35, "rgba(86, 204, 242, 0.08)");
    aurora.addColorStop(0.55, "rgba(128, 255, 219, 0.11)");
    aurora.addColorStop(0.8, "rgba(86, 204, 242, 0.05)");
    aurora.addColorStop(1, "rgba(86, 204, 242, 0)");
    ctx.fillStyle = aurora;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.bezierCurveTo(260, 50 + auroraShift, 620, 155 - auroraShift, LOGICAL_WIDTH, 85);
    ctx.lineTo(LOGICAL_WIDTH, 210);
    ctx.bezierCurveTo(640, 230 - auroraShift, 280, 140 + auroraShift, 0, 200);
    ctx.closePath();
    ctx.fill();

    // Twinkling stars
    for (const star of state.stars) {
      const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(state.time * star.speed + star.phase));
      ctx.fillStyle = `rgba(230, 244, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon with soft winter halo
    const moonX = 785;
    const moonY = 92;
    const halo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 96);
    halo.addColorStop(0, "rgba(224, 244, 255, 0.5)");
    halo.addColorStop(0.4, "rgba(148, 208, 245, 0.18)");
    halo.addColorStop(1, "rgba(148, 208, 245, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#eef7ff";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMountainPeak(x, baseY, width, height, shadowColor, lightColor, snowColor) {
    const peakX = x + width * 0.5;
    const peakY = baseY - height;

    // Shadowed left slope
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(peakX + width * 0.08, baseY);
    ctx.closePath();
    ctx.fill();

    // Lit right slope
    ctx.fillStyle = lightColor;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(x + width, baseY);
    ctx.lineTo(peakX + width * 0.08, baseY);
    ctx.closePath();
    ctx.fill();

    // Snow cap
    const capH = height * 0.34;
    const leftEdgeX = peakX - width * 0.17;
    const rightEdgeX = peakX + width * 0.17;
    const capY = peakY + capH;

    ctx.fillStyle = snowColor;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(rightEdgeX, capY);
    ctx.lineTo(peakX + width * 0.07, capY - capH * 0.22);
    ctx.lineTo(peakX + width * 0.01, capY + capH * 0.1);
    ctx.lineTo(peakX - width * 0.06, capY - capH * 0.26);
    ctx.lineTo(leftEdgeX, capY);
    ctx.closePath();
    ctx.fill();
  }

  function drawMountains() {
    const farOffset = (state.scrollX * 0.06) % LOGICAL_WIDTH;
    const farPeaks = [
      { x: -120, w: 340, h: 225 },
      { x: 140, w: 390, h: 265 },
      { x: 430, w: 350, h: 215 },
      { x: 670, w: 420, h: 275 },
    ];
    for (const copy of [0, 1]) {
      const shift = copy * LOGICAL_WIDTH - farOffset;
      for (const p of farPeaks) {
        drawMountainPeak(
          p.x + shift,
          410,
          p.w,
          p.h,
          "#19354d",
          "#285070",
          "#cbe4f6"
        );
      }
    }

    // Misty horizon haze between mountain layers
    const haze = ctx.createLinearGradient(0, 290, 0, 425);
    haze.addColorStop(0, "rgba(182, 220, 244, 0)");
    haze.addColorStop(1, "rgba(195, 228, 247, 0.34)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 290, LOGICAL_WIDTH, 135);

    const midOffset = (state.scrollX * 0.14) % LOGICAL_WIDTH;
    const midPeaks = [
      { x: -80, w: 290, h: 165 },
      { x: 170, w: 330, h: 195 },
      { x: 470, w: 300, h: 155 },
      { x: 710, w: 340, h: 190 },
    ];
    for (const copy of [0, 1]) {
      const shift = copy * LOGICAL_WIDTH - midOffset;
      for (const p of midPeaks) {
        drawMountainPeak(
          p.x + shift,
          435,
          p.w,
          p.h,
          "#20445f",
          "#366687",
          "#e6f4ff"
        );
      }
    }
  }

  function drawPineTree(x, groundY, scale, color) {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(scale, scale);

    // Trunk
    ctx.fillStyle = "#3a2d28";
    ctx.fillRect(-5, -18, 10, 18);

    // Layered pine tiers
    const tiers = [
      { y: -16, w: 32, h: 30 },
      { y: -36, w: 26, h: 28 },
      { y: -54, w: 19, h: 24 },
    ];

    for (const tier of tiers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, tier.y - tier.h);
      ctx.lineTo(-tier.w, tier.y);
      ctx.lineTo(tier.w, tier.y);
      ctx.closePath();
      ctx.fill();

      // Snow dusting on branches
      ctx.fillStyle = "#e8f5ff";
      ctx.beginPath();
      ctx.moveTo(0, tier.y - tier.h);
      ctx.lineTo(-tier.w * 0.56, tier.y - tier.h * 0.44);
      ctx.lineTo(-tier.w * 0.18, tier.y - tier.h * 0.56);
      ctx.lineTo(0, tier.y - tier.h * 0.4);
      ctx.lineTo(tier.w * 0.2, tier.y - tier.h * 0.56);
      ctx.lineTo(tier.w * 0.56, tier.y - tier.h * 0.44);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawGroundAndTrees() {
    const farSpan = LOGICAL_WIDTH + 160;
    const farShift = state.scrollX * 0.28;
    for (const tree of state.treesFar) {
      const x = ((tree.x - farShift) % farSpan + farSpan) % farSpan - 80;
      drawPineTree(x, 424, tree.scale, tree.tint);
    }

    // Back rolling snow ridge
    ctx.fillStyle = "#bdddf2";
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 422);
    for (let x = 0; x <= LOGICAL_WIDTH; x += 60) {
      const y = 422 + Math.sin((x + state.scrollX * 0.32) * 0.008) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Foreground trees
    const nearSpan = LOGICAL_WIDTH + 220;
    const nearShift = state.scrollX * 0.55;
    for (const tree of state.treesNear) {
      const x = ((tree.x - nearShift) % nearSpan + nearSpan) % nearSpan - 110;
      drawPineTree(x, 456, tree.scale, tree.tint);
    }

    // Main snow-covered ground / slope with distinct terrain segments
    const groundShift = state.scrollX * 0.65;
    const firstIdx = Math.floor(groundShift / TERRAIN_SEGMENT_WIDTH) - 1;
    const lastIdx = Math.ceil((groundShift + LOGICAL_WIDTH) / TERRAIN_SEGMENT_WIDTH) + 1;

    for (let idx = firstIdx; idx <= lastIdx; idx++) {
      const safeIdx = ((idx % TERRAIN_SEQUENCE.length) + TERRAIN_SEQUENCE.length) % TERRAIN_SEQUENCE.length;
      const t = TERRAIN_TYPES[TERRAIN_SEQUENCE[safeIdx]];
      const startX = idx * TERRAIN_SEGMENT_WIDTH - groundShift;
      const endX = startX + TERRAIN_SEGMENT_WIDTH;

      const grad = ctx.createLinearGradient(0, 438, 0, LOGICAL_HEIGHT);
      grad.addColorStop(0, t.topColor);
      grad.addColorStop(0.45, t.midColor);
      grad.addColorStop(1, t.bottomColor);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(startX, LOGICAL_HEIGHT);
      for (let x = startX; x <= endX; x += 28) {
        ctx.lineTo(x, getGroundY(x));
      }
      ctx.lineTo(endX, getGroundY(endX));
      ctx.lineTo(endX, LOGICAL_HEIGHT);
      ctx.closePath();
      ctx.fill();

      // Subtle top edge highlight for segment clarity
      ctx.strokeStyle = t.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = startX; x <= endX; x += 28) {
        const y = getGroundY(x);
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      drawTerrainProps(t.key, startX, endX);
    }
  }

  function drawTerrainProps(type, startX, endX) {
    if (type === "safe") {
      // Groomed trail marker flags
      for (let offset = 70; offset < TERRAIN_SEGMENT_WIDTH - 40; offset += 140) {
        const fx = startX + offset;
        const fy = getGroundY(fx);
        ctx.strokeStyle = "#3a5a73";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy - 34);
        ctx.stroke();
        ctx.fillStyle = "#56ccf2";
        ctx.beginPath();
        ctx.moveTo(fx, fy - 34);
        ctx.lineTo(fx + 18, fy - 27);
        ctx.lineTo(fx, fy - 20);
        ctx.closePath();
        ctx.fill();
      }
    } else if (type === "slope") {
      // Animated avalanche snow-slide rushing across the danger zone
      const slideProgress = (state.time * 0.55) % 1;
      const waveX = startX + slideProgress * (TERRAIN_SEGMENT_WIDTH - 40);
      const waveGroundY = getGroundY(waveX);

      // Faint sweeping powder mist behind the avalanche wave
      const mist = ctx.createLinearGradient(startX, 240, waveX + 40, waveGroundY);
      mist.addColorStop(0, "rgba(235, 246, 255, 0)");
      mist.addColorStop(0.55, "rgba(220, 240, 255, 0.22)");
      mist.addColorStop(1, "rgba(245, 251, 255, 0.52)");
      ctx.fillStyle = mist;
      ctx.beginPath();
      ctx.moveTo(startX, 260);
      ctx.lineTo(waveX + 35, waveGroundY - 26);
      ctx.lineTo(waveX + 35, waveGroundY + 12);
      ctx.lineTo(startX, waveGroundY + 12);
      ctx.closePath();
      ctx.fill();

      // Billowing tumbling snow puffs along the avalanche front
      for (let k = 0; k < 5; k++) {
        const px = waveX - k * 24 + Math.sin(state.time * 8 + k) * 5;
        const py = getGroundY(px) - 10 - k * 14 + Math.cos(state.time * 7 + k * 2) * 4;
        const pr = 18 - k * 1.8;
        if (px >= startX - 10 && px <= endX + 10) {
          ctx.fillStyle = k === 0 ? "rgba(255, 255, 255, 0.9)" : `rgba(230, 244, 255, ${(0.72 - k * 0.1).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Warning chevron signposts for dangerous slope
      for (let offset = 80; offset < TERRAIN_SEGMENT_WIDTH - 50; offset += 150) {
        const sx = startX + offset;
        const sy = getGroundY(sx);
        ctx.strokeStyle = "#4c2626";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - 38);
        ctx.stroke();
        ctx.fillStyle = "#ff6b6b";
        ctx.beginPath();
        ctx.moveTo(sx, sy - 54);
        ctx.lineTo(sx + 13, sy - 34);
        ctx.lineTo(sx - 13, sy - 34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", sx, sy - 37);
      }
      // Subtle icy diagonal speed streaks
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 2;
      for (let offset = 40; offset < TERRAIN_SEGMENT_WIDTH; offset += 95) {
        const lx = startX + offset;
        const ly = getGroundY(lx) + 22;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 42, ly + 10);
        ctx.stroke();
      }
    } else if (type === "rocky") {
      // Exposed granite rocks along the slope
      const rocks = [
        { ox: 65, r: 16 },
        { ox: 175, r: 22 },
        { ox: 295, r: 14 },
        { ox: 365, r: 18 },
      ];
      for (const rk of rocks) {
        const rx = startX + rk.ox;
        const ry = getGroundY(rx) + 4;
        ctx.fillStyle = "#5c6c7a";
        ctx.beginPath();
        ctx.moveTo(rx - rk.r, ry);
        ctx.lineTo(rx - rk.r * 0.4, ry - rk.r * 0.9);
        ctx.lineTo(rx + rk.r * 0.35, ry - rk.r * 0.72);
        ctx.lineTo(rx + rk.r, ry);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#8d9eaa";
        ctx.beginPath();
        ctx.moveTo(rx - rk.r * 0.4, ry - rk.r * 0.9);
        ctx.lineTo(rx + rk.r * 0.35, ry - rk.r * 0.72);
        ctx.lineTo(rx + rk.r * 0.1, ry);
        ctx.lineTo(rx - rk.r * 0.18, ry);
        ctx.closePath();
        ctx.fill();
      }
    } else if (type === "snow") {
      // Deep puffy snow drifts
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      for (let offset = 45; offset < TERRAIN_SEGMENT_WIDTH; offset += 85) {
        const dx = startX + offset;
        const dy = getGroundY(dx) + 2;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 38, 9, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === "protected") {
      // Protective wooden snow-fence / avalanche gallery posts with warm lanterns
      const yLeft = getGroundY(startX + 20) - 64;
      const yRight = getGroundY(endX - 20) - 64;
      ctx.fillStyle = "rgba(28, 56, 48, 0.55)";
      ctx.beginPath();
      ctx.moveTo(startX + 20, yLeft);
      ctx.lineTo(endX - 20, yRight);
      ctx.lineTo(endX - 20, yRight + 10);
      ctx.lineTo(startX + 20, yLeft + 10);
      ctx.closePath();
      ctx.fill();

      for (let offset = 35; offset < TERRAIN_SEGMENT_WIDTH - 20; offset += 115) {
        const px = startX + offset;
        const py = getGroundY(px);
        ctx.fillStyle = "#5c4033";
        ctx.fillRect(px - 4, py - 62, 8, 64);

        // Warm guide lantern
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(px, py - 52, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 209, 102, 0.25)";
        ctx.beginPath();
        ctx.arc(px, py - 52, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawBackground() {
    drawSkyAndAtmosphere();
    drawMountains();
    drawGroundAndTrees();
  }

  function drawSnow() {
    for (const flake of state.snowflakes) {
      if (flake.radius > 3.0) {
        ctx.fillStyle = `rgba(230, 244, 255, ${(flake.alpha * 0.28).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(230, 244, 255, ${flake.alpha})`;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer() {
    const p = state.player;
    const groundY = getGroundY(p.x);
    const heightRatio = Math.max(0.35, 1 + p.jumpOffset / 160);

    // Ground shadow (shrinks while jumping)
    const activeTerrain = TERRAIN_TYPES[state.currentTerrain] || TERRAIN_TYPES.safe;
    if (activeTerrain.riskLevel === "high" && p.grounded) {
      const ringPulse = 0.5 + 0.5 * Math.sin(state.time * 10);
      ctx.strokeStyle = `rgba(255, 107, 107, ${(0.45 + 0.45 * ringPulse).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(p.x, groundY + 3, 28, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(18, 52, 74, 0.22)";
    ctx.beginPath();
    ctx.ellipse(p.x, groundY + 3, 24 * heightRatio, 5.5 * heightRatio, 0, 0, Math.PI * 2);
    ctx.fill();

    // Snow spray behind skis
    for (const s of state.sprayParticles) {
      const alpha = Math.max(0, s.life / s.maxLife) * 0.85;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const bob = p.grounded ? Math.sin(state.time * 13) * 1.8 : 0;

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(p.tilt);
    ctx.scale(1 / Math.sqrt(p.squash), p.squash);

    // Snowboard / skis
    ctx.strokeStyle = "#12263a";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(18, 0);
    ctx.quadraticCurveTo(25, -1, 27, -7);
    ctx.stroke();

    // Flowing scarf (animated wave)
    const w1 = Math.sin(p.scarfPhase) * 4;
    const w2 = Math.cos(p.scarfPhase * 1.1) * 5;
    ctx.strokeStyle = "#ff5e5b";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.bezierCurveTo(-16, -34 + w1, -26, -30 + w2, -36, -26 + w1);
    ctx.stroke();

    // Legs (bent in riding stance)
    ctx.strokeStyle = "#1c3144";
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(-2, -10);
    ctx.lineTo(-6, -2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.lineTo(9, -10);
    ctx.lineTo(7, -2);
    ctx.stroke();

    // Torso (winter parka)
    ctx.fillStyle = "#2f80ed";
    ctx.beginPath();
    ctx.roundRect(-10, -39, 20, 24, 8);
    ctx.fill();

    // Jacket highlight stripe
    ctx.fillStyle = "#56ccf2";
    ctx.fillRect(-4, -35, 10, 6);

    // Ski pole / arm
    ctx.strokeStyle = "#e6f4ff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(6, -28);
    ctx.lineTo(-18, -14);
    ctx.stroke();

    ctx.strokeStyle = "#1f5ec2";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(2, -31);
    ctx.lineTo(11, -24);
    ctx.stroke();

    // Head + helmet
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath();
    ctx.arc(1, -46, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0e2438";
    ctx.beginPath();
    ctx.arc(0, -48, 10, Math.PI, Math.PI * 2.05);
    ctx.closePath();
    ctx.fill();

    // Goggles
    ctx.fillStyle = "#56ccf2";
    ctx.beginPath();
    ctx.roundRect(1, -50, 9, 5, 2.5);
    ctx.fill();

    ctx.restore();
  }

  function drawRouteOptions() {
    if (state.mode !== GameState.PLAYING && state.mode !== GameState.PAUSED) return;

    ctx.save();
    ctx.textAlign = "center";

    // Subtle label above route buttons
    ctx.fillStyle = "rgba(230, 244, 255, 0.85)";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      state.routeOptions.length === 4
        ? "TAP OR CLICK A ROUTE PATH (OR PRESS 1 - 4)"
        : "TAP OR CLICK A ROUTE PATH (OR PRESS 1 / 2 / 3)",
      LOGICAL_WIDTH / 2,
      298
    );

    // Countdown timer bar for Level 2+ timing challenge
    if (state.level !== "easy" && state.routeTimerMax > 0) {
      const barW = 300;
      const barH = 10;
      const bx = (LOGICAL_WIDTH - barW) / 2;
      const by = 274;
      const ratio = Math.max(0, state.routeTimer / state.routeTimerMax);
      const urgent = state.routeTimer <= 2.0;
      const barColor = urgent ? "#ff6b6b" : ratio < 0.55 ? "#ffd166" : "#56ccf2";

      ctx.fillStyle = "rgba(11, 22, 34, 0.72)";
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 6);
      ctx.fill();

      ctx.fillStyle = barColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(4, barW * ratio), barH, 6);
      ctx.fill();

      ctx.fillStyle = barColor;
      ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${state.routeTimer.toFixed(1)}s`, bx + barW + 10, by + 9);
      ctx.textAlign = "center";
    }

    for (const opt of state.routeOptions) {
      const info = TERRAIN_TYPES[opt.key] || TERRAIN_TYPES.safe;
      const isHovered = opt.index === state.hoveredRouteIndex;
      const isSelected = opt.selected;
      const isSafe = info.riskLevel === "low";

      // Smooth hover/selection lift animation on route cards
      const liftY = isSelected ? -6 : isHovered ? -4 : 0;
      const drawY = opt.y + liftY;
      const drawScale = isSelected ? 1.04 : isHovered ? 1.02 : 1;

      ctx.save();
      ctx.translate(opt.x + opt.w / 2, drawY + opt.h / 2);
      ctx.scale(drawScale, drawScale);
      ctx.translate(-(opt.x + opt.w / 2), -(drawY + opt.h / 2));

      // Soft outer glow on low-risk routes so safer paths stand out
      if (isSafe) {
        ctx.save();
        ctx.shadowColor = "rgba(92, 225, 160, 0.55)";
        ctx.shadowBlur = isHovered ? 18 : 10;
      }

      ctx.fillStyle = isSelected
        ? "rgba(255, 255, 255, 0.24)"
        : isHovered
          ? "rgba(18, 42, 64, 0.9)"
          : "rgba(11, 22, 34, 0.78)";

      ctx.strokeStyle = isSelected || isHovered ? info.riskColor : isSafe ? "rgba(92, 225, 160, 0.7)" : "rgba(230, 244, 255, 0.28)";
      ctx.lineWidth = isSelected ? 3 : isHovered ? 2.5 : isSafe ? 2 : 1.5;

      ctx.beginPath();
      ctx.roundRect(opt.x, drawY, opt.w, opt.h, 12);
      ctx.fill();
      ctx.stroke();

      if (isSafe) ctx.restore();

      // Key badge colored by risk level
      ctx.fillStyle = info.riskColor;
      ctx.beginPath();
      ctx.arc(opt.x + 20, drawY + opt.h / 2, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#081421";
      ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(String(opt.index + 1), opt.x + 20, drawY + opt.h / 2 + 4);

      // Route name
      ctx.fillStyle = "#f2f9ff";
      ctx.font = "700 12.5px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(opt.label, opt.x + 36, drawY + 22);

      // 3-bar avalanche exposure meter
      const barStartX = opt.x + 36;
      const barY = drawY + 33;
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = b < info.riskBars ? info.riskColor : "rgba(230, 244, 255, 0.18)";
        ctx.beginPath();
        ctx.roundRect(barStartX + b * 14, barY, 10, 8, 2);
        ctx.fill();
      }

      // Risk label + dynamic avalanche exposure percentage
      ctx.fillStyle = info.riskColor;
      ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`${opt.exposure}% EXP`, barStartX + 46, barY + 8);
      ctx.textAlign = "center";

      // Animated guiding arrow over the LOW RISK card during first Level 1 training pick
      if (state.trainingActive && state.trainingSafePicks === 0 && isSafe) {
        const bounce = Math.sin(state.time * 6) * 5;
        const ax = opt.x + opt.w / 2;
        const ay = drawY - 16 + bounce;
        ctx.fillStyle = "#5ce1a0";
        ctx.beginPath();
        ctx.moveTo(ax, ay + 8);
        ctx.lineTo(ax - 7, ay - 2);
        ctx.lineTo(ax + 7, ay - 2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    // Hover-to-explore preview text in Level 1
    let bannerText = state.trainingMessage;
    let bannerTone = state.trainingTone;
    if (state.level === "easy" && state.hoveredRouteIndex !== -1) {
      const hovered = state.routeOptions[state.hoveredRouteIndex];
      if (hovered) {
        const hInfo = TERRAIN_TYPES[hovered.key];
        if (hInfo.key === "protected") {
          bannerText = "Protected Route: Barriers deflect snow slides — safest choice!";
          bannerTone = "good";
        } else if (hInfo.key === "safe") {
          bannerText = "Safe Terrain: Groomed slope with low avalanche exposure.";
          bannerTone = "good";
        } else if (hInfo.key === "rocky") {
          bannerText = "Rocky Area: Exposed boulders add moderate avalanche risk.";
          bannerTone = "warn";
        } else if (hInfo.key === "snow") {
          bannerText = "Snow-Covered Path: Deep powder increases moderate risk.";
          bannerTone = "warn";
        } else if (hInfo.key === "slope") {
          bannerText = "Dangerous Slope: Steep icy face — HIGH avalanche exposure!";
          bannerTone = "danger";
        }
      }
    }

    // Level 1 training coaching banner
    if (bannerText) {
      const bw = 600;
      const bh = 38;
      const bx = (LOGICAL_WIDTH - bw) / 2;
      const by = 240;
      const borderColor =
        bannerTone === "good"
          ? "#5ce1a0"
          : bannerTone === "danger"
            ? "#ff6b6b"
            : bannerTone === "warn"
              ? "#ffd166"
              : "#56ccf2";

      ctx.fillStyle = "rgba(8, 19, 30, 0.86)";
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f2f9ff";
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(bannerText, LOGICAL_WIDTH / 2, by + 23);
    }

    // Legend below cards
    const legendY = 382;
    const items = [
      { label: "Low Exposure", color: "#5ce1a0", x: LOGICAL_WIDTH / 2 - 140 },
      { label: "Moderate", color: "#ffd166", x: LOGICAL_WIDTH / 2 },
      { label: "High Exposure", color: "#ff6b6b", x: LOGICAL_WIDTH / 2 + 130 },
    ];
    ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
    for (const item of items) {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(item.x - 44, legendY - 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(230, 244, 255, 0.85)";
      ctx.textAlign = "left";
      ctx.fillText(item.label, item.x - 35, legendY);
    }

    ctx.restore();
  }

  function drawAvalancheWarnings() {
    if (state.mode !== GameState.PLAYING && state.mode !== GameState.PAUSED) return;

    const terrain = TERRAIN_TYPES[state.currentTerrain] || TERRAIN_TYPES.safe;
    const isHighDanger = terrain.riskLevel === "high" || state.dangerLevel >= 65;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 7);

    // Pulsing edge vignette when danger is elevated
    if (state.dangerLevel >= 45 || terrain.riskLevel === "high") {
      const intensity = Math.min(0.42, (state.dangerLevel / 100) * 0.35 + (terrain.riskLevel === "high" ? 0.12 : 0));
      const vignette = ctx.createRadialGradient(
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT / 2,
        LOGICAL_WIDTH * 0.25,
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT / 2,
        LOGICAL_WIDTH * 0.62
      );
      vignette.addColorStop(0, "rgba(255, 70, 70, 0)");
      vignette.addColorStop(1, `rgba(255, 65, 65, ${(intensity * (0.65 + 0.35 * pulse)).toFixed(2)})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // Compact avalanche danger gauge (top-left)
    const gx = 18;
    const gy = 18;
    const gw = 190;
    const gh = 48;

    ctx.save();
    ctx.fillStyle = "rgba(11, 22, 34, 0.78)";
    ctx.strokeStyle = isHighDanger ? "rgba(255, 107, 107, 0.85)" : "rgba(230, 244, 255, 0.22)";
    ctx.lineWidth = isHighDanger ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e6f4ff";
    ctx.font = "700 10.5px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("AVALANCHE DANGER", gx + 12, gy + 18);

    const barX = gx + 12;
    const barY = gy + 26;
    const barW = gw - 24;
    const barH = 11;
    const fillRatio = state.dangerLevel / 100;
    const fillColor =
      state.dangerLevel >= 65 ? "#ff6b6b" : state.dangerLevel >= 35 ? "#ffd166" : "#5ce1a0";

    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 6);
    ctx.fill();

    if (fillRatio > 0) {
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(8, barW * fillRatio), barH, 6);
      ctx.fill();
    }

    ctx.fillStyle = fillColor;
    ctx.textAlign = "right";
    ctx.fillText(`${Math.round(state.dangerLevel)}%`, gx + gw - 12, gy + 18);

    // Floating warning banner when on unsafe terrain
    if (isHighDanger) {
      const bw = 390;
      const bh = 36;
      const bx = (LOGICAL_WIDTH - bw) / 2;
      const by = 20;

      ctx.fillStyle = `rgba(180, 35, 35, ${(0.78 + 0.18 * pulse).toFixed(2)})`;
      ctx.strokeStyle = "rgba(255, 190, 190, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚠ AVALANCHE DANGER — Choose a Safer Route!", LOGICAL_WIDTH / 2, by + 23);
    }

    ctx.restore();
  }

  function drawFeedbackPopups() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "800 15px 'Segoe UI', system-ui, sans-serif";
    for (const pop of state.feedbackPopups) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(8, 19, 30, 0.72)";
      ctx.beginPath();
      ctx.roundRect(pop.x - 95, pop.y - 18, 190, 26, 999);
      ctx.fill();
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle avalanche tremor when riding inside a high-risk slope
    const curTerrain = TERRAIN_TYPES[state.currentTerrain] || TERRAIN_TYPES.safe;
    const shake =
      state.mode === GameState.PLAYING && curTerrain.riskLevel === "high"
        ? 1.8
        : 0;
    ctx.save();
    if (shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * shake * 2,
        (Math.random() - 0.5) * shake * 2
      );
    }

    drawBackground();
    if (state.mode === GameState.PLAYING || state.mode === GameState.PAUSED) {
      drawRouteOptions();
      drawBlockers();
      drawPlayer();
      drawFeedbackPopups();
      drawAvalancheWarnings();
    }
    drawSnow();
    ctx.restore();

    if (state.mode === GameState.PLAYING) {
      ctx.fillStyle = "rgba(11, 22, 34, 0.55)";
      ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "Click/Tap a Route Path (1-3)  •  ← / → or A / D to carve  •  Space / W / ↑ to jump",
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT - 18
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
    ui.gameoverMenuBtn.addEventListener("click", () => {
      playBeep(440, 0.06);
      setMode(GameState.MENU);
    });
    ui.victoryReplayBtn.addEventListener("click", startGame);
    ui.nextLevelBtn.addEventListener("click", () => {
      const order = ["easy", "medium", "hard"];
      const currentIdx = order.indexOf(state.level);
      const nextKey = order[Math.min(order.length - 1, currentIdx + 1)] || "medium";
      selectLevel(nextKey);
      startGame();
    });
    ui.victoryMenuBtn.addEventListener("click", () => {
      playBeep(440, 0.06);
      setMode(GameState.MENU);
    });

    window.addEventListener("keydown", (event) => {
      state.keys.add(event.code);

      if (state.mode === GameState.PLAYING) {
        if (event.code === "Digit1") selectRoute(0);
        else if (event.code === "Digit2") selectRoute(1);
        else if (event.code === "Digit3") selectRoute(2);
        else if (event.code === "Digit4") selectRoute(3);
      }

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

    canvas.addEventListener("pointermove", (event) => {
      if (state.mode !== GameState.PLAYING) {
        state.hoveredRouteIndex = -1;
        canvas.style.cursor = "default";
        return;
      }
      const { x, y } = getCanvasCoords(event);
      const hit = hitTestRoute(x, y);
      state.hoveredRouteIndex = hit;
      canvas.style.cursor = hit !== -1 ? "pointer" : "default";
    });

    canvas.addEventListener("pointerdown", (event) => {
      if (state.mode !== GameState.PLAYING) return;
      const { x, y } = getCanvasCoords(event);
      const hit = hitTestRoute(x, y);
      if (hit !== -1) {
        selectRoute(hit);
      }
    });

    window.addEventListener("keyup", (event) => {
      state.keys.delete(event.code);
    });

    window.addEventListener("resize", setupCanvas);

    // Mobile touch / pointer hold controls mapped to existing input keys
    const bindHold = (el, keyCode) => {
      if (!el) return;
      const press = (e) => {
        e.preventDefault();
        state.keys.add(keyCode);
      };
      const release = () => {
        state.keys.delete(keyCode);
      };
      el.addEventListener("pointerdown", press);
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      el.addEventListener("pointerleave", release);
    };

    bindHold(ui.touchLeft, "ArrowLeft");
    bindHold(ui.touchRight, "ArrowRight");
    bindHold(ui.touchJump, "Space");
  }

  function init() {
    setupCanvas();
    createStars();
    createTrees();
    createSnowflakes();
    resetPlayer();
    updateSoundUI();
    bindEvents();
    setMode(GameState.MENU);
    state.lastTimestamp = performance.now();
    state.rafId = requestAnimationFrame(loop);
  }

  init();
})();
