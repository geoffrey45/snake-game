// Core Snake Game Engine and Canvas Renderer

import { soundManager } from './audio.js';
import { ParticleSystem } from './particles.js';

export const SKINS = {
  neon: { name: 'Cyber Neon', head: '#00f3ff', body: '#0066ff', glow: '#00f3ff' },
  rainbow: { name: 'Rainbow Pulse', head: '#ff00ff', body: 'dynamic', glow: '#ff00ff' },
  matrix: { name: 'Matrix Hacker', head: '#00ff66', body: '#004411', glow: '#00ff66' },
  gold: { name: 'Royal Gold', head: '#ffe600', body: '#b8860b', glow: '#ffe600' },
  lava: { name: 'Lava Inferno', head: '#ff3300', body: '#880000', glow: '#ff5500' }
};

export const POWERUP_TYPES = {
  apple: { name: 'Apple', color: '#ff2a5f', icon: '🍎', duration: 0, score: 100 },
  golden: { name: 'Golden Apple', color: '#ffd700', icon: '🌟', duration: 0, score: 300 },
  speed: { name: 'Speed Rush', color: '#00f3ff', icon: '⚡', duration: 5000, score: 150 },
  slow: { name: 'Slow Motion', color: '#a855f7', icon: '⏳', duration: 5000, score: 150 },
  ghost: { name: 'Ghost Mode', color: '#38bdf8', icon: '👻', duration: 6000, score: 200 },
  magnet: { name: 'Magnet', color: '#f59e0b', icon: '🧲', duration: 7000, score: 150 },
  bomb: { name: 'Bomb Hazard', color: '#ef4444', icon: '💣', duration: 0, penalty: true }
};

