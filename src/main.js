// Main Application Controller & UI Event Listeners

import { inject } from '@vercel/analytics';
import { soundManager } from './audio.js';
import { SnakeEngine, SKINS, POWERUP_TYPES } from './snakeEngine.js';

// Initialize Vercel Web Analytics
inject();

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide icons
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Canvas Setup
  const canvas = document.getElementById('game-canvas');
  const engine = new SnakeEngine(canvas, {
    gridSize: 20,
    mode: 'classic',
    difficulty: 'normal',
    skin: 'neon',
    wrapAround: false
  });

  // UI DOM Elements
  const scoreVal = document.getElementById('score-val');
  const highScoreVal = document.getElementById('high-score-val');
  const comboBadge = document.getElementById('combo-badge');
  const comboVal = document.getElementById('combo-val');
  const powerupBar = document.getElementById('powerup-bar');
  const timetrialBox = document.getElementById('timetrial-box');
  const timeVal = document.getElementById('time-val');

  // Overlays
  const startOverlay = document.getElementById('start-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');
  const gameoverReason = document.getElementById('gameover-reason');
  const finalScoreEl = document.getElementById('final-score');
  const finalApplesEl = document.getElementById('final-apples');
  const playerInitialsInput = document.getElementById('player-initials');

  // Modals
  const leaderboardModal = document.getElementById('leaderboard-modal');
  const settingsModal = document.getElementById('settings-modal');
  const leaderboardList = document.getElementById('leaderboard-list');

  // Config Controls
  const modeButtons = document.querySelectorAll('#mode-selector .btn-toggle');
  const diffButtons = document.querySelectorAll('#diff-selector .btn-toggle');
  const skinCards = document.querySelectorAll('.skin-card');
  const wrapWallsToggle = document.getElementById('wrap-walls-toggle');

  // State Variables
  let highScore = parseInt(localStorage.getItem('cybersnake_highscore') || '0', 10);
  let leaderboard = JSON.parse(localStorage.getItem('cybersnake_leaderboard') || '[]');
  let animFrameId = null;

  highScoreVal.textContent = highScore;

  // Set Game Over Callback
  engine.onGameOverCallback = (score, apples, reason) => {
    gameoverReason.textContent = reason;
    finalScoreEl.textContent = score;
    finalApplesEl.textContent = apples;

    if (score > highScore) {
      highScore = score;
      localStorage.setItem('cybersnake_highscore', highScore);
      highScoreVal.textContent = highScore;
    }

    gameoverOverlay.classList.remove('hidden');
  };

  // Main Render Animation Loop
  function gameLoop(time) {
    engine.update(time);
    engine.draw();
    updateHUD();
    animFrameId = requestAnimationFrame(gameLoop);
  }

  function updateHUD() {
    scoreVal.textContent = engine.score;

    // Combo Badge
    if (engine.combo > 1) {
      comboBadge.classList.remove('hidden');
      comboVal.textContent = `x${engine.combo}`;
    } else {
      comboBadge.classList.add('hidden');
    }

    // Time Trial HUD
    if (engine.mode === 'timetrial') {
      timetrialBox.classList.remove('hidden');
      timeVal.textContent = `${engine.timeLeft}s`;
    } else {
      timetrialBox.classList.add('hidden');
    }

    // Active Power-ups Bar
    powerupBar.innerHTML = '';
    const now = performance.now();
    for (const key in engine.activePowerups) {
      const remaining = Math.max(0, Math.ceil((engine.activePowerups[key] - now) / 1000));
      if (remaining > 0) {
        const pDef = POWERUP_TYPES[key];
        const pill = document.createElement('div');
        pill.className = 'powerup-pill';
        pill.style.borderColor = pDef.color;
        pill.innerHTML = `<span>${pDef.icon}</span> <span>${pDef.name} (${remaining}s)</span>`;
        powerupBar.appendChild(pill);
      }
    }
  }

  // Start Game Button
  document.getElementById('btn-start-game').addEventListener('click', () => {
    soundManager.playClickSound();
    startOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');

    engine.reset();
    if (!animFrameId) {
      animFrameId = requestAnimationFrame(gameLoop);
    }
  });

  // Replay Buttons
  document.getElementById('btn-play-again').addEventListener('click', () => {
    soundManager.playClickSound();
    gameoverOverlay.classList.add('hidden');
    engine.reset();
  });

  document.getElementById('btn-save-score').addEventListener('click', () => {
    soundManager.playClickSound();
    const initials = (playerInitialsInput.value || 'CYB').toUpperCase().slice(0, 3);
    leaderboard.push({
      initials,
      score: engine.score,
      mode: engine.mode,
      date: new Date().toLocaleDateString()
    });
    leaderboard.sort((a, b) => b.score - a.score);
    leaderboard = leaderboard.slice(0, 10);
    localStorage.setItem('cybersnake_leaderboard', JSON.stringify(leaderboard));

    gameoverOverlay.classList.add('hidden');
    engine.reset();
  });

  // Pause & Resume Logic
  function togglePause() {
    if (engine.gameOver || !engine.gameStarted) return;
    engine.isPaused = !engine.isPaused;
    if (engine.isPaused) {
      pauseOverlay.classList.remove('hidden');
    } else {
      pauseOverlay.classList.add('hidden');
    }
  }

  document.getElementById('btn-resume').addEventListener('click', () => {
    soundManager.playClickSound();
    togglePause();
  });

  document.getElementById('btn-restart-paused').addEventListener('click', () => {
    soundManager.playClickSound();
    pauseOverlay.classList.add('hidden');
    engine.reset();
  });

  document.getElementById('btn-quit').addEventListener('click', () => {
    soundManager.playClickSound();
    pauseOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
    engine.reset();
  });

  // Mode Selection
  modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      soundManager.playClickSound();
      modeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      engine.setMode(btn.dataset.value);
    });
  });

  // Difficulty Selection
  diffButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      soundManager.playClickSound();
      diffButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      engine.setDifficulty(btn.dataset.value);
    });
  });

  // Skin Picker
  skinCards.forEach(card => {
    card.addEventListener('click', () => {
      soundManager.playClickSound();
      skinCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      engine.setSkin(card.dataset.skin);
    });
  });

  // Wrap Walls Toggle
  wrapWallsToggle.addEventListener('change', (e) => {
    soundManager.playClickSound();
    engine.setWrapAround(e.target.checked);
  });

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        engine.changeDirection(0, -1);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        engine.changeDirection(0, 1);
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        engine.changeDirection(-1, 0);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        engine.changeDirection(1, 0);
        break;
      case 'p':
      case 'P':
      case ' ':
        togglePause();
        break;
    }
  });

  // Virtual D-Pad Touch Controls
  document.getElementById('dpad-up').addEventListener('touchstart', (e) => { e.preventDefault(); engine.changeDirection(0, -1); });
  document.getElementById('dpad-down').addEventListener('touchstart', (e) => { e.preventDefault(); engine.changeDirection(0, 1); });
  document.getElementById('dpad-left').addEventListener('touchstart', (e) => { e.preventDefault(); engine.changeDirection(-1, 0); });
  document.getElementById('dpad-right').addEventListener('touchstart', (e) => { e.preventDefault(); engine.changeDirection(1, 0); });

  document.getElementById('dpad-up').addEventListener('click', () => engine.changeDirection(0, -1));
  document.getElementById('dpad-down').addEventListener('click', () => engine.changeDirection(0, 1));
  document.getElementById('dpad-left').addEventListener('click', () => engine.changeDirection(-1, 0));
  document.getElementById('dpad-right').addEventListener('click', () => engine.changeDirection(1, 0));

  // Touch Swipe Gesture Listener on Canvas
  let touchStartX = 0;
  let touchStartY = 0;

  canvas.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    if (!touchStartX || !touchStartY) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 30) engine.changeDirection(1, 0);
      else if (dx < -30) engine.changeDirection(-1, 0);
    } else {
      if (dy > 30) engine.changeDirection(0, 1);
      else if (dy < -30) engine.changeDirection(0, -1);
    }

    touchStartX = 0;
    touchStartY = 0;
  }, { passive: true });

  // Sound Button & Mute Toggle
  const btnSound = document.getElementById('btn-sound');
  btnSound.addEventListener('click', () => {
    const isMuted = !soundManager.muted;
    soundManager.setMuted(isMuted);
    btnSound.innerHTML = isMuted ? `<i data-lucide="volume-x"></i>` : `<i data-lucide="volume-2"></i>`;
    if (window.lucide) window.lucide.createIcons();
  });

  // Leaderboard Modal
  const btnLeaderboard = document.getElementById('btn-leaderboard');
  btnLeaderboard.addEventListener('click', () => {
    soundManager.playClickSound();
    renderLeaderboard();
    leaderboardModal.classList.remove('hidden');
  });

  document.getElementById('close-leaderboard').addEventListener('click', () => {
    leaderboardModal.classList.add('hidden');
  });

  function renderLeaderboard() {
    leaderboardList.innerHTML = '';
    if (leaderboard.length === 0) {
      leaderboardList.innerHTML = `<li class="leader-item"><span>No High Scores Yet!</span></li>`;
      return;
    }

    leaderboard.forEach((entry, idx) => {
      const li = document.createElement('li');
      li.className = 'leader-item';
      li.innerHTML = `
        <span class="leader-rank">#${idx + 1}</span>
        <span style="flex:1;"><strong>${entry.initials}</strong> (${entry.mode})</span>
        <span class="text-cyan">${entry.score} pts</span>
      `;
      leaderboardList.appendChild(li);
    });
  }

  // Settings Modal
  const btnSettings = document.getElementById('btn-settings');
  btnSettings.addEventListener('click', () => {
    soundManager.playClickSound();
    settingsModal.classList.remove('hidden');
  });

  document.getElementById('close-settings').addEventListener('click', () => {
    settingsModal.classList.add('hidden');
  });

  document.getElementById('volume-slider').addEventListener('input', (e) => {
    soundManager.setVolume(parseFloat(e.target.value));
  });

  document.getElementById('grid-size-select').addEventListener('change', (e) => {
    engine.gridSize = parseInt(e.target.value, 10);
    engine.reset();
  });

  // Start Animation Loop initial frame
  requestAnimationFrame(gameLoop);
});
