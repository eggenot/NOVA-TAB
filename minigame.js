/**
 * NOVA TAB - Dino Run Mini-Game
 * Mendukung keyboard (Space/ArrowUp), klik/sentuh, pause, restart, high score, & efek suara.
 */
class DinoMiniGame {
  constructor() {
    this.canvas = document.getElementById('dino-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.overlayMsg = document.getElementById('game-overlay-msg');
    this.scoreEl = document.getElementById('game-score');
    this.hiScoreEl = document.getElementById('game-hi-score');

    this.groundY = 138;
    this.state = 'IDLE';
    this.score = 0;
    this.hiScore = Number(localStorage.getItem('nova_dino_hi') || 0);
    this.hiScoreEl.textContent = String(this.hiScore).padStart(5, '0');

    this.soundEnabled = true;
    this.audioCtx = null;

    this.dino = { x: 34, y: this.groundY - 26, w: 22, h: 26, vy: 0, grounded: true };
    this.obstacles = [];
    this.spawnTimer = 0;
    this.speed = 4.2;
    this.frame = 0;

    this.bindEvents();
    this.loop();
  }

  playTone(freq, duration = 0.08, type = 'square') {
    if (!this.soundEnabled) return;
    try {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (_) {}
  }

  startOrJump() {
    if (this.state === 'IDLE' || this.state === 'GAMEOVER') {
      this.resetGame();
      this.state = 'RUNNING';
      this.overlayMsg.classList.add('hidden');
      this.jump();
      return;
    }
    if (this.state === 'PAUSED') {
      this.togglePause();
      return;
    }
    if (this.state === 'RUNNING') {
      this.jump();
    }
  }

  jump() {
    if (this.dino.grounded) {
      this.dino.vy = -9.4;
      this.dino.grounded = false;
      this.playTone(520, 0.09);
    }
  }

  togglePause() {
    if (this.state === 'RUNNING') {
      this.state = 'PAUSED';
      this.overlayMsg.textContent = 'PAUSED — Tap or Space';
      this.overlayMsg.classList.remove('hidden');
    } else if (this.state === 'PAUSED') {
      this.state = 'RUNNING';
      this.overlayMsg.classList.add('hidden');
    }
  }

  resetGame() {
    this.score = 0;
    this.speed = 4.2;
    this.obstacles = [];
    this.spawnTimer = 45;
    this.dino.y = this.groundY - this.dino.h;
    this.dino.vy = 0;
    this.dino.grounded = true;
    this.scoreEl.textContent = '00000';
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        this.startOrJump();
      } else if (e.code === 'KeyP') {
        this.togglePause();
      }
    });

    const wrap = this.canvas.parentElement;
    wrap.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.startOrJump();
    });

    document.getElementById('game-pause-btn').addEventListener('click', () => this.togglePause());
    document.getElementById('game-restart-btn').addEventListener('click', () => {
      this.resetGame();
      this.state = 'RUNNING';
      this.overlayMsg.classList.add('hidden');
    });

    const soundBtn = document.getElementById('game-sound-btn');
    soundBtn.addEventListener('click', () => {
      this.soundEnabled = !this.soundEnabled;
      soundBtn.textContent = this.soundEnabled ? '🔊' : '🔇';
    });
  }

  update() {
    if (this.state !== 'RUNNING') return;
    this.frame++;

    this.dino.vy += 0.52;
    this.dino.y += this.dino.vy;
    if (this.dino.y >= this.groundY - this.dino.h) {
      this.dino.y = this.groundY - this.dino.h;
      this.dino.vy = 0;
      this.dino.grounded = true;
    }

    this.spawnTimer--;
    if (this.spawnTimer <= 0) {
      const tall = Math.random() > 0.45;
      this.obstacles.push({
        x: this.canvas.width + 10,
        y: tall ? this.groundY - 28 : this.groundY - 19,
        w: tall ? 14 : 18,
        h: tall ? 28 : 19
      });
      this.spawnTimer = Math.floor(55 + Math.random() * 55);
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.x -= this.speed;

      if (
        this.dino.x + 3 < ob.x + ob.w - 3 &&
        this.dino.x + this.dino.w - 3 > ob.x + 3 &&
        this.dino.y + 3 < ob.y + ob.h - 3 &&
        this.dino.y + this.dino.h - 3 > ob.y + 3
      ) {
        this.state = 'GAMEOVER';
        this.playTone(160, 0.25, 'sawtooth');
        this.overlayMsg.textContent = 'GAME OVER — Tap / Space to Retry';
        this.overlayMsg.classList.remove('hidden');
      }

      if (ob.x + ob.w < 0) {
        this.obstacles.splice(i, 1);
      }
    }

    this.score += 0.2;
    const displayScore = Math.floor(this.score);
    this.scoreEl.textContent = String(displayScore).padStart(5, '0');
    if (displayScore > this.hiScore) {
      this.hiScore = displayScore;
      this.hiScoreEl.textContent = String(this.hiScore).padStart(5, '0');
      localStorage.setItem('nova_dino_hi', String(this.hiScore));
    }
    this.speed = Math.min(9.5, 4.2 + displayScore * 0.0025);
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(this.canvas.width, this.groundY);
    ctx.stroke();

    const d = this.dino;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#38bdf8';
    ctx.fillRect(d.x, d.y, d.w, d.h - 4);
    ctx.fillRect(d.x + 12, d.y - 5, 12, 10);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(d.x + 18, d.y - 3, 3, 3);

    ctx.fillStyle = '#e2e8f0';
    const legOffset = (this.state === 'RUNNING' && this.dino.grounded && Math.floor(this.frame / 5) % 2 === 0) ? 3 : 0;
    ctx.fillRect(d.x + 3, d.y + d.h - 4, 4, 4 - legOffset);
    ctx.fillRect(d.x + 13, d.y + d.h - 4, 4, legOffset ? 4 : 1);

    ctx.fillStyle = '#f43f5e';
    this.obstacles.forEach(ob => {
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(ob.x + 2, ob.y + 2, 3, ob.h - 4);
      ctx.fillStyle = '#f43f5e';
    });
  }

  loop() {
    this.update();
    this.render();
    requestAnimationFrame(() => this.loop());
  }
}