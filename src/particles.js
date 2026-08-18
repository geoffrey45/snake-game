// Dynamic Particle System for Snake Web App

export class Particle {
  constructor(x, y, color, speedX, speedY, size, life) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.speedX = speedX;
    this.speedY = speedY;
    this.size = size;
    this.maxLife = life;
    this.life = life;
    this.alpha = 1;
    this.decay = 1 / life;
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.speedX *= 0.96;
    this.speedY *= 0.96;
    this.life -= 1;
    this.alpha = Math.max(0, this.life / this.maxLife);
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(0.5, this.size * this.alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  spawnBurst(x, y, color = '#00f3ff', count = 18, speedMult = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1 + Math.random() * 4) * speedMult;
      const speedX = Math.cos(angle) * speed;
      const speedY = Math.sin(angle) * speed;
      const size = 2 + Math.random() * 4;
      const life = 20 + Math.random() * 25;
      this.particles.push(new Particle(x, y, color, speedX, speedY, size, life));
    }
  }

  spawnGoldenBurst(x, y) {
    const goldColors = ['#ffea00', '#ffb700', '#ffffff', '#ff8800'];
    for (let i = 0; i < 28; i++) {
      const color = goldColors[Math.floor(Math.random() * goldColors.length)];
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 5;
      const speedX = Math.cos(angle) * speed;
      const speedY = Math.sin(angle) * speed;
      const size = 3 + Math.random() * 4;
      const life = 25 + Math.random() * 30;
      this.particles.push(new Particle(x, y, color, speedX, speedY, size, life));
    }
  }

  spawnExplosion(x, y, color = '#ff0055') {
    const explosionColors = [color, '#ff3300', '#ffffff', '#ff9900'];
    for (let i = 0; i < 40; i++) {
      const c = explosionColors[Math.floor(Math.random() * explosionColors.length)];
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 8;
      const speedX = Math.cos(angle) * speed;
      const speedY = Math.sin(angle) * speed;
      const size = 3 + Math.random() * 6;
      const life = 30 + Math.random() * 40;
      this.particles.push(new Particle(x, y, c, speedX, speedY, size, life));
    }
  }

  spawnTrail(x, y, color = '#00f3ff') {
    const speedX = (Math.random() - 0.5) * 0.5;
    const speedY = (Math.random() - 0.5) * 0.5;
    const size = 2 + Math.random() * 3;
    const life = 12 + Math.random() * 10;
    this.particles.push(new Particle(x, y, color, speedX, speedY, size, life));
  }

  update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update();
      if (this.particles[i].life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    for (const p of this.particles) {
      p.draw(ctx);
    }
  }

  clear() {
    this.particles = [];
  }
}
