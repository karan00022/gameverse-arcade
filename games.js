(() => {
  "use strict";

  const STORAGE_KEY = "gameverse_arcade_state_v1";

  const GAMES = [
    { id: "shoot",  emoji: "🚀", name: "Space Shooter",       category: "action",  desc: "Blast incoming asteroids & fighters" },
    { id: "runner", emoji: "🏃", name: "Endless Runner",      category: "action",  desc: "Jump barriers & beat your distance" },
    { id: "snake",  emoji: "🐍", name: "Snake Game",          category: "classic", desc: "Eat apples, grow long, don't crash" },
    { id: "brick",  emoji: "🧱", name: "Brick Breaker",       category: "classic", desc: "Bounce the ball to shatter neon rows" },
    { id: "race",   emoji: "🏎️", name: "Car Racing",          category: "action",  desc: "Weave through traffic at high speed" },
    { id: "alien",  emoji: "👾", name: "Alien Attack",        category: "action",  desc: "Defend Earth from invader waves" },
    { id: "flappy", emoji: "🐦", name: "Flappy Bird",         category: "action",  desc: "Tap to soar cleanly between pipes" },
    { id: "ttt",    emoji: "❌", name: "Tic Tac Toe",         category: "classic", desc: "Play smart AI or a friend locally" },
    { id: "memory", emoji: "🧠", name: "Memory Match",        category: "puzzle",  desc: "Flip cards & find all 6 pairs" },
    { id: "rps",    emoji: "✊", name: "Rock Paper Scissors", category: "classic", desc: "Outsmart the CPU & build a streak" },
    { id: "mole",   emoji: "🔨", name: "Whack a Mole",        category: "action",  desc: "Bonk moles fast, dodge the bombs" },
    { id: "pong",   emoji: "🏓", name: "Pong",                category: "classic", desc: "Classic paddle duel vs smart AI" },
    { id: "maze",   emoji: "🌀", name: "Maze Runner",         category: "puzzle",  desc: "Collect gems & reach the exit gate" },
    { id: "coins",  emoji: "🪙", name: "Catch Coins",         category: "action",  desc: "Catch gold & gems, avoid bombs" },
    { id: "puzzle", emoji: "🔢", name: "Number Puzzle",       category: "puzzle",  desc: "Slide tiles into order from 1 to 8" }
  ];

  // Persistent arcade state
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          totalScore: Number(parsed.totalScore) || 0,
          gamesPlayed: Number(parsed.gamesPlayed) || 0,
          bestScores: parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {},
          soundOn: parsed.soundOn !== false
        };
      }
    } catch (_) {
      // ignore storage errors
    }
    return { totalScore: 0, gamesPlayed: 0, bestScores: {}, soundOn: true };
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // ignore storage errors
    }
  }

  // Web Audio sound helper (zero external assets)
  let audioCtx = null;
  function getAudio() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function beep(freq = 440, duration = 0.08, type = "sine", volume = 0.06, slideTo = null) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const sfx = {
    point: () => beep(660, 0.07, "triangle", 0.055, 920),
    bonus: () => { beep(587, 0.08, "triangle", 0.06, 880); setTimeout(() => beep(880, 0.12, "triangle", 0.06, 1175), 65); },
    shoot: () => beep(520, 0.06, "square", 0.025, 220),
    hit:   () => beep(190, 0.11, "sawtooth", 0.05, 80),
    jump:  () => beep(280, 0.09, "sine", 0.045, 560),
    win:   () => { beep(523, 0.1, "triangle", 0.06); setTimeout(() => beep(659, 0.1, "triangle", 0.06), 90); setTimeout(() => beep(784, 0.22, "triangle", 0.07), 180); },
    over:  () => { beep(300, 0.14, "sawtooth", 0.05, 190); setTimeout(() => beep(190, 0.25, "sawtooth", 0.05, 95), 130); },
    click: () => beep(480, 0.04, "sine", 0.03)
  };

  // DOM references
  const totalScoreEl = document.getElementById("totalScore");
  const gamesPlayedEl = document.getElementById("gamesPlayed");
  const topGameEl = document.getElementById("topGame");
  const gameGridEl = document.getElementById("gameGrid");
  const arcadeViewEl = document.getElementById("arcadeView");
  const playAreaEl = document.getElementById("playArea");
  const gameTitleEl = document.getElementById("gameTitle");
  const gameEmojiEl = document.getElementById("gameEmoji");
  const runScoreEl = document.getElementById("runScore");
  const bestScoreEl = document.getElementById("bestScore");
  const outputEl = document.getElementById("gameOutput");
  const touchControlsEl = document.getElementById("touchControls");
  const gameHintEl = document.getElementById("gameHint");
  const overlayEl = document.getElementById("gameOverlay");
  const overlayEmojiEl = document.getElementById("overlayEmoji");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlayMessageEl = document.getElementById("overlayMessage");
  const overlayScoreEl = document.getElementById("overlayScore");
  const overlayBestEl = document.getElementById("overlayBest");
  const soundToggleBtn = document.getElementById("soundToggle");
  const resetScoresBtn = document.getElementById("resetScoresBtn");
  const backBtn = document.getElementById("backBtn");
  const overlayBackBtn = document.getElementById("overlayBackBtn");
  const playAgainBtn = document.getElementById("playAgainBtn");

  // Runtime lifecycle management
  let active = false;
  let currentGame = null;
  let runScore = 0;
  let currentFilter = "all";
  let rafId = null;
  let intervals = [];
  let timeouts = [];
  let cleanupFns = [];
  const heldKeys = new Set();

  function addInterval(fn, ms) {
    const id = setInterval(fn, ms);
    intervals.push(id);
    return id;
  }

  function addTimeout(fn, ms) {
    const id = setTimeout(() => {
      timeouts = timeouts.filter(t => t !== id);
      if (active) fn();
    }, ms);
    timeouts.push(id);
    return id;
  }

  function setRaf(fn) {
    rafId = requestAnimationFrame(fn);
  }

  function onCleanup(fn) {
    cleanupFns.push(fn);
  }

  function clearRuntime() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    intervals.forEach(clearInterval);
    intervals = [];
    timeouts.forEach(clearTimeout);
    timeouts = [];
    cleanupFns.forEach(fn => {
      try { fn(); } catch (_) {}
    });
    cleanupFns = [];
    heldKeys.clear();
  }

  function bindKeys(onDown, onUp) {
    const downHandler = e => {
      if (!active) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", " "].includes(e.key) || e.code === "Space") {
        e.preventDefault();
      }
      heldKeys.add(e.code);
      heldKeys.add(e.key);
      if (onDown) onDown(e);
    };
    const upHandler = e => {
      heldKeys.delete(e.code);
      heldKeys.delete(e.key);
      if (onUp) onUp(e);
    };
    const blurHandler = () => heldKeys.clear();
    window.addEventListener("keydown", downHandler, { passive: false });
    window.addEventListener("keyup", upHandler);
    window.addEventListener("blur", blurHandler);
    onCleanup(() => {
      window.removeEventListener("keydown", downHandler);
      window.removeEventListener("keyup", upHandler);
      window.removeEventListener("blur", blurHandler);
    });
  }

  function setTouchControls(buttons) {
    touchControlsEl.innerHTML = "";
    if (!buttons || !buttons.length) {
      touchControlsEl.classList.add("hidden");
      return;
    }
    touchControlsEl.classList.remove("hidden");
    buttons.forEach(cfg => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "touch-btn" + (cfg.wide ? " touch-btn-wide" : "");
      btn.textContent = cfg.label;
      btn.setAttribute("aria-label", cfg.aria || cfg.label);

      if (cfg.holdKey) {
        const press = e => { e.preventDefault(); heldKeys.add(cfg.holdKey); if (cfg.onPress) cfg.onPress(); };
        const release = e => { e.preventDefault(); heldKeys.delete(cfg.holdKey); };
        btn.addEventListener("pointerdown", press);
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointerleave", release);
        btn.addEventListener("pointercancel", release);
      } else if (cfg.onClick) {
        btn.addEventListener("pointerdown", e => { e.preventDefault(); cfg.onClick(); });
      }
      touchControlsEl.appendChild(btn);
    });
  }

  function createCanvas(w = 500, h = 320, subbarHtml = "") {
    outputEl.innerHTML = (subbarHtml ? `<div class="game-subbar" id="gameSubbar">${subbarHtml}</div>` : "") +
      `<canvas id="c" width="${w}" height="${h}"></canvas>`;
    const c = document.getElementById("c");
    const ctx = c.getContext("2d");
    return [c, ctx];
  }

  function updateStatsUI() {
    totalScoreEl.textContent = state.totalScore.toLocaleString();
    gamesPlayedEl.textContent = state.gamesPlayed.toLocaleString();

    let bestGame = null;
    let bestVal = 0;
    for (const g of GAMES) {
      const v = Number(state.bestScores[g.id] || 0);
      if (v > bestVal) {
        bestVal = v;
        bestGame = g;
      }
    }
    topGameEl.textContent = bestGame ? `${bestGame.emoji} ${bestGame.name} (${bestVal})` : "—";
    soundToggleBtn.textContent = state.soundOn ? "🔊 Sound On" : "🔇 Sound Off";
    soundToggleBtn.setAttribute("aria-pressed", String(state.soundOn));
  }

  function renderGrid() {
    gameGridEl.innerHTML = "";
    const filtered = currentFilter === "all" ? GAMES : GAMES.filter(g => g.category === currentFilter);
    filtered.forEach(g => {
      const card = document.createElement("div");
      card.className = "game";
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("data-game-id", g.id);
      const best = state.bestScores[g.id] || 0;
      card.innerHTML = `
        <span class="game-cat">${g.category}</span>
        <div class="emoji" aria-hidden="true">${g.emoji}</div>
        <h3>${g.name}</h3>
        <p class="game-desc">${g.desc}</p>
        <div class="game-best">${best > 0 ? `🏆 Best: ${best}` : "New Challenge"}</div>
        <button type="button">PLAY NOW</button>
      `;
      const open = () => { sfx.click(); startGame(g.id); };
      card.addEventListener("click", open);
      card.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
      gameGridEl.appendChild(card);
    });
  }

  function addPoints(n = 1, playSound = true) {
    if (n <= 0) return;
    runScore += n;
    state.totalScore += n;
    if (currentGame && runScore > (state.bestScores[currentGame.id] || 0)) {
      state.bestScores[currentGame.id] = runScore;
    }
    runScoreEl.textContent = runScore;
    bestScoreEl.textContent = currentGame ? (state.bestScores[currentGame.id] || 0) : 0;
    totalScoreEl.textContent = state.totalScore.toLocaleString();
    saveState();
    if (playSound) sfx.point();
  }

  function endGame(title, message = "", emoji = "🏁", isWin = false) {
    if (!active) return;
    active = false;
    clearRuntime();
    if (currentGame) {
      const best = Math.max(state.bestScores[currentGame.id] || 0, runScore);
      state.bestScores[currentGame.id] = best;
      saveState();
      updateStatsUI();
      overlayBestEl.textContent = best;
    }
    overlayEmojiEl.textContent = emoji;
    overlayTitleEl.textContent = title;
    overlayMessageEl.textContent = message;
    overlayScoreEl.textContent = runScore;
    overlayEl.classList.remove("hidden");
    if (isWin) sfx.win();
    else sfx.over();
  }

  function backToArcade() {
    active = false;
    clearRuntime();
    currentGame = null;
    overlayEl.classList.add("hidden");
    playAreaEl.classList.add("hidden");
    arcadeViewEl.classList.remove("hidden");
    touchControlsEl.innerHTML = "";
    touchControlsEl.classList.add("hidden");
    updateStatsUI();
    renderGrid();
  }

  function startGame(id) {
    const meta = GAMES.find(g => g.id === id);
    if (!meta) return;
    clearRuntime();
    active = true;
    currentGame = meta;
    runScore = 0;
    state.gamesPlayed += 1;
    saveState();
    updateStatsUI();

    arcadeViewEl.classList.add("hidden");
    playAreaEl.classList.remove("hidden");
    overlayEl.classList.add("hidden");
    gameEmojiEl.textContent = meta.emoji;
    gameTitleEl.textContent = meta.name;
    runScoreEl.textContent = "0";
    bestScoreEl.textContent = state.bestScores[meta.id] || 0;
    outputEl.innerHTML = "";
    setTouchControls([]);
    gameHintEl.textContent = "";

    const fn = gameRegistry[meta.id];
    if (fn) fn();
    window.scrollTo({ top: Math.min(window.scrollY, 120), behavior: "smooth" });
  }

  // Helper: clamp value
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  // Helper: bind canvas horizontal pointer drag
  function bindPointerX(canvas, onMove) {
    let dragging = false;
    const update = e => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      onMove(x);
    };
    const down = e => { dragging = true; update(e); };
    const move = e => { if (dragging || e.pointerType === "mouse") update(e); };
    const up = () => { dragging = false; };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    onCleanup(() => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    });
  }

  function bindPointerY(canvas, onMove) {
    let dragging = false;
    const update = e => {
      const rect = canvas.getBoundingClientRect();
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      onMove(y);
    };
    const down = e => { dragging = true; update(e); };
    const move = e => { if (dragging || e.pointerType === "mouse") update(e); };
    const up = () => { dragging = false; };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    onCleanup(() => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    });
  }

  // =========================================================================
  // 15 MINI GAMES
  // =========================================================================
  const gameRegistry = {};

  // 1. SPACE SHOOTER
  gameRegistry.shoot = function () {
    const W = 520, H = 340;
    const [c, ctx] = createCanvas(W, H, `<span>Lives: <b id="shLives">❤️❤️❤️</b></span><span>Wave: <b id="shWave">1</b></span>`);
    const livesEl = document.getElementById("shLives");
    const waveEl = document.getElementById("shWave");
    gameHintEl.textContent = "Move: ← / → (or A / D) • Fire: Space (hold or tap) • Supports touch buttons";

    const stars = Array.from({ length: 48 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      s: 0.8 + Math.random() * 1.8,
      v: 0.4 + Math.random() * 1.2
    }));

    let px = W / 2, lives = 3, wave = 1, kills = 0, cooldown = 0, spawnTick = 0;
    let bullets = [], enemies = [], particles = [];

    const fire = () => {
      if (cooldown <= 0 && active) {
        bullets.push({ x: px - 4, y: H - 52, w: 3, h: 12 });
        bullets.push({ x: px + 1, y: H - 52, w: 3, h: 12 });
        cooldown = 9;
        sfx.shoot();
      }
    };

    bindKeys(e => {
      if (e.code === "Space") fire();
    });
    setTouchControls([
      { label: "◀", holdKey: "ArrowLeft", aria: "Move left" },
      { label: "🔥 FIRE", holdKey: "Space", wide: true, onPress: fire, aria: "Fire lasers" },
      { label: "▶", holdKey: "ArrowRight", aria: "Move right" }
    ]);

    function boom(x, y, color) {
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1 + Math.random() * 3.2;
        particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 18 + Math.random() * 10, color });
      }
    }

    function draw() {
      if (!active) return;
      ctx.fillStyle = "#060b1c";
      ctx.fillRect(0, 0, W, H);

      // Stars
      ctx.fillStyle = "#b8c7ff";
      for (const st of stars) {
        st.y += st.v;
        if (st.y > H) { st.y = 0; st.x = Math.random() * W; }
        ctx.globalAlpha = 0.35 + st.v * 0.3;
        ctx.fillRect(st.x, st.y, st.s, st.s);
      }
      ctx.globalAlpha = 1;

      // Controls
      if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA")) px -= 5.4;
      if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD")) px += 5.4;
      px = clamp(px, 22, W - 22);
      if (heldKeys.has("Space")) fire();
      if (cooldown > 0) cooldown--;

      // Spawn enemies
      spawnTick++;
      const spawnRate = Math.max(24, 56 - wave * 4);
      if (spawnTick >= spawnRate) {
        spawnTick = 0;
        const type = Math.random() < 0.25 && wave >= 2 ? "heavy" : "fast";
        enemies.push({
          x: 24 + Math.random() * (W - 48),
          y: -22,
          r: type === "heavy" ? 16 : 12,
          hp: type === "heavy" ? 2 : 1,
          vy: (type === "heavy" ? 1.4 : 2.1) + wave * 0.22,
          color: type === "heavy" ? "#ff9f43" : "#ff5e7e"
        });
      }

      // Move bullets
      bullets.forEach(b => b.y -= 8.5);
      bullets = bullets.filter(b => b.y + b.h > 0);

      // Move enemies & collisions
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        en.y += en.vy;

        // Check bullet collision (remove only matching bullet)
        for (let j = bullets.length - 1; j >= 0; j--) {
          const b = bullets[j];
          if (Math.abs(b.x - en.x) < en.r + 4 && Math.abs(b.y - en.y) < en.r + 6) {
            bullets.splice(j, 1);
            en.hp--;
            boom(b.x, b.y, "#ffe066");
            if (en.hp <= 0) {
              boom(en.x, en.y, en.color);
              enemies.splice(i, 1);
              kills++;
              addPoints(en.r > 14 ? 3 : 1);
              const nextWave = 1 + Math.floor(kills / 10);
              if (nextWave !== wave) {
                wave = nextWave;
                waveEl.textContent = wave;
                sfx.bonus();
              }
            }
            break;
          }
        }
      }

      // Check enemy passed bottom or hit player
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        const hitPlayer = Math.abs(en.x - px) < en.r + 14 && Math.abs(en.y - (H - 36)) < en.r + 14;
        if (en.y > H + 12 || hitPlayer) {
          boom(en.x, Math.min(en.y, H - 10), "#ff4d6d");
          enemies.splice(i, 1);
          lives--;
          sfx.hit();
          livesEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
          if (lives <= 0) {
            endGame("Mission Failed!", `You cleared ${kills} enemy ships and reached Wave ${wave}.`, "💥");
            return;
          }
        }
      }

      // Draw bullets
      ctx.fillStyle = "#ffe066";
      bullets.forEach(b => ctx.fillRect(b.x, b.y, b.w, b.h));

      // Draw enemies
      enemies.forEach(en => {
        ctx.fillStyle = en.color;
        ctx.beginPath();
        ctx.moveTo(en.x, en.y + en.r);
        ctx.lineTo(en.x - en.r, en.y - en.r * 0.7);
        ctx.lineTo(en.x, en.y - en.r * 0.25);
        ctx.lineTo(en.x + en.r, en.y - en.r * 0.7);
        ctx.closePath();
        ctx.fill();
      });

      // Draw player ship
      ctx.save();
      ctx.translate(px, H - 34);
      ctx.fillStyle = "#5ee7ff";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(-15, 12);
      ctx.lineTo(-5, 6);
      ctx.lineTo(5, 6);
      ctx.lineTo(15, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffcf5c";
      ctx.fillRect(-3, 7, 6, 6 + Math.random() * 6);
      ctx.restore();

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        ctx.globalAlpha = Math.max(0, pt.life / 24);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, 3, 3);
        if (pt.life <= 0) particles.splice(i, 1);
      }
      ctx.globalAlpha = 1;

      setRaf(draw);
    }
    draw();
  };

  // 2. ENDLESS RUNNER
  gameRegistry.runner = function () {
    const W = 540, H = 300, GROUND = 248;
    const [c, ctx] = createCanvas(W, H, `<span>Speed: <b id="runSpd">1.0x</b></span><span>Distance: <b id="runDist">0m</b></span>`);
    const spdEl = document.getElementById("runSpd");
    const distEl = document.getElementById("runDist");
    gameHintEl.textContent = "Jump: Space / ↑ / W / Tap canvas • Double-jump enabled!";

    let y = GROUND - 34, vy = 0, jumps = 0, speed = 5.2, dist = 0, spawnIn = 60, frame = 0;
    let obstacles = [];

    const jump = () => {
      if (!active) return;
      if (jumps < 2) {
        vy = jumps === 0 ? -12.4 : -10.8;
        jumps++;
        sfx.jump();
      }
    };

    bindKeys(e => {
      if (e.code === "Space" || e.key === "ArrowUp" || e.code === "KeyW") jump();
    });
    const tap = e => { e.preventDefault(); jump(); };
    c.addEventListener("pointerdown", tap);
    onCleanup(() => c.removeEventListener("pointerdown", tap));
    setTouchControls([{ label: "⬆ JUMP", wide: true, onClick: jump, aria: "Jump" }]);

    function draw() {
      if (!active) return;
      frame++;
      speed = Math.min(11.5, 5.2 + frame / 900);
      dist += speed * 0.08;
      if (frame % 35 === 0) {
        addPoints(1, false);
        spdEl.textContent = (speed / 5.2).toFixed(1) + "x";
        distEl.textContent = Math.floor(dist) + "m";
      }

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#101b3f");
      grad.addColorStop(1, "#1a224d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Parallax skyline
      ctx.fillStyle = "#16244f";
      const offset = (frame * speed * 0.25) % 120;
      for (let i = -1; i < 6; i++) {
        const bx = i * 120 - offset;
        ctx.fillRect(bx, 175, 42, GROUND - 175);
        ctx.fillRect(bx + 50, 198, 55, GROUND - 198);
      }

      // Ground line
      ctx.fillStyle = "#5ee7ff";
      ctx.fillRect(0, GROUND, W, 3);
      ctx.fillStyle = "#0e1530";
      ctx.fillRect(0, GROUND + 3, W, H - GROUND);

      // Runner physics
      vy += 0.62;
      y += vy;
      if (y >= GROUND - 34) {
        y = GROUND - 34;
        vy = 0;
        jumps = 0;
      }

      // Spawn obstacles
      spawnIn--;
      if (spawnIn <= 0) {
        const tall = Math.random() < 0.35;
        obstacles.push({ x: W + 10, w: tall ? 24 : 20, h: tall ? 44 : 28 });
        spawnIn = Math.max(48, Math.floor(92 - speed * 3.2) + Math.floor(Math.random() * 45));
      }

      // Obstacles
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.x -= speed;
        ctx.fillStyle = "#ff5e7e";
        ctx.fillRect(o.x, GROUND - o.h, o.w, o.h);
        ctx.fillStyle = "#ff9fb3";
        ctx.fillRect(o.x + 3, GROUND - o.h + 3, o.w - 6, 4);

        // Slightly forgiving hitbox
        const px = 72, pw = 24, ph = 34;
        if (px + pw - 4 > o.x + 2 && px + 4 < o.x + o.w - 2 && y + ph - 2 > GROUND - o.h + 2) {
          endGame("You Crashed!", `You ran ${Math.floor(dist)} meters before hitting a barrier.`, "💥");
          return;
        }
        if (o.x + o.w < 0) {
          obstacles.splice(i, 1);
          addPoints(2);
        }
      }

      // Runner sprite
      ctx.fillStyle = "#5cf2a4";
      ctx.fillRect(72, y, 24, 28);
      ctx.fillStyle = "#081222";
      ctx.fillRect(88, y + 6, 5, 5);
      // Animated legs
      const stride = y < GROUND - 34 ? 4 : Math.sin(frame * 0.35) * 6;
      ctx.fillStyle = "#3dd98b";
      ctx.fillRect(74 + stride, y + 28, 7, 7);
      ctx.fillRect(85 - stride, y + 28, 7, 7);

      setRaf(draw);
    }
    draw();
  };

  // 3. SNAKE GAME
  gameRegistry.snake = function () {
    const SIZE = 400, CELL = 20, GRID = SIZE / CELL;
    const [c, ctx] = createCanvas(SIZE, SIZE, `<span>Length: <b id="snLen">3</b></span>`);
    const lenEl = document.getElementById("snLen");
    gameHintEl.textContent = "Move: Arrow Keys or WASD • Swipe/tap buttons on mobile";

    let snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    let dir = { x: 1, y: 0 };
    let queue = [];
    let food = spawnFood();
    let speedMs = 130;

    function spawnFood() {
      let pt;
      do {
        pt = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
      } while (snake.some(s => s.x === pt.x && s.y === pt.y));
      return pt;
    }

    function queueDir(nx, ny) {
      const last = queue.length ? queue[queue.length - 1] : dir;
      if (last.x === -nx && last.y === -ny) return;
      if (last.x === nx && last.y === ny) return;
      if (queue.length < 3) queue.push({ x: nx, y: ny });
    }

    bindKeys(e => {
      if (e.key === "ArrowUp" || e.code === "KeyW") queueDir(0, -1);
      if (e.key === "ArrowDown" || e.code === "KeyS") queueDir(0, 1);
      if (e.key === "ArrowLeft" || e.code === "KeyA") queueDir(-1, 0);
      if (e.key === "ArrowRight" || e.code === "KeyD") queueDir(1, 0);
    });

    setTouchControls([
      { label: "◀", onClick: () => queueDir(-1, 0), aria: "Left" },
      { label: "▲", onClick: () => queueDir(0, -1), aria: "Up" },
      { label: "▼", onClick: () => queueDir(0, 1), aria: "Down" },
      { label: "▶", onClick: () => queueDir(1, 0), aria: "Right" }
    ]);

    function render() {
      ctx.fillStyle = "#080d20";
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Subtle grid
      ctx.strokeStyle = "rgba(140, 131, 255, 0.08)";
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(SIZE, i * CELL); ctx.stroke();
      }

      // Food
      ctx.fillStyle = "#ff5e7e";
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(food.x * CELL + 9, food.y * CELL + 1, 2, 4);

      // Snake
      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? "#6effb2" : "#35c77c";
        ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
        if (idx === 0) {
          ctx.fillStyle = "#091521";
          ctx.fillRect(seg.x * CELL + 5, seg.y * CELL + 5, 3, 3);
          ctx.fillRect(seg.x * CELL + 12, seg.y * CELL + 5, 3, 3);
        }
      });
    }

    function step() {
      if (!active) return;
      if (queue.length) dir = queue.shift();
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID ||
          snake.some(s => s.x === head.x && s.y === head.y)) {
        endGame("Snake Game Over!", `Final length: ${snake.length} segments.`, "🐍");
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        addPoints(2);
        lenEl.textContent = snake.length;
        food = spawnFood();
        speedMs = Math.max(72, speedMs - 3);
      } else {
        snake.pop();
      }
      render();
      addTimeout(step, speedMs);
    }

    render();
    addTimeout(step, speedMs);
  };

  // 4. BRICK BREAKER
  gameRegistry.brick = function () {
    const W = 520, H = 340;
    const [c, ctx] = createCanvas(W, H, `<span>Lives: <b id="brLives">❤️❤️❤️</b></span><span>Level: <b id="brLvl">1</b></span>`);
    const livesEl = document.getElementById("brLives");
    const lvlEl = document.getElementById("brLvl");
    gameHintEl.textContent = "Move paddle: ← / → or Mouse / Touch drag on canvas";

    const palette = ["#ff5e7e", "#ff9f43", "#ffd166", "#5cf2a4", "#5ee7ff"];
    let paddleX = W / 2 - 44, paddleW = 88;
    let bx = W / 2, by = H - 70, dx = 3.2, dy = -3.6;
    let lives = 3, level = 1;
    let bricks = [];

    function buildBricks() {
      bricks = [];
      const rows = Math.min(5, 3 + Math.floor((level - 1) / 1));
      const cols = 10;
      const bw = 46, bh = 17, gap = 4, offsetX = 12, offsetY = 34;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          bricks.push({ x: offsetX + col * (bw + gap), y: offsetY + r * (bh + gap), w: bw, h: bh, alive: true, color: palette[r % palette.length] });
        }
      }
    }

    function resetBall() {
      bx = paddleX + paddleW / 2;
      by = H - 46;
      const speed = Math.min(5.2, 3.6 + (level - 1) * 0.35);
      dx = (Math.random() < 0.5 ? -1 : 1) * speed * 0.8;
      dy = -speed;
    }

    buildBricks();
    bindKeys();
    bindPointerX(c, x => { paddleX = clamp(x - paddleW / 2, 0, W - paddleW); });
    setTouchControls([
      { label: "◀", holdKey: "ArrowLeft", wide: true, aria: "Move left" },
      { label: "▶", holdKey: "ArrowRight", wide: true, aria: "Move right" }
    ]);

    function draw() {
      if (!active) return;
      if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA")) paddleX -= 6.8;
      if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD")) paddleX += 6.8;
      paddleX = clamp(paddleX, 0, W - paddleW);

      bx += dx; by += dy;
      if (bx < 8) { bx = 8; dx = Math.abs(dx); sfx.click(); }
      if (bx > W - 8) { bx = W - 8; dx = -Math.abs(dx); sfx.click(); }
      if (by < 8) { by = 8; dy = Math.abs(dy); sfx.click(); }

      // Paddle bounce with angle control
      if (dy > 0 && by + 8 >= H - 28 && by - 8 <= H - 16 && bx >= paddleX - 4 && bx <= paddleX + paddleW + 4) {
        const hit = ((bx - (paddleX + paddleW / 2)) / (paddleW / 2));
        const speed = Math.hypot(dx, dy);
        dx = hit * speed * 0.85;
        dy = -Math.sqrt(Math.max(4, speed * speed - dx * dx));
        by = H - 36;
        sfx.click();
      }

      if (by > H + 10) {
        lives--;
        sfx.hit();
        livesEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
        if (lives <= 0) {
          endGame("Game Over!", `You reached Level ${level}.`, "🧱");
          return;
        }
        resetBall();
      }

      ctx.fillStyle = "#080d20";
      ctx.fillRect(0, 0, W, H);

      let remaining = 0;
      for (const b of bricks) {
        if (!b.alive) continue;
        remaining++;
        if (bx + 7 > b.x && bx - 7 < b.x + b.w && by + 7 > b.y && by - 7 < b.y + b.h) {
          b.alive = false;
          dy = -dy;
          addPoints(2);
          remaining--;
          continue;
        }
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(b.x, b.y, b.w, 4);
      }

      if (remaining === 0) {
        level++;
        lvlEl.textContent = level;
        addPoints(10, false);
        sfx.bonus();
        buildBricks();
        resetBall();
      }

      // Paddle
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(paddleX, H - 28, paddleW, 12);
      ctx.fillStyle = "#8c83ff";
      ctx.fillRect(paddleX + 6, H - 25, paddleW - 12, 4);

      // Ball
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();

      setRaf(draw);
    }
    draw();
  };

  // 5. CAR RACING
  gameRegistry.race = function () {
    const W = 500, H = 340, ROAD_L = 105, ROAD_R = 395;
    const [c, ctx] = createCanvas(W, H, `<span>Speed: <b id="rcSpd">120 km/h</b></span><span>Passed: <b id="rcPass">0</b></span>`);
    const spdEl = document.getElementById("rcSpd");
    const passEl = document.getElementById("rcPass");
    gameHintEl.textContent = "Steer: ← / → or A / D • Drag on canvas for quick lane changes";

    let px = W / 2, stripeY = 0, spawnTick = 0, passed = 0, speed = 4.5, cars = [];
    const carColors = ["#ff5e7e", "#ff9f43", "#ffd166", "#b388ff", "#ff6b6b"];

    bindKeys();
    bindPointerX(c, x => { px = clamp(x, ROAD_L + 20, ROAD_R - 20); });
    setTouchControls([
      { label: "◀ LEFT", holdKey: "ArrowLeft", wide: true, aria: "Steer left" },
      { label: "RIGHT ▶", holdKey: "ArrowRight", wide: true, aria: "Steer right" }
    ]);

    function drawCar(x, y, color, isPlayer = false) {
      ctx.fillStyle = color;
      ctx.fillRect(x - 16, y, 32, 50);
      ctx.fillStyle = "#0e152e";
      ctx.fillRect(x - 12, y + (isPlayer ? 10 : 28), 24, 12);
      // Wheels
      ctx.fillStyle = "#111";
      ctx.fillRect(x - 19, y + 6, 4, 12);
      ctx.fillRect(x + 15, y + 6, 4, 12);
      ctx.fillRect(x - 19, y + 32, 4, 12);
      ctx.fillRect(x + 15, y + 32, 4, 12);
      if (isPlayer) {
        ctx.fillStyle = "#fff5b8";
        ctx.fillRect(x - 13, y, 7, 4);
        ctx.fillRect(x + 6, y, 7, 4);
      }
    }

    function draw() {
      if (!active) return;
      if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA")) px -= 5.8;
      if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD")) px += 5.8;
      px = clamp(px, ROAD_L + 20, ROAD_R - 20);

      speed = Math.min(9.5, 4.5 + passed * 0.14);
      stripeY = (stripeY + speed * 1.4) % 44;
      spdEl.textContent = Math.round(speed * 28) + " km/h";

      // Grass shoulders
      ctx.fillStyle = "#12322b";
      ctx.fillRect(0, 0, W, H);
      // Asphalt road
      ctx.fillStyle = "#222638";
      ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);
      // Curbs
      ctx.fillStyle = "#ff5e7e";
      for (let y = -44; y < H; y += 44) {
        ctx.fillRect(ROAD_L - 6, y + stripeY, 6, 22);
        ctx.fillRect(ROAD_R, y + stripeY, 6, 22);
      }
      // Lane dividers
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      for (let y = -44; y < H; y += 44) {
        ctx.fillRect(ROAD_L + (ROAD_R - ROAD_L) / 3 - 2, y + stripeY, 4, 24);
        ctx.fillRect(ROAD_L + ((ROAD_R - ROAD_L) * 2) / 3 - 2, y + stripeY, 4, 24);
      }

      // Spawn rival cars in 3 neat lanes
      spawnTick++;
      const spawnGap = Math.max(28, 52 - Math.floor(passed / 3));
      if (spawnTick >= spawnGap) {
        spawnTick = 0;
        const lane = Math.floor(Math.random() * 3);
        const laneX = ROAD_L + 48 + lane * 96;
        if (!cars.some(car => Math.abs(car.x - laneX) < 30 && car.y < 85)) {
          cars.push({ x: laneX, y: -60, color: carColors[Math.floor(Math.random() * carColors.length)] });
        }
      }

      for (let i = cars.length - 1; i >= 0; i--) {
        const car = cars[i];
        car.y += speed;
        drawCar(car.x, car.y, car.color, false);

        if (Math.abs(car.x - px) < 28 && car.y + 46 > H - 68 && car.y < H - 22) {
          endGame("Crash!", `You overtook ${passed} cars at ${Math.round(speed * 28)} km/h!`, "🏎️");
          return;
        }
        if (car.y > H + 10) {
          cars.splice(i, 1);
          passed++;
          passEl.textContent = passed;
          addPoints(2);
        }
      }

      drawCar(px, H - 70, "#5ee7ff", true);
      setRaf(draw);
    }
    draw();
  };

  // 6. ALIEN ATTACK (True Space Invaders style with shields & enemy fire!)
  gameRegistry.alien = function () {
    const W = 520, H = 360;
    const [c, ctx] = createCanvas(W, H, `<span>Lives: <b id="alLives">❤️❤️❤️</b></span><span>Wave: <b id="alWave">1</b></span>`);
    const livesEl = document.getElementById("alLives");
    const waveEl = document.getElementById("alWave");
    gameHintEl.textContent = "Move: ← / → • Shoot: Space • Use the green shields for cover!";

    let px = W / 2, lives = 3, wave = 1, cooldown = 0;
    let bullets = [], eBullets = [], aliens = [], shields = [];
    let swarmDir = 1, swarmTick = 0;

    function buildWave() {
      aliens = [];
      const rows = 4, cols = 8;
      const colors = ["#ff5e7e", "#ff9f43", "#ffd166", "#5cf2a4"];
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          aliens.push({ x: 64 + col * 52, y: 40 + r * 32, alive: true, color: colors[r], pts: (rows - r) });
        }
      }
      shields = [110, 260, 410].map(x => ({ x: x - 28, y: H - 88, hp: 6 }));
      eBullets = [];
    }

    const fire = () => {
      if (cooldown <= 0 && active) {
        bullets.push({ x: px, y: H - 46 });
        cooldown = 12;
        sfx.shoot();
      }
    };

    buildWave();
    bindKeys(e => { if (e.code === "Space") fire(); });
    setTouchControls([
      { label: "◀", holdKey: "ArrowLeft", aria: "Move left" },
      { label: "⚡ SHOOT", holdKey: "Space", wide: true, onPress: fire, aria: "Shoot" },
      { label: "▶", holdKey: "ArrowRight", aria: "Move right" }
    ]);

    function draw() {
      if (!active) return;
      ctx.fillStyle = "#060918";
      ctx.fillRect(0, 0, W, H);

      if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA")) px -= 4.8;
      if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD")) px += 4.8;
      px = clamp(px, 24, W - 24);
      if (heldKeys.has("Space")) fire();
      if (cooldown > 0) cooldown--;

      // Move alien swarm
      const aliveAliens = aliens.filter(a => a.alive);
      if (aliveAliens.length === 0) {
        wave++;
        waveEl.textContent = wave;
        addPoints(10, false);
        sfx.bonus();
        buildWave();
      }

      swarmTick++;
      const stepEvery = Math.max(10, 32 - wave * 3 - Math.floor((32 - aliveAliens.length) / 2));
      if (swarmTick >= stepEvery) {
        swarmTick = 0;
        let hitEdge = false;
        aliveAliens.forEach(a => {
          if ((swarmDir > 0 && a.x > W - 36) || (swarmDir < 0 && a.x < 36)) hitEdge = true;
        });
        if (hitEdge) {
          swarmDir *= -1;
          aliveAliens.forEach(a => a.y += 14);
        } else {
          aliveAliens.forEach(a => a.x += swarmDir * 11);
        }
        // Random alien shoots back
        const shooter = aliveAliens[Math.floor(Math.random() * aliveAliens.length)];
        if (shooter && Math.random() < Math.min(0.85, 0.38 + wave * 0.08)) {
          eBullets.push({ x: shooter.x, y: shooter.y + 10 });
        }
      }

      // Check alien reached bottom
      if (aliveAliens.some(a => a.y > H - 96)) {
        endGame("Aliens Landed!", `You held off the fleet until Wave ${wave}.`, "👾");
        return;
      }

      // Update bullets
      bullets.forEach(b => b.y -= 7.5);
      bullets = bullets.filter(b => b.y > 0);
      eBullets.forEach(b => b.y += 4.2 + wave * 0.25);
      eBullets = eBullets.filter(b => b.y < H);

      // Player bullet vs aliens
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        let hit = false;
        for (const a of aliveAliens) {
          if (Math.abs(b.x - a.x) < 15 && Math.abs(b.y - a.y) < 11) {
            a.alive = false;
            hit = true;
            addPoints(a.pts);
            break;
          }
        }
        if (hit) bullets.splice(j, 1);
      }

      // Enemy bullets vs shields & player
      for (let j = eBullets.length - 1; j >= 0; j--) {
        const eb = eBullets[j];
        const hitShield = shields.find(s => s.hp > 0 && eb.x > s.x && eb.x < s.x + 56 && eb.y > s.y && eb.y < s.y + 16);
        if (hitShield) {
          hitShield.hp--;
          eBullets.splice(j, 1);
          continue;
        }
        if (Math.abs(eb.x - px) < 18 && eb.y > H - 46 && eb.y < H - 18) {
          eBullets.splice(j, 1);
          lives--;
          sfx.hit();
          livesEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
          if (lives <= 0) {
            endGame("Earth Defeated!", `You reached Wave ${wave}.`, "🛸");
            return;
          }
        }
      }

      // Draw shields
      shields.forEach(s => {
        if (s.hp <= 0) return;
        ctx.fillStyle = s.hp > 3 ? "#5cf2a4" : "#ffd166";
        ctx.globalAlpha = 0.35 + (s.hp / 6) * 0.65;
        ctx.fillRect(s.x, s.y, 56, 16);
        ctx.globalAlpha = 1;
      });

      // Draw aliens (pixel sprite look)
      aliveAliens.forEach(a => {
        ctx.fillStyle = a.color;
        ctx.fillRect(a.x - 12, a.y - 7, 24, 14);
        ctx.fillRect(a.x - 15, a.y - 2, 30, 6);
        ctx.fillStyle = "#060918";
        ctx.fillRect(a.x - 6, a.y - 3, 4, 4);
        ctx.fillRect(a.x + 2, a.y - 3, 4, 4);
      });

      // Bullets
      ctx.fillStyle = "#5ee7ff";
      bullets.forEach(b => ctx.fillRect(b.x - 2, b.y - 8, 4, 12));
      ctx.fillStyle = "#ff5e7e";
      eBullets.forEach(b => ctx.fillRect(b.x - 2, b.y, 4, 10));

      // Player cannon
      ctx.fillStyle = "#8c83ff";
      ctx.fillRect(px - 18, H - 30, 36, 14);
      ctx.fillStyle = "#c9c3ff";
      ctx.fillRect(px - 5, H - 42, 10, 14);

      setRaf(draw);
    }
    draw();
  };

  // 7. FLAPPY BIRD
  gameRegistry.flappy = function () {
    const W = 500, H = 330, BIRD_X = 110, GAP = 112;
    const [c, ctx] = createCanvas(W, H, `<span>Pipes Cleared: <b id="flCount">0</b></span>`);
    const countEl = document.getElementById("flCount");
    gameHintEl.textContent = "Flap: Space / ↑ / Click or Tap the canvas!";

    let started = false, y = H / 2 - 10, v = 0, cleared = 0, frame = 0;
    let pipes = [];

    function spawnPipe(x) {
      pipes.push({ x, top: 45 + Math.random() * (H - GAP - 95), passed: false });
    }
    spawnPipe(W + 60);
    spawnPipe(W + 310);

    const flap = () => {
      if (!active) return;
      started = true;
      v = -6.2;
      sfx.jump();
    };

    bindKeys(e => { if (e.code === "Space" || e.key === "ArrowUp") flap(); });
    const tap = e => { e.preventDefault(); flap(); };
    c.addEventListener("pointerdown", tap);
    onCleanup(() => c.removeEventListener("pointerdown", tap));
    setTouchControls([{ label: "🪶 FLAP", wide: true, onClick: flap, aria: "Flap wings" }]);

    function draw() {
      if (!active) return;
      frame++;

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#152b54");
      sky.addColorStop(1, "#25457a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Soft clouds
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 160 - frame * 0.4) % (W + 120) + W + 120) % (W + 120) - 60;
        ctx.beginPath(); ctx.arc(cx, 60 + (i % 2) * 35, 28, 0, Math.PI * 2); ctx.fill();
      }

      if (started) {
        v += 0.34;
        y += v;
        pipes.forEach(p => {
          p.x -= 2.8;
          if (!p.passed && p.x + 48 < BIRD_X) {
            p.passed = true;
            cleared++;
            countEl.textContent = cleared;
            addPoints(2);
          }
        });
        if (pipes.length && pipes[0].x < -60) pipes.shift();
        if (pipes[pipes.length - 1].x < W - 210) spawnPipe(W + 30);
      } else {
        y = H / 2 - 10 + Math.sin(frame * 0.08) * 10;
      }

      // Draw pipes
      for (const p of pipes) {
        ctx.fillStyle = "#3ed98a";
        ctx.fillRect(p.x, 0, 48, p.top);
        ctx.fillRect(p.x, p.top + GAP, 48, H - p.top - GAP);
        ctx.fillStyle = "#6effb2";
        ctx.fillRect(p.x - 4, p.top - 12, 56, 12);
        ctx.fillRect(p.x - 4, p.top + GAP, 56, 12);

        if (started && BIRD_X + 14 > p.x && BIRD_X - 12 < p.x + 48 && (y - 10 < p.top || y + 10 > p.top + GAP)) {
          endGame("Bird Crashed!", `You flew through ${cleared} pipes.`, "🐦");
          return;
        }
      }

      if (started && (y < 0 || y > H - 12)) {
        endGame("Bird Crashed!", `You flew through ${cleared} pipes.`, "🐦");
        return;
      }

      // Draw bird
      ctx.save();
      ctx.translate(BIRD_X, y);
      ctx.rotate(clamp(v * 0.07, -0.5, 0.7));
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff9f43";
      ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(22, 2); ctx.lineTo(12, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(6, -3, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath(); ctx.arc(7, -3, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      if (!started) {
        ctx.fillStyle = "rgba(9, 13, 28, 0.72)";
        ctx.fillRect(W / 2 - 125, H / 2 + 45, 250, 38);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 15px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Tap or press Space to fly!", W / 2, H / 2 + 69);
      }

      setRaf(draw);
    }
    draw();
  };

  // 8. TIC TAC TOE (Smart AI or 2 Players)
  gameRegistry.ttt = function () {
    let vsAI = true;
    let board = Array(9).fill("");
    let turn = "X";
    let roundOver = false;
    gameHintEl.textContent = "Win vs Smart AI for +5 points, or switch to 2-Player mode!";

    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

    function checkWin(b) {
      for (const line of wins) {
        const [a, m, z] = line;
        if (b[a] && b[a] === b[m] && b[m] === b[z]) return { winner: b[a], line };
      }
      return null;
    }

    function aiMove() {
      // Win if possible
      for (let i = 0; i < 9; i++) {
        if (!board[i]) {
          board[i] = "O";
          if (checkWin(board)) return i;
          board[i] = "";
        }
      }
      // Block player win
      for (let i = 0; i < 9; i++) {
        if (!board[i]) {
          board[i] = "X";
          if (checkWin(board)) { board[i] = ""; return i; }
          board[i] = "";
        }
      }
      // Center, corners, sides
      if (!board[4]) return 4;
      const open = [0,2,6,8,1,3,5,7].filter(i => !board[i]);
      return open[Math.floor(Math.random() * open.length)];
    }

    function render() {
      const res = checkWin(board);
      outputEl.innerHTML = `
        <div class="mode-toggle">
          <button type="button" class="pill ${vsAI ? "active" : ""}" id="tttAi">vs Smart AI</button>
          <button type="button" class="pill ${!vsAI ? "active" : ""}" id="ttt2p">2 Players</button>
        </div>
        <div class="game-subbar" id="tttStatus"></div>
        <div class="ttt-board" id="tttBoard"></div>
      `;
      document.getElementById("tttAi").onclick = () => { vsAI = true; resetBoard(); };
      document.getElementById("ttt2p").onclick = () => { vsAI = false; resetBoard(); };

      const status = document.getElementById("tttStatus");
      status.textContent = res ? `${res.winner} Wins!` : (board.every(Boolean) ? "It's a Draw!" : `Turn: ${turn}${vsAI && turn === "O" ? " (AI)" : ""}`);

      const grid = document.getElementById("tttBoard");
      board.forEach((val, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ttt-cell" + (val ? " " + val.toLowerCase() : "") + (res && res.line.includes(idx) ? " win" : "");
        btn.textContent = val;
        btn.disabled = Boolean(val) || roundOver || (vsAI && turn === "O");
        btn.onclick = () => handlePlay(idx);
        grid.appendChild(btn);
      });
    }

    function resetBoard() {
      board = Array(9).fill("");
      turn = "X";
      roundOver = false;
      render();
    }

    function finishCheck() {
      const res = checkWin(board);
      if (res) {
        roundOver = true;
        render();
        if (!vsAI || res.winner === "X") {
          addPoints(5, false);
          addTimeout(() => endGame(`${res.winner} Wins!`, "Nice strategy on the board!", "🎉", true), 450);
        } else {
          addTimeout(() => endGame("AI Wins!", "Give it another shot!", "🤖", false), 450);
        }
        return true;
      }
      if (board.every(Boolean)) {
        roundOver = true;
        render();
        addPoints(1, false);
        addTimeout(() => endGame("It's a Draw!", "Evenly matched!", "🤝", true), 450);
        return true;
      }
      return false;
    }

    function handlePlay(idx) {
      if (!active || roundOver || board[idx]) return;
      board[idx] = turn;
      sfx.click();
      if (finishCheck()) return;
      turn = turn === "X" ? "O" : "X";
      render();
      if (vsAI && turn === "O") {
        addTimeout(() => {
          const move = aiMove();
          if (move !== undefined) {
            board[move] = "O";
            sfx.click();
            if (!finishCheck()) {
              turn = "X";
              render();
            }
          }
        }, 320);
      }
    }

    render();
  };

  // 9. MEMORY MATCH
  gameRegistry.memory = function () {
    const icons = ["🚀", "🎮", "💎", "🔥", "⚡", "🌟"];
    let deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
    let open = [], matched = new Set(), moves = 0, locked = false, seconds = 0;
    gameHintEl.textContent = "Flip two cards to match all 6 pairs in as few moves as possible!";

    outputEl.innerHTML = `
      <div class="game-subbar">
        <span>Moves: <b id="memMoves">0</b></span>
        <span>Pairs: <b id="memPairs">0/6</b></span>
        <span>Time: <b id="memTime">0s</b></span>
      </div>
      <div class="mem-grid" id="memGrid"></div>
    `;
    const grid = document.getElementById("memGrid");
    const movesEl = document.getElementById("memMoves");
    const pairsEl = document.getElementById("memPairs");
    const timeEl = document.getElementById("memTime");

    addInterval(() => {
      if (!active) return;
      seconds++;
      timeEl.textContent = seconds + "s";
    }, 1000);

    deck.forEach((icon, i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "mem-card";
      card.textContent = "?";
      card.setAttribute("aria-label", `Hidden card ${i + 1}`);
      card.onclick = () => {
        if (!active || locked || matched.has(i) || open.includes(i)) return;
        card.textContent = icon;
        card.classList.add("open");
        open.push(i);
        sfx.click();

        if (open.length === 2) {
          moves++;
          movesEl.textContent = moves;
          const [a, b] = open;
          if (deck[a] === deck[b]) {
            matched.add(a);
            matched.add(b);
            grid.children[a].classList.add("matched");
            grid.children[b].classList.add("matched");
            open = [];
            pairsEl.textContent = `${matched.size / 2}/6`;
            addPoints(3);
            if (matched.size === deck.length) {
              const bonus = Math.max(2, 16 - moves);
              addPoints(bonus, false);
              addTimeout(() => endGame("All Matched!", `Completed in ${moves} moves & ${seconds}s (+${bonus} speed bonus)!`, "🧠", true), 350);
            }
          } else {
            locked = true;
            addTimeout(() => {
              [a, b].forEach(idx => {
                const el = grid.children[idx];
                el.textContent = "?";
                el.classList.remove("open");
              });
              open = [];
              locked = false;
            }, 620);
          }
        }
      };
      grid.appendChild(card);
    });
  };

  // 10. ROCK PAPER SCISSORS (Fixes original innerHTML listener wipe bug!)
  gameRegistry.rps = function () {
    const meta = {
      Rock:     { icon: "✊", beats: "Scissors" },
      Paper:    { icon: "✋", beats: "Rock" },
      Scissors: { icon: "✌️", beats: "Paper" }
    };
    const choices = Object.keys(meta);
    let wins = 0, losses = 0, draws = 0, streak = 0;
    gameHintEl.textContent = "Win a round for +3 points. Streak bonus kicks in at 3 wins!";

    outputEl.innerHTML = `
      <div class="game-subbar">
        <span>Wins: <b id="rpsW">0</b></span>
        <span>Losses: <b id="rpsL">0</b></span>
        <span>Draws: <b id="rpsD">0</b></span>
        <span>Streak: <b id="rpsS">0</b></span>
      </div>
      <div class="rps-arena">
        <div class="rps-fighter"><div class="pick" id="rpsYou">❓</div><span>You</span></div>
        <div class="rps-vs">VS</div>
        <div class="rps-fighter"><div class="pick" id="rpsCpu">❓</div><span>Computer</span></div>
      </div>
      <div class="rps-choices" id="rpsChoices"></div>
      <p class="rps-result" id="rpsResult">Pick your move!</p>
    `;

    const youEl = document.getElementById("rpsYou");
    const cpuEl = document.getElementById("rpsCpu");
    const resEl = document.getElementById("rpsResult");
    const box = document.getElementById("rpsChoices");

    choices.forEach(choice => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rps-btn";
      btn.innerHTML = `<span class="ico">${meta[choice].icon}</span><span>${choice}</span>`;
      btn.addEventListener("click", () => {
        if (!active) return;
        const cpu = choices[Math.floor(Math.random() * 3)];
        youEl.textContent = meta[choice].icon;
        cpuEl.textContent = meta[cpu].icon;
        if (choice === cpu) {
          draws++;
          streak = 0;
          resEl.textContent = "Draw! Try again.";
          resEl.style.color = "#ffd166";
          sfx.click();
        } else if (meta[choice].beats === cpu) {
          wins++;
          streak++;
          const bonus = streak >= 3 ? 2 : 0;
          addPoints(3 + bonus, false);
          if (bonus) sfx.bonus(); else sfx.win();
          resEl.textContent = bonus ? `You Win! 🔥 ${streak} Streak (+${3 + bonus})` : "You Win! (+3 pts)";
          resEl.style.color = "#5cf2a4";
        } else {
          losses++;
          streak = 0;
          resEl.textContent = "Computer Wins!";
          resEl.style.color = "#ff6b81";
          sfx.hit();
        }
        document.getElementById("rpsW").textContent = wins;
        document.getElementById("rpsL").textContent = losses;
        document.getElementById("rpsD").textContent = draws;
        document.getElementById("rpsS").textContent = streak;
      });
      box.appendChild(btn);
    });
  };

  // 11. WHACK A MOLE (3x3 holes + timer bar + golden moles & bombs)
  gameRegistry.mole = function () {
    const TOTAL_MS = 25000;
    let remainingMs = TOTAL_MS;
    let activeIdx = -1;
    let activeType = "mole"; // mole | golden | bomb
    let whacked = 0;
    gameHintEl.textContent = "Tap moles (+1) & golden moles (+3)! Avoid bombs (-2)!";

    outputEl.innerHTML = `
      <div class="game-subbar">
        <span>Hits: <b id="mlHits">0</b></span>
        <span>Time: <b id="mlTime">25s</b></span>
      </div>
      <div class="mole-timer-bar"><div class="mole-timer-fill" id="mlBar"></div></div>
      <div class="mole-grid" id="moleGrid"></div>
    `;
    const grid = document.getElementById("moleGrid");
    const hitsEl = document.getElementById("mlHits");
    const timeEl = document.getElementById("mlTime");
    const barEl = document.getElementById("mlBar");

    const holes = [];
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mole-hole";
      btn.setAttribute("aria-label", `Mole hole ${i + 1}`);
      btn.onclick = () => {
        if (!active || i !== activeIdx) return;
        btn.classList.add("whacked");
        if (activeType === "bomb") {
          sfx.hit();
          btn.textContent = "💥";
          runScore = Math.max(0, runScore - 2);
          runScoreEl.textContent = runScore;
        } else {
          const pts = activeType === "golden" ? 3 : 1;
          whacked++;
          hitsEl.textContent = whacked;
          btn.textContent = "✨";
          if (pts === 3) { addPoints(3, false); sfx.bonus(); }
          else addPoints(1);
        }
        activeIdx = -1;
        btn.classList.remove("active", "golden", "bomb");
        addTimeout(() => { btn.textContent = ""; btn.classList.remove("whacked"); }, 140);
      };
      holes.push(btn);
      grid.appendChild(btn);
    }

    function pop() {
      if (!active) return;
      holes.forEach(h => {
        h.textContent = "";
        h.classList.remove("active", "golden", "bomb");
      });
      activeIdx = Math.floor(Math.random() * 9);
      const r = Math.random();
      activeType = r < 0.16 ? "bomb" : (r < 0.34 ? "golden" : "mole");
      const h = holes[activeIdx];
      h.classList.add("active");
      if (activeType === "golden") { h.textContent = "👑"; h.classList.add("golden"); }
      else if (activeType === "bomb") { h.textContent = "💣"; h.classList.add("bomb"); }
      else h.textContent = "🐹";
    }

    pop();
    addInterval(pop, 720);
    addInterval(() => {
      if (!active) return;
      remainingMs -= 100;
      timeEl.textContent = Math.max(0, Math.ceil(remainingMs / 1000)) + "s";
      barEl.style.width = Math.max(0, (remainingMs / TOTAL_MS) * 100) + "%";
      if (remainingMs <= 0) {
        endGame("Time Up!", `You whacked ${whacked} moles!`, "🔨", true);
      }
    }, 100);
  };

  // 12. PONG (Moving AI paddle + rally speed-up!)
  gameRegistry.pong = function () {
    const W = 520, H = 320, PAD_H = 74, PAD_W = 12;
    const [c, ctx] = createCanvas(W, H, `<span>You: <b id="pgYou">0</b></span><span>AI: <b id="pgAi">0</b></span><span>First to 5</span>`);
    const youEl = document.getElementById("pgYou");
    const aiEl = document.getElementById("pgAi");
    gameHintEl.textContent = "Move paddle: ↑ / ↓ or W / S • Or drag mouse/finger on canvas!";

    let py = H / 2 - PAD_H / 2, ay = H / 2 - PAD_H / 2;
    let pScore = 0, aScore = 0;
    let bx = W / 2, by = H / 2, dx = 3.8, dy = 2.6;

    function serve(dir) {
      bx = W / 2;
      by = H / 2;
      dx = dir * 3.8;
      dy = (Math.random() * 2 - 1) * 3.2;
    }

    bindKeys();
    bindPointerY(c, y => { py = clamp(y - PAD_H / 2, 0, H - PAD_H); });
    setTouchControls([
      { label: "▲ UP", holdKey: "ArrowUp", wide: true, aria: "Move paddle up" },
      { label: "▼ DOWN", holdKey: "ArrowDown", wide: true, aria: "Move paddle down" }
    ]);

    function draw() {
      if (!active) return;
      if (heldKeys.has("ArrowUp") || heldKeys.has("KeyW")) py -= 5.8;
      if (heldKeys.has("ArrowDown") || heldKeys.has("KeyS")) py += 5.8;
      py = clamp(py, 0, H - PAD_H);

      // AI tracking (beatable speed)
      const aiCenter = ay + PAD_H / 2;
      const aiSpeed = 3.15;
      if (by < aiCenter - 10) ay -= aiSpeed;
      else if (by > aiCenter + 10) ay += aiSpeed;
      ay = clamp(ay, 0, H - PAD_H);

      bx += dx; by += dy;
      if (by < 8 || by > H - 8) { dy *= -1; by = clamp(by, 8, H - 8); sfx.click(); }

      // Player paddle hit
      if (dx < 0 && bx - 8 <= 24 && bx + 8 >= 12 && by >= py - 4 && by <= py + PAD_H + 4) {
        const hit = (by - (py + PAD_H / 2)) / (PAD_H / 2);
        dx = Math.min(7.5, Math.abs(dx) * 1.07);
        dy = hit * 4.8;
        bx = 26;
        addPoints(1);
      }

      // AI paddle hit
      if (dx > 0 && bx + 8 >= W - 24 && bx - 8 <= W - 12 && by >= ay - 4 && by <= ay + PAD_H + 4) {
        const hit = (by - (ay + PAD_H / 2)) / (PAD_H / 2);
        dx = -Math.min(7.5, Math.abs(dx) * 1.05);
        dy = hit * 4.5;
        bx = W - 26;
        sfx.click();
      }

      // Scoring
      if (bx < 0) {
        aScore++;
        aiEl.textContent = aScore;
        sfx.hit();
        if (aScore >= 5) { endGame("AI Wins!", `Final score: ${pScore} - ${aScore}`, "🏓"); return; }
        serve(1);
      } else if (bx > W) {
        pScore++;
        youEl.textContent = pScore;
        addPoints(4, false);
        sfx.bonus();
        if (pScore >= 5) { endGame("You Won!", `Final score: ${pScore} - ${aScore}`, "🏆", true); return; }
        serve(-1);
      }

      ctx.fillStyle = "#080d20";
      ctx.fillRect(0, 0, W, H);
      // Center dashed net
      ctx.strokeStyle = "rgba(140,131,255,0.35)";
      ctx.setLineDash([10, 10]);
      ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
      ctx.setLineDash([]);
      // Paddles & ball
      ctx.fillStyle = "#5ee7ff";
      ctx.fillRect(12, py, PAD_W, PAD_H);
      ctx.fillStyle = "#ff6b81";
      ctx.fillRect(W - 24, ay, PAD_W, PAD_H);
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill();

      setRaf(draw);
    }
    draw();
  };

  // 13. MAZE RUNNER (3 Hand-crafted solvable levels + collectible gems!)
  gameRegistry.maze = function () {
    const LEVELS = [
      {
        size: 8,
        walls: [[2,0],[2,1],[2,2],[2,3],[4,1],[4,2],[4,3],[4,4],[1,5],[2,5],[6,2],[6,3],[6,4],[6,5],[3,6],[4,6]],
        gems: [[1,3],[3,0],[5,3],[1,6],[7,2]]
      },
      {
        size: 8,
        walls: [[1,1],[1,2],[1,3],[3,0],[3,1],[3,3],[3,4],[3,5],[5,1],[5,2],[5,4],[5,5],[5,6],[1,5],[1,6],[6,2]],
        gems: [[0,4],[2,6],[4,2],[6,0],[6,5]]
      },
      {
        size: 8,
        walls: [[1,0],[1,1],[1,3],[1,4],[2,4],[2,6],[3,1],[3,2],[3,6],[4,4],[5,0],[5,1],[5,2],[5,4],[5,5],[6,6]],
        gems: [[0,6],[2,2],[4,0],[6,3],[4,6]]
      }
    ];
    const CELL = 50, SIZE = 400;
    const [c, ctx] = createCanvas(SIZE, SIZE, `<span>Level: <b id="mzLvl">1/${LEVELS.length}</b></span><span>Gems: <b id="mzGem">0</b></span>`);
    const lvlEl = document.getElementById("mzLvl");
    const gemEl = document.getElementById("mzGem");
    gameHintEl.textContent = "Navigate: Arrow Keys / WASD / Buttons • Collect gems & reach the gold exit!";

    let lvlIdx = 0, p = [0, 0], gems = [], walls = [], collected = 0;

    function loadLevel() {
      const lv = LEVELS[lvlIdx];
      p = [0, 0];
      walls = lv.walls;
      gems = lv.gems.map(g => [g[0], g[1]]);
      lvlEl.textContent = `${lvlIdx + 1}/${LEVELS.length}`;
      render();
    }

    function move(dx, dy) {
      if (!active) return;
      const nx = p[0] + dx, ny = p[1] + dy;
      if (nx < 0 || nx >= 8 || ny < 0 || ny >= 8) return;
      if (walls.some(w => w[0] === nx && w[1] === ny)) return;
      p = [nx, ny];
      sfx.click();

      const gIdx = gems.findIndex(g => g[0] === nx && g[1] === ny);
      if (gIdx !== -1) {
        gems.splice(gIdx, 1);
        collected++;
        gemEl.textContent = collected;
        addPoints(3);
      }

      if (nx === 7 && ny === 7) {
        addPoints(10, false);
        sfx.bonus();
        if (lvlIdx < LEVELS.length - 1) {
          lvlIdx++;
          loadLevel();
          return;
        } else {
          endGame("All Mazes Cleared!", `You collected ${collected} gems and escaped all ${LEVELS.length} mazes!`, "🌀", true);
          return;
        }
      }
      render();
    }

    function render() {
      ctx.fillStyle = "#0b1126";
      ctx.fillRect(0, 0, SIZE, SIZE);
      // Grid lines
      ctx.strokeStyle = "rgba(140,131,255,0.09)";
      for (let i = 1; i < 8; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(SIZE, i * CELL); ctx.stroke();
      }
      // Walls
      walls.forEach(w => {
        ctx.fillStyle = "#e04f6b";
        ctx.fillRect(w[0] * CELL + 2, w[1] * CELL + 2, CELL - 4, CELL - 4);
        ctx.fillStyle = "#ff7c95";
        ctx.fillRect(w[0] * CELL + 6, w[1] * CELL + 6, CELL - 12, 6);
      });
      // Gems
      gems.forEach(g => {
        ctx.fillStyle = "#5ee7ff";
        ctx.beginPath();
        ctx.moveTo(g[0] * CELL + 25, g[1] * CELL + 11);
        ctx.lineTo(g[0] * CELL + 39, g[1] * CELL + 25);
        ctx.lineTo(g[0] * CELL + 25, g[1] * CELL + 39);
        ctx.lineTo(g[0] * CELL + 11, g[1] * CELL + 25);
        ctx.closePath();
        ctx.fill();
      });
      // Exit portal
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(7 * CELL + 5, 7 * CELL + 5, CELL - 10, CELL - 10);
      ctx.fillStyle = "#171e35";
      ctx.font = "bold 11px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", 7 * CELL + 25, 7 * CELL + 29);
      // Player
      ctx.fillStyle = "#5cf2a4";
      ctx.beginPath();
      ctx.arc(p[0] * CELL + 25, p[1] * CELL + 25, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    bindKeys(e => {
      if (e.key === "ArrowRight" || e.code === "KeyD") move(1, 0);
      if (e.key === "ArrowLeft" || e.code === "KeyA") move(-1, 0);
      if (e.key === "ArrowDown" || e.code === "KeyS") move(0, 1);
      if (e.key === "ArrowUp" || e.code === "KeyW") move(0, -1);
    });
    setTouchControls([
      { label: "◀", onClick: () => move(-1, 0), aria: "Left" },
      { label: "▲", onClick: () => move(0, -1), aria: "Up" },
      { label: "▼", onClick: () => move(0, 1), aria: "Down" },
      { label: "▶", onClick: () => move(1, 0), aria: "Right" }
    ]);

    loadLevel();
  };

  // 14. CATCH COINS
  gameRegistry.coins = function () {
    const W = 500, H = 330;
    const [c, ctx] = createCanvas(W, H, `<span>Lives: <b id="cnLives">❤️❤️❤️</b></span><span>Caught: <b id="cnCount">0</b></span>`);
    const livesEl = document.getElementById("cnLives");
    const countEl = document.getElementById("cnCount");
    gameHintEl.textContent = "Move basket: ← / → or Mouse / Touch drag • Gold +2, Gem +5, Dodge Bombs!";

    let px = W / 2, lives = 3, caught = 0, spawnTick = 0, items = [];
    bindKeys();
    bindPointerX(c, x => { px = clamp(x, 30, W - 30); });
    setTouchControls([
      { label: "◀ LEFT", holdKey: "ArrowLeft", wide: true, aria: "Move left" },
      { label: "RIGHT ▶", holdKey: "ArrowRight", wide: true, aria: "Move right" }
    ]);

    function draw() {
      if (!active) return;
      if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA")) px -= 6.5;
      if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD")) px += 6.5;
      px = clamp(px, 30, W - 30);

      spawnTick++;
      const rate = Math.max(20, 36 - Math.floor(caught / 10));
      if (spawnTick >= rate) {
        spawnTick = 0;
        const r = Math.random();
        const type = r < 0.22 ? "bomb" : (r < 0.36 ? "gem" : "coin");
        items.push({ x: 20 + Math.random() * (W - 40), y: -16, vy: 2.8 + Math.random() * 2.2 + caught * 0.03, type });
      }

      ctx.fillStyle = "#080d20";
      ctx.fillRect(0, 0, W, H);

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.vy;

        if (it.type === "coin") {
          ctx.fillStyle = "#ffd166";
          ctx.beginPath(); ctx.arc(it.x, it.y, 10, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ff9f43"; ctx.lineWidth = 2; ctx.stroke();
        } else if (it.type === "gem") {
          ctx.fillStyle = "#c084fc";
          ctx.beginPath();
          ctx.moveTo(it.x, it.y - 12); ctx.lineTo(it.x + 11, it.y);
          ctx.lineTo(it.x, it.y + 12); ctx.lineTo(it.x - 11, it.y);
          ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = "#ff4d6d";
          ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.font = "bold 11px Arial"; ctx.textAlign = "center";
          ctx.fillText("×", it.x, it.y + 4);
        }

        if (it.y > H - 48 && it.y < H - 14 && Math.abs(it.x - px) < 34) {
          items.splice(i, 1);
          if (it.type === "bomb") {
            lives--;
            sfx.hit();
            livesEl.textContent = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
            if (lives <= 0) {
              endGame("Boom!", `You caught ${caught} treasures!`, "💣");
              return;
            }
          } else {
            caught++;
            countEl.textContent = caught;
            if (it.type === "gem") { addPoints(5, false); sfx.bonus(); }
            else addPoints(2);
          }
        } else if (it.y > H + 15) {
          items.splice(i, 1);
        }
      }

      // Basket
      ctx.fillStyle = "#5ee7ff";
      ctx.fillRect(px - 28, H - 36, 56, 20);
      ctx.fillStyle = "#8c83ff";
      ctx.fillRect(px - 32, H - 40, 64, 6);

      setRaf(draw);
    }
    draw();
  };

  // 15. NUMBER PUZZLE (Guaranteed solvable shuffle + fixed row-wrap bug!)
  gameRegistry.puzzle = function () {
    let nums = [1,2,3,4,5,6,7,8,0];
    let moves = 0;
    gameHintEl.textContent = "Slide tiles using clicks or Arrow Keys to arrange 1–8 in order!";

    function validNeighbors(blankIdx) {
      const r = Math.floor(blankIdx / 3), col = blankIdx % 3;
      const list = [];
      if (r > 0) list.push(blankIdx - 3);
      if (r < 2) list.push(blankIdx + 3);
      if (col > 0) list.push(blankIdx - 1);
      if (col < 2) list.push(blankIdx + 1);
      return list;
    }

    // Shuffle by performing legal random slides from solved state (always solvable!)
    function shuffle() {
      nums = [1,2,3,4,5,6,7,8,0];
      let prev = -1;
      for (let i = 0; i < 65; i++) {
        const blank = nums.indexOf(0);
        const options = validNeighbors(blank).filter(x => x !== prev);
        const pick = options[Math.floor(Math.random() * options.length)];
        [nums[blank], nums[pick]] = [nums[pick], nums[blank]];
        prev = blank;
      }
      if (nums.every((n, i) => n === (i + 1) % 9)) shuffle();
      moves = 0;
    }

    function trySlide(idx) {
      if (!active) return;
      const blank = nums.indexOf(0);
      if (!validNeighbors(blank).includes(idx)) return;
      [nums[idx], nums[blank]] = [nums[blank], nums[idx]];
      moves++;
      sfx.click();
      render();
      if (nums.every((n, i) => n === (i + 1) % 9)) {
        const bonus = Math.max(5, 30 - Math.floor(moves / 2));
        addPoints(10 + bonus, false);
        endGame("Puzzle Solved!", `Solved in ${moves} moves (+${bonus} efficiency bonus)!`, "🔢", true);
      }
    }

    function render() {
      outputEl.innerHTML = `
        <div class="game-subbar">
          <span>Moves: <b>${moves}</b></span>
          <button type="button" class="pill" id="puzShuffle">🔀 Shuffle</button>
        </div>
        <div class="puzzle-grid" id="puzGrid"></div>
      `;
      document.getElementById("puzShuffle").onclick = () => { shuffle(); render(); sfx.click(); };
      const grid = document.getElementById("puzGrid");
      nums.forEach((v, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        const isCorrect = v !== 0 && v === i + 1;
        btn.className = "puzzle-tile" + (v === 0 ? " empty" : "") + (isCorrect ? " correct" : "");
        btn.textContent = v || "";
        btn.disabled = v === 0;
        btn.onclick = () => trySlide(i);
        grid.appendChild(btn);
      });
    }

    bindKeys(e => {
      const blank = nums.indexOf(0);
      const r = Math.floor(blank / 3), col = blank % 3;
      if (e.key === "ArrowUp" && r < 2) trySlide(blank + 3);
      if (e.key === "ArrowDown" && r > 0) trySlide(blank - 3);
      if (e.key === "ArrowLeft" && col < 2) trySlide(blank + 1);
      if (e.key === "ArrowRight" && col > 0) trySlide(blank - 1);
    });

    shuffle();
    render();
  };

  // =========================================================================
  // Global UI events
  // =========================================================================
  document.querySelectorAll(".filter-pills .pill").forEach(btn => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      document.querySelectorAll(".filter-pills .pill").forEach(p => {
        p.classList.toggle("active", p === btn);
        p.setAttribute("aria-selected", String(p === btn));
      });
      renderGrid();
      sfx.click();
    });
  });

  soundToggleBtn.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    saveState();
    updateStatsUI();
    if (state.soundOn) sfx.click();
  });

  resetScoresBtn.addEventListener("click", () => {
    if (confirm("Reset all saved arcade scores and game statistics?")) {
      state = { totalScore: 0, gamesPlayed: 0, bestScores: {}, soundOn: state.soundOn };
      saveState();
      updateStatsUI();
      if (currentGame) {
        bestScoreEl.textContent = "0";
      } else {
        renderGrid();
      }
    }
  });

  backBtn.addEventListener("click", () => { sfx.click(); backToArcade(); });
  overlayBackBtn.addEventListener("click", () => { sfx.click(); backToArcade(); });
  playAgainBtn.addEventListener("click", () => {
    sfx.click();
    if (currentGame) startGame(currentGame.id);
  });

  // Initialize
  updateStatsUI();
  renderGrid();
})();
