/**
 * NOVA TAB - Core Controller
 * Mengatur Dynamic Wallpaper (Folder + Foto Bergerak + Cursor Parallax + GIF + MP4/WebM),
 * View Background + Shortcut Keyboard, Template & Contoh File Karakter,
 * Tautan GitHub Kiri Atas, 10 Website Shortcuts, Jam/Tanggal, dan Settings.
 */

const DEFAULT_WALLPAPERS = [
  {
    id: 'wp-1',
    type: 'gradient',
    value: 'radial-gradient(circle at 20% 25%, #1e3a8a 0%, #0f172a 55%, #020617 100%)',
    favorite: true
  },
  {
    id: 'wp-2',
    type: 'gradient',
    value: 'linear-gradient(135deg, #0f172a 0%, #311042 50%, #111827 100%)',
    favorite: false
  },
  {
    id: 'wp-3',
    type: 'gradient',
    value: 'radial-gradient(circle at 80% 20%, #065f46 0%, #0f172a 52%, #050811 100%)',
    favorite: false
  },
  {
    id: 'wp-4',
    type: 'gradient',
    value: 'linear-gradient(125deg, #172554 0%, #1e1b4b 45%, #3b0764 100%)',
    favorite: true
  },
  {
    id: 'wp-5',
    type: 'gradient',
    value: 'radial-gradient(circle at 50% 80%, #7c2d12 0%, #1e1b4b 50%, #090d16 100%)',
    favorite: false
  }
];