export class SnakeEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    
    this.gridSize = options.gridSize || 20;
    this.tileSize = canvas.width / this.gridSize;
    
    this.mode = options.mode || 'classic'; // 'classic', 'arcade', 'timetrial'
    this.difficulty = options.difficulty || 'normal'; // 'easy', 'normal', 'hard', 'insane'
    this.skinKey = options.skin || 'neon';
    this.wrapAround = options.wrapAround || false;

    this.particles = new ParticleSystem();

    // Base speed delay (ms)
    this.speedMap = {
      easy: 140,
      normal: 100,
      hard: 70,
      insane: 45
    };

    this.reset();
  }

  reset() {
    this.gridSize = this.gridSize || 20;
    this.tileSize = this.canvas.width / this.gridSize;

    // Start in middle
    const startX = Math.floor(this.gridSize / 2);
    const startY = Math.floor(this.gridSize / 2);

    this.snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ];

    this.dir = { x: 1, y: 0 };
    this.nextDir = { x: 1, y: 0 };

    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.applesEaten = 0;
    this.timeLeft = 60; // For time trial mode
    this.gameOver = false;
    this.isPaused = false;
    this.gameStarted = false;

    this.foods = [];
    this.activePowerups = {}; // e.g. { speed: expiryTimestamp }
    this.screenShake = 0;

    this.lastTickTime = performance.now();
    this.timeTrialTimer = null;

    this.spawnFood('apple');
    if (this.mode === 'arcade') {
      this.spawnFood('apple');
    }
  }

  setSkin(skinKey) {
    if (SKINS[skinKey]) {
      this.skinKey = skinKey;
    }
  }

  setDifficulty(diff) {
    if (this.speedMap[diff]) {
      this.difficulty = diff;
    }
  }

  setWrapAround(enabled) {
    this.wrapAround = enabled;
  }

  setMode(mode) {
    this.mode = mode;
    this.reset();
  }

  changeDirection(dirX, dirY) {
    if (this.gameOver || this.isPaused) return;

    // Prevent reversing directly into self
    if (dirX !== 0 && this.dir.x === -dirX) return;
    if (dirY !== 0 && this.dir.y === -dirY) return;

    this.nextDir = { x: dirX, y: dirY };

    if (!this.gameStarted) {
      this.gameStarted = true;
      if (this.mode === 'timetrial') {
        this.startTimeTrial();
      }
    }
  }

  startTimeTrial() {
    if (this.timeTrialTimer) clearInterval(this.timeTrialTimer);
    this.timeTrialTimer = setInterval(() => {
      if (!this.isPaused && !this.gameOver && this.gameStarted) {
        this.timeLeft--;
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          this.triggerGameOver('Time Expired!');
        }
      }
    }, 1000);
  }

  stopTimeTrial() {
    if (this.timeTrialTimer) {
      clearInterval(this.timeTrialTimer);
      this.timeTrialTimer = null;
    }
  }

  spawnFood(forcedType = null) {
    let type = forcedType;
    if (!type) {
      const rand = Math.random();
      if (this.mode === 'arcade') {
        if (rand < 0.50) type = 'apple';
        else if (rand < 0.65) type = 'golden';
        else if (rand < 0.75) type = 'speed';
        else if (rand < 0.85) type = 'slow';
        else if (rand < 0.92) type = 'ghost';
        else if (rand < 0.97) type = 'magnet';
        else type = 'bomb';
      } else {
        type = rand < 0.85 ? 'apple' : 'golden';
      }
    }

    let positionValid = false;
    let newX, newY;
    let attempts = 0;

    while (!positionValid && attempts < 200) {
      attempts++;
      newX = Math.floor(Math.random() * this.gridSize);
      newY = Math.floor(Math.random() * this.gridSize);

      const onSnake = this.snake.some(seg => seg.x === newX && seg.y === newY);
      const onFood = this.foods.some(f => f.x === newX && f.y === newY);

      if (!onSnake && !onFood) {
        positionValid = true;
      }
    }

    if (positionValid) {
      this.foods.push({
        x: newX,
        y: newY,
        type: type,
        spawnTime: performance.now(),
        pulseOffset: Math.random() * Math.PI * 2
      });
    }
  }

  update(currentTime) {
    if (!this.gameStarted || this.isPaused || this.gameOver) {
      this.particles.update();
      return;
    }

    // Determine move speed based on difficulty and speed/slow powerups
    let baseDelay = this.speedMap[this.difficulty] || 100;
    if (this.isPowerupActive('speed')) baseDelay *= 0.6;
    if (this.isPowerupActive('slow')) baseDelay *= 1.5;

    if (currentTime - this.lastTickTime >= baseDelay) {
      this.lastTickTime = currentTime;
      this.step();
    }

    // Handle Combo Timer
    if (this.comboTimer > 0) {
      this.comboTimer -= 16;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // Magnet Effect: pull closest food towards snake head if active
    if (this.isPowerupActive('magnet')) {
      this.applyMagnetEffect();
    }

    // Clean expired active powerups
    const now = performance.now();
    for (const key in this.activePowerups) {
      if (this.activePowerups[key] < now) {
        delete this.activePowerups[key];
      }
    }

    this.particles.update();
  }

  applyMagnetEffect() {
    const head = this.snake[0];
    for (const food of this.foods) {
      if (food.type === 'bomb') continue;
      const dx = head.x - food.x;
      const dy = head.y - food.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 5) {
        if (Math.random() < 0.25) {
          food.x += Math.sign(dx);
          food.y += Math.sign(dy);
        }
      }
    }
  }

  isPowerupActive(key) {
    return this.activePowerups[key] && this.activePowerups[key] > performance.now();
  }

  step() {
    this.dir = this.nextDir;
    const head = this.snake[0];
    let newHead = { x: head.x + this.dir.x, y: head.y + this.dir.y };

    // Wall collision / Wrap around logic
    if (this.wrapAround) {
      if (newHead.x < 0) newHead.x = this.gridSize - 1;
      if (newHead.x >= this.gridSize) newHead.x = 0;
      if (newHead.y < 0) newHead.y = this.gridSize - 1;
      if (newHead.y >= this.gridSize) newHead.y = 0;
    } else {
      if (
        newHead.x < 0 ||
        newHead.x >= this.gridSize ||
        newHead.y < 0 ||
        newHead.y >= this.gridSize
      ) {
        if (!this.isPowerupActive('ghost')) {
          this.triggerGameOver('Hit Wall!');
          return;
        } else {
          // Ghost mode wraps walls safely
          if (newHead.x < 0) newHead.x = this.gridSize - 1;
          if (newHead.x >= this.gridSize) newHead.x = 0;
          if (newHead.y < 0) newHead.y = this.gridSize - 1;
          if (newHead.y >= this.gridSize) newHead.y = 0;
        }
      }
    }

    // Self Collision check
    const isSelfCollision = this.snake.some(
      (seg, idx) => idx !== this.snake.length - 1 && seg.x === newHead.x && seg.y === newHead.y
    );

    if (isSelfCollision && !this.isPowerupActive('ghost')) {
      this.triggerGameOver('Ran into self!');
      return;
    }

    // Move snake
    this.snake.unshift(newHead);

    // Spawn subtle movement trail particles
    const skin = SKINS[this.skinKey] || SKINS.neon;
    const px = (newHead.x + 0.5) * this.tileSize;
    const py = (newHead.y + 0.5) * this.tileSize;
    this.particles.spawnTrail(px, py, skin.glow);

    // Food Collision Check
    let ateFood = false;
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const food = this.foods[i];
      if (food.x === newHead.x && food.y === newHead.y) {
        ateFood = true;
        this.consumeFood(food, i);
        break;
      }
    }

    if (!ateFood) {
      this.snake.pop(); // Remove tail segment if food not eaten
    }
  }

  consumeFood(food, index) {
    this.foods.splice(index, 1);
    const fx = (food.x + 0.5) * this.tileSize;
    const fy = (food.y + 0.5) * this.tileSize;
    const powerDef = POWERUP_TYPES[food.type] || POWERUP_TYPES.apple;

    if (food.type === 'bomb') {
      soundManager.playBombSound();
      this.particles.spawnExplosion(fx, fy, '#ff0055');
      this.screenShake = 15;
      this.score = Math.max(0, this.score - 50);
      // Remove segment if snake longer than 3
      if (this.snake.length > 3) {
        this.snake.pop();
      }
      this.spawnFood();
      return;
    }

    // Increment combo
    this.combo++;
    this.comboTimer = 3000; // 3 seconds to chain next food
    this.applesEaten++;

    let bonus = Math.floor(powerDef.score * (1 + (this.combo - 1) * 0.2));
    this.score += bonus;

    if (this.mode === 'timetrial') {
      this.timeLeft += 3; // +3s bonus time
    }

    // Audio & Particle Effects
    if (food.type === 'golden') {
      soundManager.playGoldenSound();
      this.particles.spawnGoldenBurst(fx, fy);
    } else if (food.type === 'apple') {
      if (this.combo > 1) {
        soundManager.playComboSound(this.combo);
      } else {
        soundManager.playEatSound();
      }
      this.particles.spawnBurst(fx, fy, powerDef.color, 16);
    } else {
      soundManager.playPowerupSound();
      this.particles.spawnBurst(fx, fy, powerDef.color, 24, 1.4);
      // Activate powerup timer
      if (powerDef.duration > 0) {
        this.activePowerups[food.type] = performance.now() + powerDef.duration;
      }
    }

    // Respawn foods
    this.spawnFood();
    if (this.mode === 'arcade' && Math.random() < 0.4 && this.foods.length < 3) {
      this.spawnFood();
    }
  }

  triggerGameOver(reason = 'Game Over') {
    this.gameOver = true;
    this.stopTimeTrial();
    soundManager.playCrashSound();
    this.screenShake = 20;

    const head = this.snake[0];
    const hx = (head.x + 0.5) * this.tileSize;
    const hy = (head.y + 0.5) * this.tileSize;
    this.particles.spawnExplosion(hx, hy, SKINS[this.skinKey]?.glow || '#ff0055');

    if (this.onGameOverCallback) {
      this.onGameOverCallback(this.score, this.applesEaten, reason);
    }
  }

  draw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply screen shake offset if active
    this.ctx.save();
    if (this.screenShake > 0) {
      const dx = (Math.random() - 0.5) * this.screenShake;
      const dy = (Math.random() - 0.5) * this.screenShake;
      this.ctx.translate(dx, dy);
      this.screenShake *= 0.85;
      if (this.screenShake < 0.5) this.screenShake = 0;
    }

    this.drawGrid();
    this.drawFoods();
    this.drawSnake();
    this.particles.draw(this.ctx);

    this.ctx.restore();
  }

  drawGrid() {
    const width = this.canvas.width;
    const height = this.canvas.height;
    
    // Cyber Grid Background
    this.ctx.fillStyle = '#080a14';
    this.ctx.fillRect(0, 0, width, height);

    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    this.ctx.lineWidth = 1;

    for (let x = 0; x <= width; x += this.tileSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, height);
      this.ctx.stroke();
    }
    for (let y = 0; y <= height; y += this.tileSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(width, y);
      this.ctx.stroke();
    }
  }

  drawFoods() {
    const now = performance.now();

    for (const food of this.foods) {
      const px = food.x * this.tileSize;
      const py = food.y * this.tileSize;
      const powerDef = POWERUP_TYPES[food.type] || POWERUP_TYPES.apple;

      // Floating pulse scaling animation
      const scale = 1 + Math.sin((now - food.spawnTime) * 0.006 + food.pulseOffset) * 0.1;
      const centerX = px + this.tileSize / 2;
      const centerY = py + this.tileSize / 2;
      const radius = (this.tileSize / 2.3) * scale;

      this.ctx.save();
      this.ctx.shadowColor = powerDef.color;
      this.ctx.shadowBlur = 12;
      this.ctx.fillStyle = powerDef.color;

      this.ctx.beginPath();
      this.ctx.arc(centerX, centerY, Math.max(2, radius), 0, Math.PI * 2);
      this.ctx.fill();

      // Inner glossy shine
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      this.ctx.beginPath();
      this.ctx.arc(centerX - radius * 0.3, centerY - radius * 0.3, radius * 0.35, 0, Math.PI * 2);
      this.ctx.fill();

      // Draw Emoji/Icon overlay
      this.ctx.font = `${Math.floor(this.tileSize * 0.6)}px sans-serif`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(powerDef.icon, centerX, centerY + 1);

      this.ctx.restore();
    }
  }

  drawSnake() {
    if (this.snake.length === 0) return;

    const skin = SKINS[this.skinKey] || SKINS.neon;
    const isGhost = this.isPowerupActive('ghost');

    for (let i = this.snake.length - 1; i >= 0; i--) {
      const seg = this.snake[i];
      const px = seg.x * this.tileSize;
      const py = seg.y * this.tileSize;
      const isHead = i === 0;

      this.ctx.save();
      this.ctx.globalAlpha = isGhost ? 0.6 : 1.0;

      // Determine segment color
      let segColor = skin.body;
      if (skin.body === 'dynamic') {
        const hue = (i * 15 + performance.now() * 0.1) % 360;
        segColor = `hsl(${hue}, 100%, 60%)`;
      }

      if (isHead) {
        segColor = skin.head;
        this.ctx.shadowColor = skin.glow;
        this.ctx.shadowBlur = 16;
      } else {
        this.ctx.shadowColor = skin.glow;
        this.ctx.shadowBlur = 6;
      }

      // Draw rounded rectangle for snake segment
      const margin = 1.5;
      const size = this.tileSize - margin * 2;
      const radius = isHead ? size / 2 : size / 3;

      this.ctx.fillStyle = segColor;
      this.drawRoundedRect(px + margin, py + margin, size, size, radius);
      this.ctx.fill();

      // Draw Head Features (Eyes and direction indicator)
      if (isHead) {
        this.drawSnakeEyes(px, py, size);
      }

      this.ctx.restore();
    }
  }

  drawSnakeEyes(px, py, size) {
    const eyeRadius = size * 0.14;
    const center = px + this.tileSize / 2;
    const middle = py + this.tileSize / 2;
    let eye1 = { x: center, y: middle };
    let eye2 = { x: center, y: middle };

    const offset = size * 0.25;

    if (this.dir.x === 1) { // Moving Right
      eye1 = { x: px + size * 0.75, y: py + size * 0.25 };
      eye2 = { x: px + size * 0.75, y: py + size * 0.75 };
    } else if (this.dir.x === -1) { // Moving Left
      eye1 = { x: px + size * 0.25, y: py + size * 0.25 };
      eye2 = { x: px + size * 0.25, y: py + size * 0.75 };
    } else if (this.dir.y === -1) { // Moving Up
      eye1 = { x: px + size * 0.25, y: py + size * 0.25 };
      eye2 = { x: px + size * 0.75, y: py + size * 0.25 };
    } else { // Moving Down
      eye1 = { x: px + size * 0.25, y: py + size * 0.75 };
      eye2 = { x: px + size * 0.75, y: py + size * 0.75 };
    }

    this.ctx.fillStyle = '#ffffff';
    this.ctx.beginPath();
    this.ctx.arc(eye1.x, eye1.y, eyeRadius, 0, Math.PI * 2);
    this.ctx.arc(eye2.x, eye2.y, eyeRadius, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.fillStyle = '#000000';
    this.ctx.beginPath();
    this.ctx.arc(eye1.x, eye1.y, eyeRadius * 0.5, 0, Math.PI * 2);
    this.ctx.arc(eye2.x, eye2.y, eyeRadius * 0.5, 0, Math.PI * 2);
    this.ctx.fill();
  }

  drawRoundedRect(x, y, w, h, r) {
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.arcTo(x + w, y, x + w, y + h, r);
    this.ctx.arcTo(x + w, y + h, x, y + h, r);
    this.ctx.arcTo(x, y + h, x, y, r);
    this.ctx.arcTo(x, y, x + w, y, r);
    this.ctx.closePath();
  }
}
