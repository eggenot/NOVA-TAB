/**
 * NOVA TAB - Pixel-Art Sprite Sheet Character Engine
 * Mendukung 8 animasi (idle, hover, click, spam, walk, jump, dance, sleep)
 * Menggunakan sprite sheet 4 kolom x 8 baris (64x64 per frame) baik bawaan maupun upload PNG.
 */
class NovaCharacter {
  constructor(canvasId, speechId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.speechEl = document.getElementById(speechId);

    this.animations = {
      idle:  { row: 0, frames: 4, fps: 4,  loop: true },
      hover: { row: 1, frames: 4, fps: 8,  loop: true },
      click: { row: 2, frames: 4, fps: 10, loop: false },
      spam:  { row: 3, frames: 4, fps: 14, loop: false },
      walk:  { row: 4, frames: 4, fps: 8,  loop: true },
      jump:  { row: 5, frames: 4, fps: 10, loop: false },
      dance: { row: 6, frames: 4, fps: 8,  loop: true },
      sleep: { row: 7, frames: 4, fps: 2,  loop: true }
    };

    this.frameSize = 64;
    this.currentAnim = 'idle';
    this.defaultAnim = 'idle';
    this.frameIndex = 0;
    this.lastFrameTime = 0;
    this.speedMultiplier = 1.0;
    this.scale = 1.0;
    this.enabled = true;

    this.clickTimestamps = [];
    this.isHovering = false;
    this.speechTimer = null;
    this.spriteSheet = null;

    this.bindEvents();
    this.loadPreset('nova');
    this.startLoop();
  }

  generateProceduralSprite(preset = 'nova') {
    const off = document.createElement('canvas');
    off.width = this.frameSize * 4;
    off.height = this.frameSize * 8;
    const c = off.getContext('2d');
    c.imageSmoothingEnabled = false;

    const palettes = {
      nova:  { body: '#38bdf8', dark: '#0284c7', visor: '#0f172a', eye: '#facc15', accent: '#f472b6' },
      astro: { body: '#f8fafc', dark: '#94a3b8', visor: '#1e293b', eye: '#34d399', accent: '#fb923c' },
      slime: { body: '#a855f7', dark: '#7e22ce', visor: '#3b0764', eye: '#22d3ee', accent: '#fde047' }
    };
    const pal = palettes[preset] || palettes.nova;

    const animNames = Object.keys(this.animations);
    animNames.forEach((name, row) => {
      for (let col = 0; col < 4; col++) {
        const ox = col * this.frameSize;
        const oy = row * this.frameSize;
        this.drawPixelFrame(c, ox, oy, name, col, pal, preset);
      }
    });

    const img = new Image();
    img.src = off.toDataURL();
    return img;
  }

  drawPixelFrame(c, ox, oy, anim, f, pal, preset) {
    const px = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(ox + x * 2, oy + y * 2, w * 2, h * 2);
    };

    let bobY = 0;
    let shiftX = 0;
    let squish = 0;

    if (anim === 'idle') bobY = (f === 1 || f === 2) ? 1 : 0;
    if (anim === 'hover') bobY = (f % 2 === 0) ? -1 : 1;
    if (anim === 'click') bobY = (f === 1) ? -4 : (f === 2 ? -2 : 0);
    if (anim === 'spam') { shiftX = (f % 2 === 0) ? -2 : 2; bobY = -2; }
    if (anim === 'walk') { shiftX = (f - 1.5) * 1.5; bobY = (f % 2 === 0) ? -1 : 0; }
    if (anim === 'jump') { bobY = [0, -6, -7, -2][f]; squish = (f === 0) ? 1 : 0; }
    if (anim === 'dance') { shiftX = (f % 2 === 0) ? -2 : 2; bobY = (f === 1 || f === 3) ? -2 : 0; }
    if (anim === 'sleep') { bobY = 2; squish = 1; }

    px(10, 28, 12, 2, 'rgba(0,0,0,0.35)');

    if (preset === 'nova') {
      px(9, 6 + bobY, 3, 4, pal.dark);
      px(20, 6 + bobY, 3, 4, pal.dark);
    } else if (preset === 'astro') {
      px(15, 4 + bobY, 2, 4, pal.accent);
      px(14, 3 + bobY, 4, 2, pal.eye);
    }

    const bodyY = 9 + bobY + squish;
    const bodyH = 15 - squish;
    px(8 + shiftX, bodyY, 16, bodyH, pal.body);
    px(8 + shiftX, bodyY + bodyH - 3, 16, 3, pal.dark);

    px(10 + shiftX, bodyY + 3, 12, 7, pal.visor);

    if (anim === 'sleep') {
      px(12 + shiftX, bodyY + 6, 3, 1, pal.eye);
      px(17 + shiftX, bodyY + 6, 3, 1, pal.eye);
      if (f % 2 === 0) px(23, 5 - f, 2, 2, '#e2e8f0');
    } else if (anim === 'spam') {
      px(12 + shiftX, bodyY + 5, 3, 3, pal.accent);
      px(17 + shiftX, bodyY + 5, 3, 3, pal.accent);
    } else if (anim === 'click' || anim === 'hover' || anim === 'dance') {
      px(12 + shiftX, bodyY + 5, 3, 1, pal.eye);
      px(11 + shiftX, bodyY + 6, 1, 1, pal.eye);
      px(15 + shiftX, bodyY + 6, 1, 1, pal.eye);

      px(17 + shiftX, bodyY + 5, 3, 1, pal.eye);
      px(16 + shiftX, bodyY + 6, 1, 1, pal.eye);
      px(20 + shiftX, bodyY + 6, 1, 1, pal.eye);
    } else {
      const blink = (anim === 'idle' && f === 3) ? 1 : 3;
      px(12 + shiftX, bodyY + 5, 2, blink, pal.eye);
      px(18 + shiftX, bodyY + 5, 2, blink, pal.eye);
    }