const DEFAULT_SHORTCUTS = [
  { name: 'Google', url: 'https://www.google.com' },
  { name: 'YouTube', url: 'https://www.youtube.com' },
  { name: 'GitHub', url: 'https://github.com' },
  { name: 'ChatGPT', url: 'https://chat.openai.com' },
  { name: 'Gmail', url: 'https://mail.google.com' },
  { name: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { name: 'Reddit', url: 'https://www.reddit.com' },
  { name: 'Discord', url: 'https://discord.com/app' },
  { name: 'Spotify', url: 'https://open.spotify.com' },
  { name: 'Google Drive', url: 'https://drive.google.com' }
];

const DEFAULT_STATE = {
  wallpapers: DEFAULT_WALLPAPERS,
  lastWallpaperId: null,
  wpAutoChange: true,
  wpIntervalSec: 0,
  wpDarkness: 35,
  wpParallaxEnabled: true,
  wpParallaxStrength: 24,
  viewBgKeyCode: 'KeyB',
  viewBgKeyLabel: 'B',
  shortcuts: DEFAULT_SHORTCUTS,
  character: {
    enabled: true,
    preset: 'nova',
    customSprite: null,
    defaultAnim: 'idle',
    scale: 1.0,
    speed: 1.0,
    posY: 50
  },
  game: {
    enabled: true,
    sound: true
  },
  clock: {
    enabled: true
  },
  theme: {
    accent: '#38bdf8',
    blur: 16
  }
};

class NovaTabApp {
  constructor() {
    this.state = structuredClone(DEFAULT_STATE);
    this.activeLayer = 'a';
    this.wpTimer = null;
    this.viewBgActive = false;
    this.capturingShortcutKey = false;

    this.character = new NovaCharacter('character-canvas', 'character-speech');
    this.miniGame = new DinoMiniGame();

    this.init();
  }

  async init() {
    await this.loadState();
    this.applyTheme();
    this.initClock();
    this.initSearch();
    this.initCursorParallax();
    this.initViewBackgroundControls();
    this.initCharacterDownloadLinks();
    this.renderShortcuts();
    this.character.applyConfig(this.state.character);
    this.applyWidgetsVisibility();

    await this.pickNextWallpaper(true);
    this.setupWallpaperInterval();
    this.bindSettingsUI();
  }

  /* ================= CHARACTER TEMPLATE & SAMPLE FILE LINKS ================= */
  buildCharacterTemplateDataUrl() {
    const frameSize = 64;
    const cols = 4;
    const rows = 8;
    const labels = ['idle', 'hover', 'click', 'spam', 'walk', 'jump', 'dance', 'sleep'];

    const off = document.createElement('canvas');
    off.width = frameSize * cols;
    off.height = frameSize * rows;
    const ctx = off.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * frameSize;
        const y = r * frameSize;

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, frameSize - 1, frameSize - 1);

        ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.font = '9px monospace';
        ctx.fillText(`${labels[r]} #${c + 1}`, x + 5, y + 12);
      }
    }

    return off.toDataURL('image/png');
  }

  buildCharacterSampleDataUrl() {
    const frameSize = 64;
    const cols = 4;
    const rows = 8;
    const animNames = ['idle', 'hover', 'click', 'spam', 'walk', 'jump', 'dance', 'sleep'];
    const samplePalette = {
      body: '#34d399',
      dark: '#059669',
      visor: '#0f172a',
      eye: '#fde047',
      accent: '#f472b6'
    };

    const off = document.createElement('canvas');
    off.width = frameSize * cols;
    off.height = frameSize * rows;
    const ctx = off.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    animNames.forEach((anim, row) => {
      for (let col = 0; col < cols; col++) {
        this.character.drawPixelFrame(
          ctx,
          col * frameSize,
          row * frameSize,
          anim,
          col,
          samplePalette,
          'astro'
        );
      }
    });

    return off.toDataURL('image/png');
  }

  initCharacterDownloadLinks() {
    const templateLink = document.getElementById('char-template-download');
    const sampleLink = document.getElementById('char-sample-download');

    if (templateLink) {
      templateLink.href = this.buildCharacterTemplateDataUrl();
    }
    if (sampleLink) {
      sampleLink.href = this.buildCharacterSampleDataUrl();
    }
  }

  /* ================= STORAGE ================= */
  loadState() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage?.local) {
        chrome.storage.local.get(['nova_tab_state'], (res) => {
          if (res.nova_tab_state) {
            this.state = { ...structuredClone(DEFAULT_STATE), ...res.nova_tab_state };
          }
          resolve();
        });
      } else {
        const raw = localStorage.getItem('nova_tab_state');
        if (raw) {
          this.state = { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
        }
        resolve();
      }
    });
  }

  saveState() {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      chrome.storage.local.set({ nova_tab_state: this.state });
    } else {
      localStorage.setItem('nova_tab_state', JSON.stringify(this.state));
    }
  }

  /* ================= CURSOR PARALLAX & VIEW BACKGROUND ================= */
  initCursorParallax() {
    window.addEventListener('mousemove', (e) => {
      const maxOffset = Number(this.state.wpParallaxStrength) || 0;
      if (!this.state.wpParallaxEnabled || maxOffset <= 0) {
        this.resetParallax();
        return;
      }
      const normX = (e.clientX / window.innerWidth) * 2 - 1;
      const normY = (e.clientY / window.innerHeight) * 2 - 1;

      const offsetX = (-normX * maxOffset).toFixed(1);
      const offsetY = (-normY * maxOffset).toFixed(1);

      document.documentElement.style.setProperty('--parallax-x', `${offsetX}px`);
      document.documentElement.style.setProperty('--parallax-y', `${offsetY}px`);
    });
  }

  resetParallax() {
    document.documentElement.style.setProperty('--parallax-x', '0px');
    document.documentElement.style.setProperty('--parallax-y', '0px');
  }

  toggleViewBackground(forceState = null) {
    this.viewBgActive = typeof forceState === 'boolean' ? forceState : !this.viewBgActive;
    document.body.classList.toggle('view-background-mode', this.viewBgActive);

    const restoreBtn = document.getElementById('restore-ui-btn');
    if (restoreBtn) {
      restoreBtn.classList.toggle('hidden', !this.viewBgActive);
    }
  }

  formatKeyLabel(e) {
    if (e.code.startsWith('Key')) return e.code.replace('Key', '');
    if (e.code.startsWith('Digit')) return e.code.replace('Digit', '');
    if (e.key === ' ') return 'Space';
    return e.key.length === 1 ? e.key.toUpperCase() : e.key;
  }

  initViewBackgroundControls() {
    const viewBtn = document.getElementById('view-bg-btn');
    const restoreBtn = document.getElementById('restore-ui-btn');

    viewBtn.addEventListener('click', () => this.toggleViewBackground());
    restoreBtn.addEventListener('click', () => this.toggleViewBackground(false));

    window.addEventListener('keydown', (e) => {
      if (this.capturingShortcutKey) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          this.capturingShortcutKey = false;
          this.syncSettingsInputs();
          return;
        }
        this.state.viewBgKeyCode = e.code;
        this.state.viewBgKeyLabel = this.formatKeyLabel(e);
        this.capturingShortcutKey = false;
        this.saveState();
        this.syncSettingsInputs();
        return;
      }

      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const modalOpen = !document.getElementById('settings-backdrop')?.classList.contains('hidden');
      if (modalOpen) {
        if (e.code === 'Escape') {
          document.getElementById('settings-backdrop').classList.add('hidden');
        }
        return;
      }

      if (e.code === this.state.viewBgKeyCode) {
        e.preventDefault();
        this.toggleViewBackground();
      } else if (e.code === 'Escape' && this.viewBgActive) {
        this.toggleViewBackground(false);
      }
    });
  }

  /* ================= DYNAMIC WALLPAPER ================= */
  detectMediaType(srcOrName = '') {
    const clean = String(srcOrName).split('?')[0].toLowerCase();
    if (clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.startsWith('data:video/')) {
      return 'video';
    }
    return 'image';
  }

  async loadFolderWallpapers() {
    try {
      const url = chrome.runtime?.getURL
        ? chrome.runtime.getURL('wallpapers/manifest.json')
        : 'wallpapers/manifest.json';

      const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;

      const data = await res.json();
      if (!Array.isArray(data.files) || data.files.length === 0) return;

      const folderItems = data.files
        .filter((name) => typeof name === 'string' && name.trim().length > 0)
        .map((name) => {
          const cleanName = name.trim();
          const imgUrl = chrome.runtime?.getURL
            ? chrome.runtime.getURL(`wallpapers/${cleanName}`)
            : `wallpapers/${cleanName}`;
          return {
            id: `folder:${cleanName}`,
            type: this.detectMediaType(cleanName),
            value: imgUrl,
            favorite: false,
            fromFolder: true
          };
        });

      if (folderItems.length > 0) {
        const customUploaded = this.state.wallpapers.filter((w) => !w.fromFolder && w.type !== 'gradient');
        this.state.wallpapers = [...folderItems, ...customUploaded];
      }
    } catch (_) {
      // Tetap gunakan wallpaper yang sudah ada jika wallpapers/manifest.json belum ada
    }
  }

  async pickNextWallpaper(isInitialLoad = false) {
    await this.loadFolderWallpapers();

    const list = this.state.wallpapers;
    if (!list.length) return;

    if (isInitialLoad && !this.state.wpAutoChange && this.state.lastWallpaperId) {
      const saved = list.find((w) => w.id === this.state.lastWallpaperId) || list[0];
      this.setWallpaper(saved);
      return;
    }

    let pool = list.filter((w) => w.id !== this.state.lastWallpaperId);
    if (!pool.length) pool = list;

    const favorites = pool.filter((w) => w.favorite);
    const candidates = favorites.length > 0 && Math.random() < 0.65 ? favorites : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    this.setWallpaper(chosen);
  }

  setWallpaper(wp) {
    if (!wp) return;
    this.state.lastWallpaperId = wp.id;
    this.saveState();

    const imgA = document.getElementById('wallpaper-layer-a');
    const imgB = document.getElementById('wallpaper-layer-b');
    const vidA = document.getElementById('wallpaper-video-a');
    const vidB = document.getElementById('wallpaper-video-b');

    const allLayers = [imgA, imgB, vidA, vidB];
    const isVideo = wp.type === 'video' || this.detectMediaType(wp.value) === 'video';

    const incoming = isVideo
      ? (this.activeLayer === 'a' ? vidB : vidA)
      : (this.activeLayer === 'a' ? imgB : imgA);

    if (isVideo) {
      incoming.src = wp.value;
      incoming.load();
      incoming.play().catch(() => {});
    } else if (wp.type === 'image') {
      incoming.style.backgroundImage = `url("${wp.value}")`;
    } else {
      incoming.style.backgroundImage = wp.value;
    }

    [imgA, imgB].forEach((layer) => {
      layer.classList.remove('wp-ken-burns');
    });

    if (!isVideo) {
      incoming.classList.add('wp-ken-burns');
    }

    allLayers.forEach((el) => {
      if (el !== incoming) {
        el.classList.remove('active');
      }
    });

    incoming.classList.add('active');
    this.activeLayer = this.activeLayer === 'a' ? 'b' : 'a';

    setTimeout(() => {
      [vidA, vidB].forEach((v) => {
        if (!v.classList.contains('active')) {
          v.pause();
        }
      });
    }, 1200);

    this.renderWallpaperGrid();
  }

  setupWallpaperInterval() {
    clearInterval(this.wpTimer);
    if (this.state.wpAutoChange && this.state.wpIntervalSec > 0) {
      this.wpTimer = setInterval(() => {
        this.pickNextWallpaper(false);
      }, this.state.wpIntervalSec * 1000);
    }
  }

  /* ================= CLOCK & DATE ================= */
  initClock() {
    const timeEl = document.getElementById('clock-time');
    const dateEl = document.getElementById('clock-date');

    const update = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      timeEl.textContent = `${hh}:${mm}`;

      const formattedDate = new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(now);
      dateEl.textContent = formattedDate;
    };

    update();
    setInterval(update, 1000);
  }

  /* ================= SEARCH BAR ================= */
  initSearch() {
    const form = document.getElementById('search-form');
    const input = document.getElementById('search-input');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;

      const isUrl = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/i.test(q) && !q.includes(' ');
      if (isUrl) {
        const target = q.startsWith('http') ? q : `https://${q}`;
        window.location.href = target;
      } else {
        window.location.href = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
      }
    });
  }

  /* ================= 10 WEBSITE SHORTCUTS ================= */
  getFaviconUrl(url) {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
    } catch {
      return '';
    }
  }

  renderShortcuts() {
    const grid = document.getElementById('shortcuts-grid');
    grid.innerHTML = '';

    const visibleShortcuts = this.state.shortcuts.slice(0, 10);
    visibleShortcuts.forEach((sc) => {
      const a = document.createElement('a');
      a.className = 'shortcut-item';
      a.href = sc.url;
      a.title = `${sc.name} (${sc.url})`;

      const iconWrap = document.createElement('div');
      iconWrap.className = 'shortcut-icon-wrap';

      const img = document.createElement('img');
      img.src = this.getFaviconUrl(sc.url);
      img.alt = sc.name;
      img.onerror = () => {
        img.style.display = 'none';
        iconWrap.textContent = sc.name.charAt(0).toUpperCase();
      };

      const label = document.createElement('span');
      label.className = 'shortcut-label';
      label.textContent = sc.name;

      iconWrap.appendChild(img);
      a.appendChild(iconWrap);
      a.appendChild(label);
      grid.appendChild(a);
    });
  }

  /* ================= THEME & VISIBILITY ================= */
  applyTheme() {
    const root = document.documentElement;
    root.style.setProperty('--accent', this.state.theme.accent);
    root.style.setProperty('--glass-blur', `${this.state.theme.blur}px`);
    root.style.setProperty('--wp-overlay-opacity', (this.state.wpDarkness / 100).toFixed(2));
    if (!this.state.wpParallaxEnabled || Number(this.state.wpParallaxStrength) <= 0) {
      this.resetParallax();
    }
  }

  applyWidgetsVisibility() {
    document.getElementById('game-card').style.display = this.state.game.enabled ? 'block' : 'none';
    this.miniGame.soundEnabled = this.state.game.sound;
    document.getElementById('game-sound-btn').textContent = this.state.game.sound ? '🔊' : '🔇';
    document.getElementById('clock-widget').style.display = this.state.clock.enabled ? 'block' : 'none';
  }

  /* ================= SETTINGS MODAL & MANAGERS ================= */
  bindSettingsUI() {
    const backdrop = document.getElementById('settings-backdrop');
    const trigger = document.getElementById('settings-trigger');
    const closeBtn = document.getElementById('settings-close');

    trigger.addEventListener('click', () => {
      this.initCharacterDownloadLinks();
      this.syncSettingsInputs();
      backdrop.classList.remove('hidden');
    });

    closeBtn.addEventListener('click', () => {
      this.capturingShortcutKey = false;
      backdrop.classList.add('hidden');
    });
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.capturingShortcutKey = false;
        backdrop.classList.add('hidden');
      }
    });

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    // Wallpaper Controls
    document.getElementById('wp-auto-toggle').addEventListener('change', (e) => {
      this.state.wpAutoChange = e.target.checked;
      this.saveState();
      this.setupWallpaperInterval();
    });

    document.getElementById('wp-interval').addEventListener('change', (e) => {
      this.state.wpIntervalSec = Math.max(0, Number(e.target.value));
      this.saveState();
      this.setupWallpaperInterval();
    });

    document.getElementById('wp-darkness').addEventListener('input', (e) => {
      this.state.wpDarkness = Number(e.target.value);
      document.getElementById('wp-darkness-val').textContent = `${this.state.wpDarkness}%`;
      this.applyTheme();
      this.saveState();
    });

    document.getElementById('wp-parallax-toggle').addEventListener('change', (e) => {
      this.state.wpParallaxEnabled = e.target.checked;
      this.applyTheme();
      this.saveState();
    });

    document.getElementById('wp-parallax-strength').addEventListener('input', (e) => {
      this.state.wpParallaxStrength = Number(e.target.value);
      document.getElementById('wp-parallax-strength-val').textContent = `${this.state.wpParallaxStrength}px`;
      this.applyTheme();
      this.saveState();
    });

    document.getElementById('wp-next-now').addEventListener('click', () => this.pickNextWallpaper(false));

    document.getElementById('wp-upload-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const newWp = {
          id: 'wp-' + Date.now(),
          type: 'image',
          value: reader.result,
          favorite: false
        };
        this.state.wallpapers.unshift(newWp);
        this.setWallpaper(newWp);
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    // Character Controls
    const updateChar = () => {
      this.saveState();
      this.character.applyConfig(this.state.character);
    };

    document.getElementById('char-enabled').addEventListener('change', (e) => {
      this.state.character.enabled = e.target.checked;
      updateChar();
    });

    document.getElementById('char-preset').addEventListener('change', (e) => {
      this.state.character.preset = e.target.value;
      updateChar();
    });

    document.getElementById('char-sprite-upload').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.state.character.customSprite = reader.result;
        this.state.character.preset = 'custom';
        document.getElementById('char-preset').value = 'custom';
        this.character.loadCustomSprite(reader.result);
        updateChar();
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('char-default-anim').addEventListener('change', (e) => {
      this.state.character.defaultAnim = e.target.value;
      updateChar();
    });

    document.getElementById('char-scale').addEventListener('input', (e) => {
      this.state.character.scale = Number(e.target.value);
      document.getElementById('char-scale-val').textContent = `${this.state.character.scale.toFixed(1)}x`;
      updateChar();
    });

    document.getElementById('char-speed').addEventListener('input', (e) => {
      this.state.character.speed = Number(e.target.value);
      document.getElementById('char-speed-val').textContent = `${this.state.character.speed.toFixed(1)}x`;
      updateChar();
    });

    document.getElementById('char-pos-y').addEventListener('input', (e) => {
      this.state.character.posY = Number(e.target.value);
      document.getElementById('char-pos-y-val').textContent = `${this.state.character.posY}%`;
      updateChar();
    });

    // Shortcut Add
    document.getElementById('sc-add-btn').addEventListener('click', () => {
      const nameInput = document.getElementById('sc-new-name');
      const urlInput = document.getElementById('sc-new-url');
      const name = nameInput.value.trim();
      let url = urlInput.value.trim();

      if (!name || !url) return;
      if (this.state.shortcuts.length >= 10) {
        alert('Maksimal 10 shortcut sudah tercapai. Hapus salah satu terlebih dahulu.');
        return;
      }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

      this.state.shortcuts.push({ name, url });
      nameInput.value = '';
      urlInput.value = '';
      this.saveState();
      this.renderShortcuts();
      this.renderShortcutsManager();
    });

    // View Background Keyboard Shortcut Capture
    document.getElementById('view-bg-key-capture').addEventListener('click', () => {
      this.capturingShortcutKey = true;
      document.getElementById('view-bg-key-label').textContent = '...tekan tombol';
    });

    // Widgets & Theme Controls
    document.getElementById('game-enabled').addEventListener('change', (e) => {
      this.state.game.enabled = e.target.checked;
      this.saveState();
      this.applyWidgetsVisibility();
    });

    document.getElementById('game-sound-setting').addEventListener('change', (e) => {
      this.state.game.sound = e.target.checked;
      this.saveState();
      this.applyWidgetsVisibility();
    });

    document.getElementById('clock-enabled').addEventListener('change', (e) => {
      this.state.clock.enabled = e.target.checked;
      this.saveState();
      this.applyWidgetsVisibility();
    });

    document.getElementById('theme-accent').addEventListener('input', (e) => {
      this.state.theme.accent = e.target.value;
      this.applyTheme();
      this.saveState();
    });

    document.getElementById('glass-blur').addEventListener('input', (e) => {
      this.state.theme.blur = Number(e.target.value);
      document.getElementById('glass-blur-val').textContent = `${this.state.theme.blur}px`;
      this.applyTheme();
      this.saveState();
    });

    document.getElementById('reset-defaults-btn').addEventListener('click', () => {
      if (!confirm('Reset semua pengaturan NOVA TAB ke default?')) return;
      this.state = structuredClone(DEFAULT_STATE);
      this.saveState();
      this.applyTheme();
      this.applyWidgetsVisibility();
      this.renderShortcuts();
      this.character.applyConfig(this.state.character);
      this.pickNextWallpaper(true);
      this.syncSettingsInputs();
    });
  }

  syncSettingsInputs() {
    document.getElementById('wp-auto-toggle').checked = this.state.wpAutoChange;
    document.getElementById('wp-interval').value = this.state.wpIntervalSec;
    document.getElementById('wp-darkness').value = this.state.wpDarkness;
    document.getElementById('wp-darkness-val').textContent = `${this.state.wpDarkness}%`;
    document.getElementById('wp-parallax-toggle').checked = this.state.wpParallaxEnabled;
    document.getElementById('wp-parallax-strength').value = this.state.wpParallaxStrength;
    document.getElementById('wp-parallax-strength-val').textContent = `${this.state.wpParallaxStrength}px`;

    document.getElementById('view-bg-key-label').textContent = this.state.viewBgKeyLabel || 'B';

    document.getElementById('char-enabled').checked = this.state.character.enabled;
    document.getElementById('char-preset').value = this.state.character.preset;
    document.getElementById('char-default-anim').value = this.state.character.defaultAnim;
    document.getElementById('char-scale').value = this.state.character.scale;
    document.getElementById('char-scale-val').textContent = `${this.state.character.scale.toFixed(1)}x`;
    document.getElementById('char-speed').value = this.state.character.speed;
    document.getElementById('char-speed-val').textContent = `${this.state.character.speed.toFixed(1)}x`;
    document.getElementById('char-pos-y').value = this.state.character.posY;
    document.getElementById('char-pos-y-val').textContent = `${this.state.character.posY}%`;

    document.getElementById('game-enabled').checked = this.state.game.enabled;
    document.getElementById('game-sound-setting').checked = this.state.game.sound;
    document.getElementById('clock-enabled').checked = this.state.clock.enabled;
    document.getElementById('theme-accent').value = this.state.theme.accent;
    document.getElementById('glass-blur').value = this.state.theme.blur;
    document.getElementById('glass-blur-val').textContent = `${this.state.theme.blur}px`;

    this.renderWallpaperGrid();
    this.renderShortcutsManager();
  }

  renderWallpaperGrid() {
    const grid = document.getElementById('wallpaper-grid');
    if (!grid) return;
    grid.innerHTML = '';

    this.state.wallpapers.forEach((wp) => {
      const card = document.createElement('div');
      card.className = `wp-thumb ${wp.id === this.state.lastWallpaperId ? 'selected' : ''}`;
      if (wp.type === 'video') {
        card.style.background = 'linear-gradient(135deg, #1e293b, #0f172a)';
      } else {
        card.style.backgroundImage = wp.type === 'image' ? `url("${wp.value}")` : wp.value;
      }

      card.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        this.setWallpaper(wp);
      });

      const actions = document.createElement('div');
      actions.className = 'wp-thumb-actions';

      const favBtn = document.createElement('button');
      favBtn.textContent = '★';
      favBtn.title = 'Favorit';
      if (wp.favorite) favBtn.classList.add('fav-active');
      favBtn.addEventListener('click', () => {
        wp.favorite = !wp.favorite;
        this.saveState();
        this.renderWallpaperGrid();
      });

      actions.appendChild(favBtn);

      if (this.state.wallpapers.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.textContent = '✕';
        delBtn.title = 'Hapus Wallpaper';
        delBtn.addEventListener('click', () => {
          this.state.wallpapers = this.state.wallpapers.filter(item => item.id !== wp.id);
          this.saveState();
          if (wp.id === this.state.lastWallpaperId) {
            this.pickNextWallpaper(false);
          } else {
            this.renderWallpaperGrid();
          }
        });
        actions.appendChild(delBtn);
      }

      card.appendChild(actions);
      grid.appendChild(card);
    });
  }

  renderShortcutsManager() {
    const list = document.getElementById('shortcuts-manager-list');
    if (!list) return;
    list.innerHTML = '';

    this.state.shortcuts.forEach((sc, idx) => {
      const row = document.createElement('div');
      row.className = 'sc-row';

      const nameIn = document.createElement('input');
      nameIn.className = 'sc-edit-name';
      nameIn.value = sc.name;
      nameIn.addEventListener('change', () => {
        sc.name = nameIn.value.trim() || sc.name;
        this.saveState();
        this.renderShortcuts();
      });

      const urlIn = document.createElement('input');
      urlIn.className = 'sc-edit-url';
      urlIn.value = sc.url;
      urlIn.addEventListener('change', () => {
        let val = urlIn.value.trim();
        if (val && !/^https?:\/\//i.test(val)) val = 'https://' + val;
        sc.url = val || sc.url;
        this.saveState();
        this.renderShortcuts();
      });

      const upBtn = document.createElement('button');
      upBtn.textContent = '↑';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        [this.state.shortcuts[idx - 1], this.state.shortcuts[idx]] = [this.state.shortcuts[idx], this.state.shortcuts[idx - 1]];
        this.saveState();
        this.renderShortcuts();
        this.renderShortcutsManager();
      });

      const downBtn = document.createElement('button');
      downBtn.textContent = '↓';
      downBtn.disabled = idx === this.state.shortcuts.length - 1;
      downBtn.addEventListener('click', () => {
        [this.state.shortcuts[idx + 1], this.state.shortcuts[idx]] = [this.state.shortcuts[idx], this.state.shortcuts[idx + 1]];
        this.saveState();
        this.renderShortcuts();
        this.renderShortcutsManager();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'del-btn';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        this.state.shortcuts.splice(idx, 1);
        this.saveState();
        this.renderShortcuts();
        this.renderShortcutsManager();
      });

      row.append(nameIn, urlIn, upBtn, downBtn, delBtn);
      list.appendChild(row);
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.novaTab = new NovaTabApp();
});