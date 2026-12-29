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
    stars: [],
    treesFar: [],
    treesNear: [],
    sprayParticles: [],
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
    resetPlayer();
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
    state.time += dt;

    // Animate ambient snowfall and parallax scroll in non-paused states
    if (state.mode !== GameState.PAUSED) {
      const activeLevel = LEVELS[state.level] || LEVELS.easy;
      const scrollSpeed =
        state.mode === GameState.PLAYING ? activeLevel.speed * 9 : 18;
      state.scrollX += scrollSpeed * dt;

      for (const flake of state.snowflakes) {
        const sway = Math.sin(state.time * 1.4 + flake.driftPhase) * 14;
        flake.x += (flake.speedX + sway) * dt;
        flake.y += flake.speedY * dt;

        if (flake.y > LOGICAL_HEIGHT + 6) {
          flake.y = -6;
          flake.x = Math.random() * LOGICAL_WIDTH;
        }
        if (flake.x < -6) flake.x = LOGICAL_WIDTH + 6;
        if (flake.x > LOGICAL_WIDTH + 6) flake.x = -6;
      }
    }

    if (state.mode !== GameState.PLAYING) return;

    // Placeholder progression loop (gameplay entities will be added in later phases)
    const activeLevel = LEVELS[state.level] || LEVELS.easy;
    state.distance += dt * activeLevel.speed;
    state.score = state.distance * 10 * activeLevel.multiplier;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      localStorage.setItem(STORAGE_KEY_BEST, Math.floor(state.bestScore).toString());
    }

    updatePlayer(dt);
    updateHUD();
  }

  function updatePlayer(dt) {
    const p = state.player;
    const moveLeft = state.keys.has("ArrowLeft") || state.keys.has("KeyA");
    const moveRight = state.keys.has("ArrowRight") || state.keys.has("KeyD");
    const inputX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    // Smooth horizontal acceleration & damping
    const maxSpeed = 290;
    const accel = 1600;
    const friction = 9;
    if (inputX !== 0) {
      p.vx += inputX * accel * dt;
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
    } else {
      p.vx -= p.vx * Math.min(1, friction * dt);
      if (Math.abs(p.vx) < 2) p.vx = 0;
    }

    p.x += p.vx * dt;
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
    if (p.grounded && Math.random() < 0.75) {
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
    // Winter twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT * 0.78);
    sky.addColorStop(0, "#071525");
    sky.addColorStop(0.35, "#0f2740");
    sky.addColorStop(0.7, "#1e4466");
    sky.addColorStop(1, "#5c8eb2");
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

    // Main snow-covered ground / slope
    const slope = ctx.createLinearGradient(0, 438, 0, LOGICAL_HEIGHT);
    slope.addColorStop(0, "#f2f9ff");
    slope.addColorStop(0.45, "#d8ecfb");
    slope.addColorStop(1, "#a7cbe6");
    ctx.fillStyle = slope;
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_HEIGHT);
    ctx.lineTo(0, 444);
    for (let x = 0; x <= LOGICAL_WIDTH; x += 48) {
      const y = 444 + Math.sin((x + state.scrollX * 0.65) * 0.012) * 6;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Subtle snow drift streaks
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    const driftSpan = 260;
    const driftOffset = (state.scrollX * 0.85) % driftSpan;
    for (let x = -driftSpan; x < LOGICAL_WIDTH + driftSpan; x += driftSpan) {
      ctx.beginPath();
      ctx.ellipse(x - driftOffset + 90, 486, 68, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - driftOffset + 210, 514, 52, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBackground() {
    drawSkyAndAtmosphere();
    drawMountains();
    drawGroundAndTrees();
  }

  function drawSnow() {
    for (const flake of state.snowflakes) {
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

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawBackground();
    if (state.mode === GameState.PLAYING || state.mode === GameState.PAUSED) {
      drawPlayer();
    }
    drawSnow();

    if (state.mode === GameState.PLAYING) {
      ctx.fillStyle = "rgba(11, 22, 34, 0.55)";
      ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "← / → or A / D to carve  •  Space / W / ↑ to jump",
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