    const armY = (anim === 'dance' && f % 2 === 0) ? bodyY - 2 : bodyY + 6;
    px(5 + shiftX, armY, 3, 5, pal.dark);
    px(24 + shiftX, (anim === 'dance' && f % 2 === 1) ? bodyY - 2 : bodyY + 6, 3, 5, pal.dark);

    const leftFootY = (anim === 'walk' && f === 1) ? 23 : 24;
    const rightFootY = (anim === 'walk' && f === 3) ? 23 : 24;
    px(10 + shiftX, leftFootY, 4, 4, pal.dark);
    px(18 + shiftX, rightFootY, 4, 4, pal.dark);
  }

  loadPreset(preset) {
    if (preset === 'custom' && this.customSpriteUrl) {
      const img = new Image();
      img.onload = () => { this.spriteSheet = img; };
      img.src = this.customSpriteUrl;
      return;
    }
    const img = this.generateProceduralSprite(preset);
    img.onload = () => { this.spriteSheet = img; };
  }

  loadCustomSprite(dataUrl) {
    this.customSpriteUrl = dataUrl;
    const img = new Image();
    img.onload = () => { this.spriteSheet = img; };
    img.src = dataUrl;
  }

  play(animName, speechText = '') {
    if (!this.animations[animName]) return;
    if (this.currentAnim !== animName) {
      this.currentAnim = animName;
      this.frameIndex = 0;
    }
    if (speechText) {
      this.say(speechText);
    }
  }

  say(text) {
    this.speechEl.textContent = text;
    this.speechEl.classList.remove('hidden');
    clearTimeout(this.speechTimer);
    this.speechTimer = setTimeout(() => {
      this.speechEl.classList.add('hidden');
    }, 1800);
  }

  bindEvents() {
    this.canvas.addEventListener('mouseenter', () => {
      this.isHovering = true;
      if (this.currentAnim === this.defaultAnim) {
        this.play('hover', 'Halo!');
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.isHovering = false;
      if (this.currentAnim === 'hover') {
        this.play(this.defaultAnim);
      }
    });

    this.canvas.addEventListener('click', () => {
      const now = Date.now();
      this.clickTimestamps = this.clickTimestamps.filter(t => now - t < 1200);
      this.clickTimestamps.push(now);

      if (this.clickTimestamps.length >= 4) {
        this.play('spam', 'Whoa! Pusing!');
      } else {
        const phrases = ['Semangat hari ini!', 'Siap produktif!', 'Boop!', 'Let’s go!'];
        const pick = phrases[Math.floor(Math.random() * phrases.length)];
        this.play('click', pick);
      }
    });

    document.querySelectorAll('#character-controls-hint .mini-pill').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const anim = btn.dataset.anim;
        this.play(anim, anim === 'sleep' ? 'Zzz...' : `${anim.toUpperCase()}!`);
      });
    });
  }

  applyConfig(cfg) {
    this.enabled = cfg.enabled;
    this.defaultAnim = cfg.defaultAnim || 'idle';
    this.scale = cfg.scale || 1.0;
    this.speedMultiplier = cfg.speed || 1.0;
    if (cfg.customSprite) this.customSpriteUrl = cfg.customSprite;

    const zone = document.getElementById('character-zone');
    const wrapper = document.getElementById('character-wrapper');
    zone.style.display = this.enabled ? 'flex' : 'none';
    this.canvas.style.width = `${128 * this.scale}px`;
    this.canvas.style.height = `${128 * this.scale}px`;
    wrapper.style.transform = `translateY(${(cfg.posY - 50) * 2.2}px)`;

    this.loadPreset(cfg.preset || 'nova');
    this.play(this.defaultAnim);
  }

  startLoop() {
    const tick = (timestamp) => {
      const anim = this.animations[this.currentAnim] || this.animations.idle;
      const interval = 1000 / (anim.fps * this.speedMultiplier);

      if (timestamp - this.lastFrameTime >= interval) {
        this.lastFrameTime = timestamp;
        this.frameIndex++;

        if (this.frameIndex >= anim.frames) {
          if (anim.loop) {
            this.frameIndex = 0;
          } else {
            this.currentAnim = this.isHovering ? 'hover' : this.defaultAnim;
            this.frameIndex = 0;
          }
        }
        this.render();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  render() {
    if (!this.spriteSheet || !this.enabled) return;
    const anim = this.animations[this.currentAnim] || this.animations.idle;
    const sw = this.spriteSheet.width / 4;
    const sh = this.spriteSheet.height / 8;

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(
      this.spriteSheet,
      this.frameIndex * sw,
      anim.row * sh,
      sw,
      sh,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
  }
}