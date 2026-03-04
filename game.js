// ============================================================
// SURVIVOR — Top-Down Browser Shooter
// Pure HTML5 Canvas + Vanilla JS, no dependencies
// ============================================================

const STATES = { MENU: 'MENU', PLAYING: 'PLAYING', LEVEL_COMPLETE: 'LEVEL_COMPLETE', GAME_OVER: 'GAME_OVER' };

const LEVELS = [
  { enemyCount: 8,  spawnRate: 2000, speedMult: 1.0, types: ['walker'] },
  { enemyCount: 14, spawnRate: 1600, speedMult: 1.2, types: ['walker', 'rusher'] },
  { enemyCount: 20, spawnRate: 1400, speedMult: 1.3, types: ['walker', 'rusher'] },
  { enemyCount: 18, spawnRate: 1800, speedMult: 1.1, types: ['walker', 'tank'] },
  { enemyCount: 25, spawnRate: 1200, speedMult: 1.5, types: ['walker', 'rusher', 'tank'] },
];

// ============================================================
// Utility
// ============================================================
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function randBetween(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(randBetween(a, b + 1)); }
function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
function circlesOverlap(ax, ay, ar, bx, by, br) { return dist(ax, ay, bx, by) < ar + br; }

// ============================================================
// Particle
// ============================================================
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    const angle = Math.random() * Math.PI * 2;
    const speed = randBetween(40, 180);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 1.0;
    this.decay = randBetween(1.2, 2.5);
    this.size = randBetween(3, 8);
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.92;
    this.vy *= 0.92;
    this.life -= this.decay * dt;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    ctx.restore();
  }

  get dead() { return this.life <= 0; }
}

// ============================================================
// Bullet
// ============================================================
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 600;
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;
    this.radius = 5;
    this.maxRange = 900;
    this.traveled = 0;
    this.dead = false;
  }

  update(dt, W, H) {
    const dx = this.vx * dt;
    const dy = this.vy * dt;
    this.x += dx;
    this.y += dy;
    this.traveled += Math.hypot(dx, dy);
    if (this.traveled > this.maxRange || this.x < 0 || this.x > W || this.y < 0 || this.y > H) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.shadowColor = '#ffe066';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// Player
// ============================================================
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 18;
    this.speed = 220;
    this.maxHealth = 3;
    this.health = 3;
    this.angle = 0;
    this.invincibleTime = 0;
    this.invincibleDuration = 1.5;
    this.flashTimer = 0;
    this.dead = false;
    this.shootCooldown = 0;
    this.shootRate = 0.18; // seconds between shots
  }

  update(dt, keys, W, H) {
    let dx = 0, dy = 0;
    if (keys.has('ArrowLeft') || keys.has('a'))  dx -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) dx += 1;
    if (keys.has('ArrowUp') || keys.has('w'))    dy -= 1;
    if (keys.has('ArrowDown') || keys.has('s'))  dy += 1;

    if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }

    this.x = clamp(this.x + dx * this.speed * dt, this.radius, W - this.radius);
    this.y = clamp(this.y + dy * this.speed * dt, this.radius, H - this.radius);

    if (this.invincibleTime > 0) {
      this.invincibleTime -= dt;
      this.flashTimer += dt;
    } else {
      this.flashTimer = 0;
    }

    if (this.shootCooldown > 0) this.shootCooldown -= dt;
  }

  hit() {
    if (this.invincibleTime > 0) return false;
    this.health -= 1;
    this.invincibleTime = this.invincibleDuration;
    if (this.health <= 0) this.dead = true;
    return true;
  }

  tryShoot(mouseX, mouseY) {
    if (this.shootCooldown > 0) return null;
    this.shootCooldown = this.shootRate;
    const angle = Math.atan2(mouseY - this.y, mouseX - this.x);
    const muzzleX = this.x + Math.cos(angle) * 26;
    const muzzleY = this.y + Math.sin(angle) * 26;
    return new Bullet(muzzleX, muzzleY, angle);
  }

  draw(ctx) {
    const visible = this.invincibleTime <= 0 || Math.floor(this.flashTimer / 0.1) % 2 === 0;
    if (!visible) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#2a4a2a';
    ctx.beginPath();
    ctx.ellipse(2, 4, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body
    ctx.fillStyle = '#4a8c4a';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();

    // Vest
    ctx.fillStyle = '#3a6e3a';
    ctx.fillRect(-10, -8, 20, 16);
    ctx.fillStyle = '#4a8c4a';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(8, -5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.arc(9, -5, 2, 0, Math.PI * 2);
    ctx.fill();

    // Gun arm
    ctx.fillStyle = '#5a9c5a';
    ctx.fillRect(10, -4, 6, 8);
    ctx.fillStyle = '#888';
    ctx.fillRect(14, -3, 14, 5);
    ctx.fillStyle = '#555';
    ctx.fillRect(26, -2, 4, 4);

    ctx.restore();
  }
}

// ============================================================
// Enemy base + subclasses
// ============================================================
class Enemy {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.angle = 0;
    this.dead = false;
    this.hitFlash = 0;

    switch (type) {
      case 'rusher':
        this.radius = 13;
        this.speed = 180;
        this.maxHealth = 1;
        this.health = 1;
        this.color = '#e84040';
        this.scoreValue = 150;
        this.wanderAngle = Math.random() * Math.PI * 2;
        this.wanderTimer = 0;
        break;
      case 'tank':
        this.radius = 24;
        this.speed = 65;
        this.maxHealth = 6;
        this.health = 6;
        this.color = '#9040c0';
        this.scoreValue = 400;
        break;
      default: // walker
        this.radius = 16;
        this.speed = 90;
        this.maxHealth = 2;
        this.health = 2;
        this.color = '#e07030';
        this.scoreValue = 100;
    }
  }

  update(dt, player, speedMult) {
    const spd = this.speed * speedMult;
    let tx = player.x, ty = player.y;

    if (this.type === 'rusher') {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderAngle = Math.atan2(ty - this.y, tx - this.x) + randBetween(-0.8, 0.8);
        this.wanderTimer = randBetween(0.2, 0.6);
      }
      this.x += Math.cos(this.wanderAngle) * spd * dt;
      this.y += Math.sin(this.wanderAngle) * spd * dt;
    } else {
      const d = dist(this.x, this.y, tx, ty);
      if (d > 0) {
        this.x += ((tx - this.x) / d) * spd * dt;
        this.y += ((ty - this.y) / d) * spd * dt;
      }
    }

    this.angle = Math.atan2(player.y - this.y, player.x - this.x);
    if (this.hitFlash > 0) this.hitFlash -= dt;
  }

  hit(dmg = 1) {
    this.health -= dmg;
    this.hitFlash = 0.1;
    if (this.health <= 0) { this.dead = true; return true; }
    return false;
  }

  drawWalker(ctx) {
    // Diamond shape
    const s = this.radius * 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s, 0);
    ctx.closePath();
    ctx.fill();

    // Inner detail
    ctx.fillStyle = '#f08040';
    const si = s * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, -si);
    ctx.lineTo(si, 0);
    ctx.lineTo(0, si);
    ctx.lineTo(-si, 0);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#ffe';
    ctx.beginPath(); ctx.arc(5, -4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, 4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(6, -4, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, 4, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  drawRusher(ctx) {
    // Circle with spikes
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff6666';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(this.radius - 2, -3);
      ctx.lineTo(this.radius + 7, 0);
      ctx.lineTo(this.radius - 2, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(4, -3, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, 3, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#300';
    ctx.beginPath(); ctx.arc(5, -3, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, 3, 1.3, 0, Math.PI * 2); ctx.fill();
  }

  drawTank(ctx) {
    const r = this.radius;
    // Body rectangle
    ctx.fillRect(-r, -r * 0.7, r * 2, r * 1.4);

    // Turret
    ctx.fillStyle = '#7030a0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Barrel
    ctx.fillStyle = '#50208a';
    ctx.fillRect(r * 0.4, -4, r * 0.8, 8);

    // Treads
    ctx.fillStyle = '#401060';
    ctx.fillRect(-r, -r * 0.7, r * 0.3, r * 1.4);
    ctx.fillRect(r * 0.7, -r * 0.7, r * 0.3, r * 1.4);

    // Health bar
    ctx.fillStyle = '#200030';
    ctx.fillRect(-r, r * 0.8, r * 2, 5);
    ctx.fillStyle = '#c060ff';
    ctx.fillRect(-r, r * 0.8, r * 2 * (this.health / this.maxHealth), 5);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    if (this.hitFlash > 0) {
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = this.color;
    }

    switch (this.type) {
      case 'walker': this.drawWalker(ctx); break;
      case 'rusher': this.drawRusher(ctx); break;
      case 'tank':   this.drawTank(ctx); break;
    }

    ctx.restore();
  }
}

// ============================================================
// Game
// ============================================================
class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.state = STATES.MENU;
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseHeld = false;

    this.score = 0;
    this.highScore = parseInt(localStorage.getItem('survivorHiScore') || '0', 10);
    this.level = 0;
    this.enemiesKilled = 0;
    this.enemiesSpawned = 0;
    this.spawnTimer = 0;
    this.levelCompleteTimer = 0;
    this.screenShake = 0;

    this.player = null;
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.menuEnemies = [];

    this.blinkTimer = 0;
    this.blinkVisible = true;

    this._initMenuEnemies();
    this._bindInput();

    this.lastTime = performance.now();
    requestAnimationFrame(t => this._loop(t));
  }

  resize() {
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width = this.W;
    this.canvas.height = this.H;
  }

  // ---- Input ----
  _bindInput() {
    window.addEventListener('keydown', e => {
      this.keys.add(e.key);
      if (e.key === 'Enter' && this.state === STATES.MENU) this.startGame();
      if (e.key === 'Enter' && this.state === STATES.GAME_OVER) this.startGame();
      if (e.key === 'Escape' && this.state === STATES.PLAYING) {
        this.state = STATES.MENU;
      }
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key));
    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
    });
    this.canvas.addEventListener('mousedown', e => {
      this.mouseHeld = true;
      if (this.state === STATES.MENU) { this.startGame(); return; }
      if (this.state === STATES.GAME_OVER) { this.startGame(); return; }
      if (this.state === STATES.PLAYING) this._shoot();
    });
    this.canvas.addEventListener('mouseup', () => this.mouseHeld = false);
  }

  _shoot() {
    if (!this.player || this.player.dead) return;
    const b = this.player.tryShoot(this.mouseX, this.mouseY);
    if (b) this.bullets.push(b);
  }

  // ---- Level Management ----
  _getLevelConfig(lvl) {
    if (lvl < LEVELS.length) return LEVELS[lvl];
    // Endless scaling
    const base = LEVELS[LEVELS.length - 1];
    const extra = lvl - LEVELS.length + 1;
    return {
      enemyCount: base.enemyCount + extra * 5,
      spawnRate: Math.max(600, base.spawnRate - extra * 80),
      speedMult: base.speedMult + extra * 0.12,
      types: base.types,
    };
  }

  startGame() {
    this.score = 0;
    this.level = 0;
    this._startLevel();
    this.state = STATES.PLAYING;
  }

  _startLevel() {
    const cfg = this._getLevelConfig(this.level);
    this.enemiesKilled = 0;
    this.enemiesSpawned = 0;
    this.spawnTimer = 0;
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.player = new Player(this.W / 2, this.H / 2);
    this.currentLevelConfig = cfg;
  }

  _nextLevel() {
    this.level++;
    this._startLevel();
    this.state = STATES.PLAYING;
  }

  // ---- Spawning ----
  _spawnEnemy() {
    const cfg = this.currentLevelConfig;
    const type = cfg.types[randInt(0, cfg.types.length - 1)];
    const edge = randInt(0, 3);
    let x, y;
    const off = 60;
    switch (edge) {
      case 0: x = Math.random() * this.W; y = -off; break;
      case 1: x = Math.random() * this.W; y = this.H + off; break;
      case 2: x = -off; y = Math.random() * this.H; break;
      default: x = this.W + off; y = Math.random() * this.H;
    }
    this.enemies.push(new Enemy(x, y, type));
    this.enemiesSpawned++;
  }

  // ---- Particles ----
  _spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(x, y, color));
    }
  }

  // ---- Menu enemies ----
  _initMenuEnemies() {
    this.menuEnemies = [];
    for (let i = 0; i < 8; i++) {
      const e = new Enemy(
        Math.random() * (this.W || 800),
        Math.random() * (this.H || 600),
        'walker'
      );
      e.speed = 35;
      const angle = Math.random() * Math.PI * 2;
      e._mx = Math.cos(angle);
      e._my = Math.sin(angle);
      this.menuEnemies.push(e);
    }
  }

  // ---- Main Loop ----
  _loop(timestamp) {
    const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
    this.lastTime = timestamp;

    this._update(dt);
    this._draw();
    requestAnimationFrame(t => this._loop(t));
  }

  _update(dt) {
    this.blinkTimer += dt;
    if (this.blinkTimer > 0.6) { this.blinkTimer = 0; this.blinkVisible = !this.blinkVisible; }

    if (this.screenShake > 0) this.screenShake -= dt * 3;

    switch (this.state) {
      case STATES.MENU: this._updateMenu(dt); break;
      case STATES.PLAYING: this._updatePlaying(dt); break;
      case STATES.LEVEL_COMPLETE: this._updateLevelComplete(dt); break;
    }
  }

  _updateMenu(dt) {
    for (const e of this.menuEnemies) {
      e.x += e._mx * e.speed * dt;
      e.y += e._my * e.speed * dt;
      if (e.x < -80 || e.x > this.W + 80 || e.y < -80 || e.y > this.H + 80) {
        // Re-enter from opposite side
        e.x = ((e.x % this.W) + this.W) % this.W;
        e.y = ((e.y % this.H) + this.H) % this.H;
      }
      e.angle += dt * 0.5;
    }
  }

  _updatePlaying(dt) {
    if (!this.player) return;
    const cfg = this.currentLevelConfig;

    // Aim
    this.player.angle = Math.atan2(this.mouseY - this.player.y, this.mouseX - this.player.x);

    // Auto-fire when holding mouse
    if (this.mouseHeld) this._shoot();

    // Update player
    this.player.update(dt, this.keys, this.W, this.H);

    // Spawn enemies
    if (this.enemiesSpawned < cfg.enemyCount) {
      this.spawnTimer -= dt * 1000;
      if (this.spawnTimer <= 0) {
        this._spawnEnemy();
        this.spawnTimer = cfg.spawnRate;
      }
    }

    // Update enemies
    for (const e of this.enemies) {
      e.update(dt, this.player, cfg.speedMult);
      if (circlesOverlap(e.x, e.y, e.radius * 0.85, this.player.x, this.player.y, this.player.radius * 0.85)) {
        if (this.player.hit()) {
          this.screenShake = 0.35;
          this._spawnParticles(this.player.x, this.player.y, '#ff4444', 8);
        }
      }
    }

    // Update bullets
    for (const b of this.bullets) {
      b.update(dt, this.W, this.H);
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (!e.dead && circlesOverlap(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
          b.dead = true;
          const killed = e.hit();
          if (killed) {
            this.score += e.scoreValue;
            this.enemiesKilled++;
            this._spawnParticles(e.x, e.y, e.color, e.type === 'tank' ? 22 : 14);
          }
          break;
        }
      }
    }

    // Update particles
    for (const p of this.particles) p.update(dt);

    // Cull dead
    this.enemies = this.enemies.filter(e => !e.dead);
    this.bullets = this.bullets.filter(b => !b.dead);
    this.particles = this.particles.filter(p => !p.dead);

    // Check player death
    if (this.player.dead) {
      this._spawnParticles(this.player.x, this.player.y, '#44ff44', 20);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        localStorage.setItem('survivorHiScore', this.highScore);
      }
      this.state = STATES.GAME_OVER;
      return;
    }

    // Check level complete
    if (this.enemiesKilled >= cfg.enemyCount) {
      this.levelCompleteTimer = 2.5;
      this.state = STATES.LEVEL_COMPLETE;
    }
  }

  _updateLevelComplete(dt) {
    this.levelCompleteTimer -= dt;
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter(p => !p.dead);
    if (this.levelCompleteTimer <= 0) this._nextLevel();
  }

  // ---- Drawing ----
  _draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);

    switch (this.state) {
      case STATES.MENU:          this._drawMenu(ctx); break;
      case STATES.PLAYING:       this._drawPlaying(ctx); break;
      case STATES.LEVEL_COMPLETE:this._drawLevelComplete(ctx); break;
      case STATES.GAME_OVER:     this._drawGameOver(ctx); break;
    }
  }

  _drawBackground(ctx) {
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, this.W, this.H);

    const gridSize = 48;
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.W; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); ctx.stroke();
    }
    for (let y = 0; y < this.H; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke();
    }
  }

  _drawScanlines(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < this.H; y += 4) {
      ctx.fillRect(0, y, this.W, 2);
    }
    ctx.restore();
  }

  _drawHUD(ctx) {
    const p = this.player;
    const pad = 20;

    // Hearts
    for (let i = 0; i < p.maxHealth; i++) {
      const filled = i < p.health;
      ctx.save();
      ctx.translate(pad + i * 34, pad + 4);
      ctx.fillStyle = filled ? '#e03030' : '#442222';
      ctx.shadowColor = filled ? '#ff4444' : 'transparent';
      ctx.shadowBlur = filled ? 8 : 0;
      // Draw heart
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-12, -4, -12, -14, 0, -8);
      ctx.bezierCurveTo(12, -14, 12, -4, 0, 4);
      ctx.fill();
      ctx.restore();
    }

    // Score
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${this.score}`, this.W - pad, pad + 18);

    // Level
    ctx.fillStyle = '#88ccff';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`LEVEL ${this.level + 1}`, this.W / 2, pad + 18);

    // Enemy count remaining
    const cfg = this.currentLevelConfig;
    const remaining = cfg.enemyCount - this.enemiesKilled;
    ctx.fillStyle = '#ff8844';
    ctx.font = '14px monospace';
    ctx.fillText(`ENEMIES: ${remaining}`, this.W / 2, pad + 38);

    ctx.textAlign = 'left';
  }

  _drawMenu(ctx) {
    this._drawBackground(ctx);

    // Menu enemies drifting
    for (const e of this.menuEnemies) e.draw(ctx);

    this._drawScanlines(ctx);

    // Title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff4444';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ff4444';
    ctx.font = 'bold 88px monospace';
    ctx.fillText('SURVIVOR', this.W / 2, this.H / 2 - 60);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#aaaaaa';
    ctx.font = '16px monospace';
    ctx.fillText('ARROW KEYS / WASD  •  MOUSE AIM  •  CLICK TO SHOOT', this.W / 2, this.H / 2 + 10);

    if (this.blinkVisible) {
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('PRESS ENTER OR CLICK TO PLAY', this.W / 2, this.H / 2 + 60);
    }

    ctx.fillStyle = '#666';
    ctx.font = '14px monospace';
    ctx.fillText(`HIGH SCORE: ${this.highScore}`, this.W / 2, this.H / 2 + 100);

    ctx.restore();
  }

  _drawPlaying(ctx) {
    // Screen shake
    let shakeX = 0, shakeY = 0;
    if (this.screenShake > 0) {
      const mag = this.screenShake * 10;
      shakeX = randBetween(-mag, mag);
      shakeY = randBetween(-mag, mag);
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    this._drawBackground(ctx);

    for (const p of this.particles) p.draw(ctx);
    for (const b of this.bullets) b.draw(ctx);
    for (const e of this.enemies) e.draw(ctx);
    if (this.player) this.player.draw(ctx);

    ctx.restore();

    this._drawScanlines(ctx);
    if (this.player) this._drawHUD(ctx);
  }

  _drawLevelComplete(ctx) {
    this._drawBackground(ctx);
    for (const p of this.particles) p.draw(ctx);
    this._drawScanlines(ctx);

    ctx.save();
    ctx.textAlign = 'center';

    ctx.fillStyle = '#44ff88';
    ctx.shadowColor = '#44ff88';
    ctx.shadowBlur = 25;
    ctx.font = 'bold 60px monospace';
    ctx.fillText('LEVEL CLEAR!', this.W / 2, this.H / 2 - 40);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`SCORE: ${this.score}`, this.W / 2, this.H / 2 + 20);

    if (this.blinkVisible) {
      ctx.fillStyle = '#88ccff';
      ctx.font = '18px monospace';
      ctx.fillText('GET READY FOR LEVEL ' + (this.level + 2) + '...', this.W / 2, this.H / 2 + 70);
    }

    ctx.restore();
  }

  _drawGameOver(ctx) {
    this._drawBackground(ctx);
    this._drawScanlines(ctx);

    ctx.save();
    ctx.textAlign = 'center';

    ctx.fillStyle = '#ff3333';
    ctx.shadowColor = '#ff3333';
    ctx.shadowBlur = 30;
    ctx.font = 'bold 72px monospace';
    ctx.fillText('GAME OVER', this.W / 2, this.H / 2 - 60);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`SCORE: ${this.score}`, this.W / 2, this.H / 2 + 10);

    ctx.fillStyle = '#aaa';
    ctx.font = '18px monospace';
    ctx.fillText(`LEVEL REACHED: ${this.level + 1}`, this.W / 2, this.H / 2 + 50);

    ctx.fillStyle = '#888';
    ctx.font = '16px monospace';
    ctx.fillText(`HIGH SCORE: ${this.highScore}`, this.W / 2, this.H / 2 + 80);

    if (this.blinkVisible) {
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('PRESS ENTER OR CLICK TO RETRY', this.W / 2, this.H / 2 + 130);
    }

    ctx.restore();
  }
}

// ---- Boot ----
window.addEventListener('DOMContentLoaded', () => { new Game(); });
