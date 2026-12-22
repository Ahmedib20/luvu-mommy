/* ==========================================================================
   FLOWERISBLOOMING-INSPIRED DIGITAL GIFT
   Features:
   - Sky-blue watercolor bouquet intro loader with falling petals
   - Full-screen multi-layered blooming peonies & petal shower transition
   - Interactive sealed parchment envelope opener
   - Floating "OUR SONG" vinyl pill + Cassette player powered by YouTube IFrame API
   - Add/remove/edit custom YouTube song links & shareable URL hash state
   - Yellow sticky liner note + full-screen letter modal
   - Deep plum bouquet showcase card & lightbox with falling petals
   - Smooth touch/mouse watercolor "Scratch me" photo reveal card
   - Floating hearts burst counter
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'flowerisblooming_gift_v1';

  const DEFAULT_MESSAGE = [
    "I don't think you truly realize how much you mean to me. Sometimes I look at you and wonder how one person can be so beautiful, so special, and have such a big place in my heart.",
    "You are genuinely gorgeous, and I'm not just talking about your looks. There's something about you that draws me in every single time. The way you smile, the way you talk, your eyes, your little expressions, and all those little things that make you who you are. I could admire you for hours and still find something new to fall in love with.",
    "I love you, and I want you to feel that in the way I treat you, the way I listen to you, the way I care about you, and the way I stand by you. I don't want to be someone who is only there when everything is easy. I want to be there through the good days, the difficult ones, the quiet moments, and everything in between.",
    "I want to build something real with you. Something that doesn't fade with time or change with circumstances. I want to keep discovering you, keep making memories with you, keep laughing with you, and keep falling in love with you in ways I haven't even imagined yet.",
    "And I want you to be certain about one thing: I'm not here temporarily. I'm here because I want you, because I choose you, and because I see you as someone I want beside me for the rest of my life.",
    "You have my love, my attention, my loyalty, and my heart. And no matter what life brings, I want you to know that you won't have to face it alone. I'll be right there, loving you and standing with you.",
    "I love you, beautiful. And I want to keep loving you, today, tomorrow, and for all the days that come after. \u2764\uFE0F"
  ].join('\n\n');

  const DEFAULT_STATE = {
    to: 'Mazonty',
    from: 'Ahmed',
    introTitle: 'my beloved',
    ourSong: {
      title: 'Surfaces - Come With Me',
      url: 'https://www.youtube.com/watch?v=0H5hPK5hrlI',
      videoId: '0H5hPK5hrlI'
    },
    tracks: [
      {
        id: 'track-perfect',
        title: 'Perfect',
        artist: 'Ed Sheeran',
        url: 'https://www.youtube.com/watch?v=2Vv-BfVoq4g',
        videoId: '2Vv-BfVoq4g'
      },
      {
        id: 'track-just-the-way',
        title: 'Just the Way You Are',
        artist: 'Bruno Mars',
        url: 'https://www.youtube.com/watch?v=LjhCEhWiKXk',
        videoId: 'LjhCEhWiKXk'
      }
    ],
    message: DEFAULT_MESSAGE,
    photos: [
      {
        id: 'photo-couple',
        src: 'assets/couple-photo.png',
        label: 'Us'
      }
    ],
    hearts: 0
  };

  /* ------------------------------------------------------------------------
     STATE LOADING (URL Hash > localStorage > Defaults)
     ------------------------------------------------------------------------ */
  let isSharedView = false;
  let state = loadState();
  let ytPlayer = null;
  let ytReady = false;
  let pendingPlay = null; // { kind: 'ourSong' | 'track', id, videoId, title }
  let activeAudio = null; // { kind: 'ourSong' | 'track', id, videoId, title }
  let isPlaying = false;
  let progressTimer = null;
  let introTimerIds = [];
  let toastTimeout = null;

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  function loadState() {
    // Allow explicit read-only preview query param (?view=1 or ?readonly=1)
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('view') === '1' || params.get('readonly') === '1' || params.get('shared') === '1') {
        isSharedView = true;
      }
    } catch (_) {
      // ignore URLSearchParams errors
    }

    // 1. Check URL hash for a shared gift link (always read-only for recipients)
    try {
      const hash = window.location.hash || '';
      if (hash.startsWith('#gift=')) {
        const b64 = decodeURIComponent(hash.slice(6));
        const json = decodeURIComponent(escape(atob(b64)));
        const shared = JSON.parse(json);
        if (shared && typeof shared === 'object') {
          isSharedView = true;
          const merged = cloneDefaults();
          if (shared.to) merged.to = String(shared.to);
          if (shared.from) merged.from = String(shared.from);
          if (shared.introTitle) merged.introTitle = String(shared.introTitle);
          if (shared.message) merged.message = String(shared.message);
          if (shared.ourSong && shared.ourSong.videoId) {
            merged.ourSong = {
              title: String(shared.ourSong.title || 'Our Song'),
              url: String(shared.ourSong.url || `https://www.youtube.com/watch?v=${shared.ourSong.videoId}`),
              videoId: String(shared.ourSong.videoId)
            };
          }
          if (Array.isArray(shared.tracks) && shared.tracks.length > 0) {
            merged.tracks = shared.tracks
              .filter(t => t && t.videoId)
              .map((t, i) => ({
                id: t.id || `track-${i}-${Date.now()}`,
                title: String(t.title || 'Song'),
                artist: String(t.artist || 'YouTube'),
                url: String(t.url || `https://www.youtube.com/watch?v=${t.videoId}`),
                videoId: String(t.videoId)
              }));
          }
          return merged;
        }
      }
    } catch (e) {
      console.warn('Could not parse shared gift hash:', e);
    }

    // 2. Check localStorage
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const merged = cloneDefaults();
        Object.assign(merged, parsed);
        if (!Array.isArray(merged.photos) || merged.photos.length === 0) {
          merged.photos = cloneDefaults().photos;
        }
        return merged;
      }
    } catch (e) {
      console.warn('Could not read saved state:', e);
    }

    return cloneDefaults();
  }

  function persistState() {
    if (isSharedView) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not save state (storage may be full):', e);
    }
  }

  function buildShareLink() {
    const payload = {
      ro: 1,
      to: state.to,
      from: state.from,
      introTitle: state.introTitle,
      ourSong: state.ourSong,
      tracks: state.tracks,
      message: state.message
    };
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const base = window.location.href.split('#')[0];
    return `${base}#gift=${encodeURIComponent(encoded)}`;
  }

  /* ------------------------------------------------------------------------
     YOUTUBE HELPERS & IFRAME API
     ------------------------------------------------------------------------ */
  function extractYouTubeId(input) {
    if (!input) return null;
    const raw = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
      const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
      const host = u.hostname.replace(/^www\.|^m\./, '');
      if (host === 'youtu.be') {
        const id = u.pathname.replace(/^\//, '').split('/')[0];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      if (host.includes('youtube.com')) {
        const v = u.searchParams.get('v');
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const parts = u.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'live', 'v'].includes(parts[0]) && parts[1]) {
          const id = parts[1].slice(0, 11);
          return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
        }
      }
    } catch (_) {
      // Fallback regex
    }
    const match = raw.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  // Global callback invoked by YouTube IFrame API script
  window.onYouTubeIframeAPIReady = function () {
    const startId = (state.ourSong && state.ourSong.videoId) || '0H5hPK5hrlI';
    try {
      ytPlayer = new YT.Player('yt-player', {
        height: '120',
        width: '120',
        videoId: startId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          origin: window.location.origin
        },
        events: {
          onReady: () => {
            ytReady = true;
            if (pendingPlay) {
              const target = pendingPlay;
              pendingPlay = null;
              playAudioItem(target);
            }
          },
          onStateChange: onYTStateChange,
          onError: onYTError
        }
      });
    } catch (e) {
      console.warn('YouTube player init error:', e);
    }
  };

  function onYTStateChange(event) {
    if (!window.YT) return;
    if (event.data === YT.PlayerState.PLAYING) {
      isPlaying = true;
      updateAudioUI();
      startProgressLoop();
    } else if (event.data === YT.PlayerState.PAUSED) {
      isPlaying = false;
      updateAudioUI();
      stopProgressLoop();
    } else if (event.data === YT.PlayerState.ENDED) {
      isPlaying = false;
      stopProgressLoop();
      // Auto-advance cassette playlist when a playlist track finishes
      if (activeAudio && activeAudio.kind === 'track') {
        const idx = state.tracks.findIndex(t => t.id === activeAudio.id);
        if (idx >= 0 && idx + 1 < state.tracks.length) {
          const next = state.tracks[idx + 1];
          playAudioItem({ kind: 'track', id: next.id, videoId: next.videoId, title: next.title, url: next.url });
          return;
        }
      }
      updateAudioUI();
    } else if (event.data === YT.PlayerState.BUFFERING) {
      setStatusText(`Loading: ${activeAudio ? activeAudio.title : state.ourSong.title}...`);
    }
  }

  function onYTError(event) {
    isPlaying = false;
    stopProgressLoop();
    const title = activeAudio ? activeAudio.title : state.ourSong.title;
    // Codes 101 & 150 mean video owner blocked embedding outside YouTube
    if (event && (event.data === 101 || event.data === 150)) {
      setStatusText(`Paused: ${title} (open on YouTube ↗)`);
      showToast('This video disables embeds — tap "Open on YouTube" to listen!');
    } else {
      setStatusText(`Could not stream: ${title}`);
      showToast('Tap "Open on YouTube" if playback is blocked.');
    }
    updateAudioUI();
  }

  function startProgressLoop() {
    stopProgressLoop();
    progressTimer = setInterval(() => {
      if (!ytReady || !ytPlayer || typeof ytPlayer.getCurrentTime !== 'function') return;
      const cur = ytPlayer.getCurrentTime() || 0;
      const dur = ytPlayer.getDuration() || 0;
      const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
      const fill = document.getElementById('playback-bar-fill');
      const bar = document.getElementById('playback-bar');
      const curEl = document.getElementById('time-current');
      const durEl = document.getElementById('time-duration');
      if (fill) fill.style.width = `${pct}%`;
      if (bar) bar.setAttribute('aria-valuenow', String(Math.round(pct)));
      if (curEl) curEl.textContent = formatTime(cur);
      if (durEl) durEl.textContent = formatTime(dur);
    }, 350);
  }

  function stopProgressLoop() {
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
  }

  function playAudioItem(item) {
    if (!item || !item.videoId) return;
    const isSame = activeAudio && activeAudio.id === item.id && activeAudio.videoId === item.videoId;

    if (!ytReady || !ytPlayer) {
      activeAudio = item;
      pendingPlay = item;
      isPlaying = false;
      setStatusText(`Connecting YouTube for ${item.title}...`);
      updateAudioUI();
      return;
    }

    if (isSame) {
      if (isPlaying) {
        ytPlayer.pauseVideo();
      } else {
        ytPlayer.playVideo();
      }
      return;
    }

    activeAudio = item;
    isPlaying = true;
    try {
      ytPlayer.loadVideoById({ videoId: item.videoId, startSeconds: 0 });
      ytPlayer.playVideo();
    } catch (e) {
      console.warn('loadVideoById failed:', e);
    }
    updateAudioUI();
  }

  function toggleOurSong() {
    if (!state.ourSong || !state.ourSong.videoId) return;
    playAudioItem({
      kind: 'ourSong',
      id: 'our-song',
      videoId: state.ourSong.videoId,
      title: state.ourSong.title,
      url: state.ourSong.url
    });
  }

  function setStatusText(text) {
    const el = document.getElementById('playback-status');
    if (el) el.textContent = text;
  }

  function updateAudioUI() {
    const vinylDisc = document.getElementById('vinyl-disc');
    const pillToggle = document.getElementById('our-song-toggle');
    const cassetteWrap = document.getElementById('cassette-wrap');
    const barWrap = document.getElementById('playback-bar-wrap');
    const activeLink = document.getElementById('active-yt-link');

    const ourSongIsPlaying = isPlaying && activeAudio && activeAudio.kind === 'ourSong';
    vinylDisc.classList.toggle('is-spinning', isPlaying);
    pillToggle.classList.toggle('is-playing', ourSongIsPlaying);
    pillToggle.setAttribute('aria-label', ourSongIsPlaying ? 'Pause Our Song' : 'Play Our Song');

    const trackPlaying = isPlaying && activeAudio && activeAudio.kind === 'track';
    cassetteWrap.classList.toggle('is-playing', isPlaying);

    // Update track rows
    document.querySelectorAll('.track-item').forEach(li => {
      const id = li.dataset.id;
      const isThisActive = activeAudio && activeAudio.kind === 'track' && activeAudio.id === id;
      const isThisPlaying = isThisActive && isPlaying;
      li.classList.toggle('is-active', Boolean(isThisActive));
      li.classList.toggle('is-playing', Boolean(isThisPlaying));
      const btn = li.querySelector('.track-play-btn');
      if (btn) {
        btn.setAttribute('aria-label', isThisPlaying ? `Pause ${li.dataset.title}` : `Play ${li.dataset.title}`);
        btn.innerHTML = isThisPlaying
          ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor"/><rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor"/></svg>'
          : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5L8 5.5z" fill="currentColor"/></svg>';
      }
    });

    if (activeAudio) {
      barWrap.classList.remove('is-hidden');
      activeLink.href = activeAudio.url || `https://www.youtube.com/watch?v=${activeAudio.videoId}`;
      if (isPlaying) {
        setStatusText(`Playing: ${activeAudio.title}`);
      } else {
        setStatusText(`Paused: ${activeAudio.title}`);
      }
    } else {
      barWrap.classList.add('is-hidden');
      setStatusText(state.tracks.length > 0 ? `Tap play to listen` : `Add a YouTube link to play`);
    }

    // Highlight active status if trackPlaying vs paused
    void trackPlaying;
  }

  /* ------------------------------------------------------------------------
     DOM RENDERING
     ------------------------------------------------------------------------ */
  function renderTextParagraphs(container, text) {
    container.innerHTML = '';
    const paras = String(text || '')
      .split(/\n{2,}/)
      .map(p => p.trim())
      .filter(Boolean);
    paras.forEach(p => {
      const el = document.createElement('p');
      el.textContent = p;
      container.appendChild(el);
    });
  }

  function renderAllContent() {
    const toClean = (state.to || 'My Love').trim();
    const fromClean = (state.from || 'Me').trim();

    document.title = `For ${toClean} — Flowers & Songs for You`;
    document.getElementById('intro-title').textContent = state.introTitle || 'my beloved';
    document.getElementById('our-song-title').textContent = state.ourSong.title || 'Our Song';
    document.getElementById('gift-eyebrow').textContent = `FOR ${toClean.toUpperCase()} · FROM ${fromClean.toUpperCase()}`;
    document.getElementById('liner-note-sign').textContent = `— ${fromClean}`;
    document.getElementById('letter-preview-from').textContent = `From ${fromClean}`;
    document.getElementById('letter-modal-sign').textContent = `From ${fromClean}`;
    document.getElementById('bouquet-modal-from').textContent = `FROM ${fromClean.toUpperCase()}`;

    renderTextParagraphs(document.getElementById('liner-note-body'), state.message);
    renderTextParagraphs(document.getElementById('letter-modal-body'), state.message);

    // Letter preview shows first two paragraphs softly truncated
    const previewParas = String(state.message || '').split(/\n{2,}/).filter(Boolean);
    document.getElementById('letter-preview-text').textContent = previewParas.slice(0, 2).join(' ');

    // Hearts badge
    updateHeartsBadge();

    // Render playlist & customization views
    renderTracklist();
    renderCustomizeTracklist();
    renderPhotos();
    renderCustomizePhotos();
    updateAudioUI();
  }

  function renderTracklist() {
    const list = document.getElementById('tracklist');
    list.innerHTML = '';

    state.tracks.forEach((track, index) => {
      const li = document.createElement('li');
      li.className = 'track-item';
      li.dataset.id = track.id;
      li.dataset.title = track.title;

      const num = String(index + 1).padStart(2, '0');
      li.innerHTML = `
        <span class="track-num">${num}</span>
        <div class="track-info">
          <div class="track-title-row">
            <span class="track-title"></span>
            <span class="eq-bars" aria-hidden="true"><span></span><span></span><span></span></span>
          </div>
          <p class="track-artist"></p>
        </div>
        <button type="button" class="track-play-btn" aria-label="Play song">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5L8 5.5z" fill="currentColor"/></svg>
        </button>
      `;
      li.querySelector('.track-title').textContent = track.title;
      li.querySelector('.track-artist').textContent = track.artist;

      const triggerPlay = () => {
        playAudioItem({
          kind: 'track',
          id: track.id,
          videoId: track.videoId,
          title: track.title,
          url: track.url
        });
      };

      li.querySelector('.track-info').addEventListener('click', triggerPlay);
      li.querySelector('.track-play-btn').addEventListener('click', triggerPlay);
      list.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------------
     STAGE 1 (ENVELOPE) → STAGE 2 (BLOOMING FLOWERS) → STAGE 3 (GIFT)
     ------------------------------------------------------------------------ */
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => {
      const active = s.id === id;
      s.classList.toggle('is-active', active);
      s.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
  }

  function clearIntroTimers() {
    introTimerIds.forEach(t => clearTimeout(t));
    introTimerIds = [];
  }

  function startIntroSequence() {
    clearIntroTimers();
    const bloomScreen = document.getElementById('screen-bloom');
    const pill = document.getElementById('our-song-pill');
    const envBtn = document.getElementById('envelope-btn');

    closeKeepsake();
    bloomScreen.classList.remove('is-blooming', 'is-parting');
    envBtn.classList.remove('is-opening');
    pill.classList.add('is-hidden');
    showScreen('screen-envelope');
  }

  function buildBloomFlowers() {
    const layer = document.getElementById('bloom-layer');
    const shower = document.getElementById('bloom-petal-shower');
    layer.innerHTML = '';
    shower.innerHTML = '';

    // Curated positions inspired by Screenshot 152229 (lush overlapping blooms edge-to-edge)
    const tints = [
      'none', // signature blush peony
      'brightness(1.09) saturate(0.55) hue-rotate(8deg)', // creamy ivory gardenia
      'saturate(1.45) hue-rotate(-14deg) brightness(0.92)', // deep rose pink
      'saturate(1.65) hue-rotate(-26deg) brightness(0.76)', // rich crimson accent
      'saturate(1.22) hue-rotate(12deg) brightness(1.02)' // soft coral-peach
    ];

    const shell = document.getElementById('app-shell');
    const scaleFactor = shell ? Math.max(0.82, Math.min(1.18, shell.clientWidth / 400)) : 1;

    const flowerSpecs = [
      // Center hero blooms (unfold first!)
      { x: 48, y: 46, s: 255, d: 0.10, t: 1 },
      { x: 30, y: 34, s: 225, d: 0.18, t: 0 },
      { x: 68, y: 36, s: 235, d: 0.22, t: 2 },
      { x: 62, y: 58, s: 240, d: 0.26, t: 0 },
      { x: 34, y: 60, s: 230, d: 0.30, t: 4 },
      // Second ring (fills the entire frame lushly)
      { x: 16, y: 20, s: 215, d: 0.36, t: 2 },
      { x: 84, y: 22, s: 210, d: 0.40, t: 1 },
      { x: 52, y: 18, s: 225, d: 0.44, t: 3 },
      { x: 14, y: 48, s: 210, d: 0.48, t: 0 },
      { x: 86, y: 50, s: 220, d: 0.50, t: 1 },
      { x: 20, y: 76, s: 235, d: 0.54, t: 3 },
      { x: 78, y: 76, s: 230, d: 0.56, t: 2 },
      { x: 50, y: 80, s: 250, d: 0.60, t: 2 },
      // Delicate inner overlapping blooms
      { x: 42, y: 30, s: 170, d: 0.65, t: 4 },
      { x: 64, y: 44, s: 165, d: 0.70, t: 0 },
      { x: 42, y: 66, s: 175, d: 0.72, t: 2 },
      { x: 74, y: 28, s: 160, d: 0.74, t: 3 },
      { x: 24, y: 42, s: 165, d: 0.76, t: 1 },
      // Corner canopy
      { x: 10, y: 8, s: 195, d: 0.52, t: 0 },
      { x: 92, y: 10, s: 195, d: 0.58, t: 4 },
      { x: 12, y: 92, s: 210, d: 0.66, t: 2 },
      { x: 88, y: 92, s: 215, d: 0.68, t: 0 }
    ];

    flowerSpecs.forEach((f, idx) => {
      const img = document.createElement('img');
      img.src = 'assets/peony-bloom.png';
      img.alt = '';
      img.className = 'bloom-flower';
      img.style.left = `${f.x}%`;
      img.style.top = `${f.y}%`;
      img.style.width = `${Math.round(f.s * scaleFactor)}px`;
      img.style.setProperty('--delay', `${f.d}s`);
      img.style.setProperty('--dur', `${1.15 + (idx % 4) * 0.14}s`);
      img.style.setProperty('--start-rot', `${-45 + (idx * 23) % 90}deg`);
      img.style.setProperty('--end-rot', `${-16 + (idx * 17) % 32}deg`);
      img.style.setProperty('--tint', tints[f.t]);
      img.style.setProperty('--exit-delay', `${(idx % 6) * 0.055}s`);
      img.style.setProperty('--drift-x', `${(f.x - 50) * 1.15}px`);
      img.style.setProperty('--drift-y', `${(f.y - 50) * 1.05 - 32}px`);
      layer.appendChild(img);
    });

    // Subtle floating heart mark like Screenshot 152229
    const heart = document.createElement('span');
    heart.className = 'bloom-heart-mark';
    heart.textContent = '\u2661';
    layer.appendChild(heart);

    // Watercolor petal shower drifting down
    const petalColors = ['#f6bcc9', '#fdf3e7', '#ee97a7', '#e57684', '#f8d2c6'];
    for (let i = 0; i < 28; i++) {
      const p = document.createElement('span');
      p.className = 'shower-petal';
      p.style.left = `${Math.random() * 100}%`;
      p.style.width = `${11 + Math.random() * 11}px`;
      p.style.height = `${8 + Math.random() * 8}px`;
      p.style.background = petalColors[i % petalColors.length];
      p.style.animationDuration = `${2.2 + Math.random() * 1.9}s`;
      p.style.animationDelay = `${0.15 + Math.random() * 1.5}s`;
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 140}px`);
      p.style.setProperty('--rot', `${180 + Math.random() * 360}deg`);
      shower.appendChild(p);
    }
  }

  function runBloomAnimation() {
    clearIntroTimers();
    buildBloomFlowers();
    const bloomScreen = document.getElementById('screen-bloom');
    const giftScreen = document.getElementById('screen-gift');
    const envScreen = document.getElementById('screen-envelope');
    const pill = document.getElementById('our-song-pill');

    bloomScreen.classList.remove('is-parting');
    bloomScreen.classList.add('is-active');
    bloomScreen.setAttribute('aria-hidden', 'false');
    pill.classList.remove('is-hidden');

    // Trigger CSS transitions cleanly on next frame
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bloomScreen.classList.add('is-blooming');
      });
    });

    // Swap envelope behind the full bloom and part the flowers to unveil the Songs & Note screen
    introTimerIds.push(setTimeout(() => {
      envScreen.classList.remove('is-active');
      envScreen.setAttribute('aria-hidden', 'true');
      giftScreen.classList.add('is-active');
      giftScreen.setAttribute('aria-hidden', 'false');
      bloomScreen.classList.add('is-parting');
    }, 2550));

    introTimerIds.push(setTimeout(() => {
      bloomScreen.classList.remove('is-active', 'is-blooming', 'is-parting');
      bloomScreen.setAttribute('aria-hidden', 'true');
    }, 3850));
  }

  function openEnvelope() {
    const btn = document.getElementById('envelope-btn');
    if (btn.classList.contains('is-opening')) return;
    btn.classList.add('is-opening');

    // Celebratory mini burst of hearts/petals
    spawnHeartsBurst(14, 50, 48);

    // Gentle autoplay attempt on user click (browsers allow audio on click!)
    if (!activeAudio && !isPlaying && state.ourSong && state.ourSong.videoId) {
      toggleOurSong();
    }

    // Play the animated blooming flowers right after opening the letter envelope
    introTimerIds.push(setTimeout(() => {
      runBloomAnimation();
    }, 480));
  }

  /* ------------------------------------------------------------------------
     INTERACTIVE SCRATCH-OFF PHOTO CARDS
     ------------------------------------------------------------------------ */
  function renderPhotos() {
    const grid = document.getElementById('photos-grid');
    grid.innerHTML = '';
    grid.classList.toggle('single-photo', state.photos.length === 1);

    state.photos.forEach((photo, idx) => {
      const item = document.createElement('div');
      item.className = 'scratch-card-item';
      item.innerHTML = `
        <div class="scratch-box" data-photo-id="${photo.id}">
          <img class="scratch-photo-img" src="${photo.src}" alt="${escapeAttr(photo.label || 'Our photo ' + (idx + 1))}" />
          <canvas class="scratch-canvas" aria-label="Scratch to reveal photo"></canvas>
        </div>
        <div class="scratch-meta">
          <span class="scratch-status">Scratch gently</span>
          <button type="button" class="scratch-reset-btn">Reset</button>
        </div>
      `;

      const img = item.querySelector('.scratch-photo-img');
      img.addEventListener('click', () => {
        document.getElementById('photo-modal-img').src = photo.src;
        openModal('modal-photo');
      });

      item.querySelector('.scratch-reset-btn').addEventListener('click', () => {
        const box = item.querySelector('.scratch-box');
        setupScratchCanvas(box);
      });

      grid.appendChild(item);
    });

    if (document.getElementById('modal-keepsake').classList.contains('is-open')) {
      requestAnimationFrame(initAllScratchCards);
    }
  }

  function initAllScratchCards() {
    document.querySelectorAll('.scratch-box').forEach(box => {
      const canvas = box.querySelector('.scratch-canvas');
      if (!canvas.dataset.ready) {
        setupScratchCanvas(box);
      }
    });
  }

  function paintScratchFoil(canvas, w, h) {
    const ctx = canvas.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // Dreamy pastel pink/lavender/cream watercolor foil matching Screenshot 152426
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f3dce6');
    grad.addColorStop(0.32, '#f9e5ec');
    grad.addColorStop(0.65, '#f2e8f2');
    grad.addColorStop(1, '#f7e5cc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft overlapping watercolor blush clouds
    const blobs = [
      { x: 0.22, y: 0.24, r: 0.42, c: 'rgba(241, 198, 214, 0.55)' },
      { x: 0.78, y: 0.28, r: 0.36, c: 'rgba(224, 210, 236, 0.48)' },
      { x: 0.25, y: 0.80, r: 0.40, c: 'rgba(250, 224, 178, 0.55)' },
      { x: 0.75, y: 0.74, r: 0.38, c: 'rgba(244, 196, 212, 0.52)' }
    ];
    blobs.forEach(b => {
      const rg = ctx.createRadialGradient(w * b.x, h * b.y, 0, w * b.x, h * b.y, w * b.r);
      rg.addColorStop(0, b.c);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    });

    // Subtle shimmer border stroke
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = Math.max(2, w * 0.014);
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Italic serif "Scratch me"
    ctx.fillStyle = '#385148';
    ctx.font = `italic 600 ${Math.round(w * 0.135)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Scratch me', w / 2, h * 0.49);

    // Delicate pink heart outline beneath text
    const hx = w / 2;
    const hy = h * 0.69;
    const hs = w * 0.068;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.45);
    ctx.bezierCurveTo(-hs * 1.15, -hs * 0.25, -hs * 0.65, -hs * 1.1, 0, -hs * 0.35);
    ctx.bezierCurveTo(hs * 0.65, -hs * 1.1, hs * 1.15, -hs * 0.25, 0, hs * 0.45);
    ctx.strokeStyle = '#d4667e';
    ctx.lineWidth = Math.max(1.8, w * 0.01);
    ctx.stroke();
    ctx.restore();
  }

  function setupScratchCanvas(box) {
    const canvas = box.querySelector('.scratch-canvas');
    const status = box.parentElement.querySelector('.scratch-status');
    const rect = box.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const w = Math.max(180, Math.round(rect.width));
    const h = Math.max(190, Math.round(rect.height));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.classList.remove('is-revealed');
    canvas.dataset.ready = '1';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintScratchFoil(canvas, w, h);
    if (status) status.textContent = 'Scratch gently';

    let drawing = false;
    let lastPt = null;
    let strokeCount = 0;
    let revealed = false;

    function getPos(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: e.clientX - r.left,
        y: e.clientY - r.top
      };
    }

    function scratchTo(pt) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(28, w * 0.17);
      ctx.beginPath();
      if (lastPt) {
        ctx.moveTo(lastPt.x, lastPt.y);
      } else {
        ctx.moveTo(pt.x - 0.1, pt.y - 0.1);
      }
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      lastPt = pt;
    }

    function checkReveal() {
      if (revealed) return;
      const sample = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      let total = 0;
      // Sample every 16th pixel for fast performance
      for (let i = 3; i < sample.length; i += 64) {
        total++;
        if (sample[i] < 40) cleared++;
      }
      const ratio = total > 0 ? cleared / total : 0;
      if (ratio > 0.42) {
        revealed = true;
        canvas.classList.add('is-revealed');
        if (status) status.textContent = 'Revealed \u2665';
        spawnHeartsBurst(10, 48, 72);
      } else if (ratio > 0.12 && status) {
        status.textContent = `${Math.round(ratio * 100)}% revealed`;
      }
    }

    canvas.onpointerdown = e => {
      if (revealed) return;
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      lastPt = getPos(e);
      scratchTo(lastPt);
    };

    canvas.onpointermove = e => {
      if (!drawing || revealed) return;
      scratchTo(getPos(e));
      strokeCount++;
      if (strokeCount % 10 === 0) checkReveal();
    };

    const endDraw = () => {
      if (!drawing) return;
      drawing = false;
      lastPt = null;
      checkReveal();
    };

    canvas.onpointerup = endDraw;
    canvas.onpointercancel = endDraw;
  }

  /* ------------------------------------------------------------------------
     HEARTS BURST, TOAST, & MODALS
     ------------------------------------------------------------------------ */
  function spawnHeartsBurst(count = 8, originX = 12, originY = 92) {
    const layer = document.getElementById('hearts-burst-layer');
    const glyphs = ['\u2764\uFE0F', '\uD83D\uDC97', '\uD83D\uDC95', '\uD83C\uDF38', '\uD83D\uDC96'];
    for (let i = 0; i < count; i++) {
      const h = document.createElement('span');
      h.className = 'floating-heart';
      h.textContent = glyphs[i % glyphs.length];
      h.style.left = `${originX + (Math.random() - 0.5) * 16}%`;
      h.style.top = `${originY}%`;
      h.style.fontSize = `${16 + Math.random() * 14}px`;
      h.style.animationDuration = `${1.9 + Math.random() * 1.4}s`;
      h.style.animationDelay = `${Math.random() * 0.25}s`;
      h.style.setProperty('--hx', `${(Math.random() - 0.4) * 170}px`);
      h.style.setProperty('--hy', `-${220 + Math.random() * 260}px`);
      h.style.setProperty('--hr', `${(Math.random() - 0.5) * 35}deg`);
      h.style.setProperty('--hr2', `${(Math.random() - 0.5) * 55}deg`);
      layer.appendChild(h);
      setTimeout(() => h.remove(), 3600);
    }
  }

  function updateHeartsBadge() {
    const badge = document.getElementById('heart-badge');
    if (state.hearts > 0) {
      badge.textContent = state.hearts > 99 ? '99+' : String(state.hearts);
      badge.classList.remove('is-hidden');
    } else {
      badge.classList.add('is-hidden');
    }
  }

  function openKeepsake() {
    const el = document.getElementById('modal-keepsake');
    if (!el) return;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    const scroller = document.getElementById('keepsake-scroll');
    if (scroller) scroller.scrollTop = 0;
    requestAnimationFrame(() => {
      setTimeout(initAllScratchCards, 80);
    });
  }

  function closeKeepsake() {
    const el = document.getElementById('modal-keepsake');
    if (!el) return;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  }

  function openModal(id) {
    if (id === 'modal-customize' && isSharedView) return;
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    if (id === 'modal-bouquet') {
      spawnBouquetModalPetals();
    }
    if (id === 'modal-customize') {
      populateCustomizeFields();
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  }

  function spawnBouquetModalPetals() {
    const host = document.getElementById('bouquet-modal-petals');
    host.innerHTML = '';
    const colors = ['rgba(247, 198, 214, 0.72)', 'rgba(255, 240, 232, 0.65)', 'rgba(229, 152, 174, 0.62)'];
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('span');
      p.className = 'shower-petal';
      p.style.left = `${Math.random() * 100}%`;
      p.style.width = `${10 + Math.random() * 8}px`;
      p.style.height = `${7 + Math.random() * 6}px`;
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = `${3.4 + Math.random() * 2.5}s`;
      p.style.animationDelay = `${Math.random() * 1.4}s`;
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
      p.style.setProperty('--rot', `${160 + Math.random() * 240}deg`);
      host.appendChild(p);
    }
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('is-visible');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove('is-visible'), 2900);
  }

  function escapeAttr(str) {
    return String(str).replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ------------------------------------------------------------------------
     CUSTOMIZATION DRAWER (YOUTUBE SONGS, NAMES, MESSAGE, PHOTOS)
     ------------------------------------------------------------------------ */
  function populateCustomizeFields() {
    if (isSharedView || !document.getElementById('modal-customize')) return;
    document.getElementById('our-song-url-input').value = state.ourSong.url || '';
    document.getElementById('our-song-name-input').value = state.ourSong.title || '';
    document.getElementById('edit-to').value = state.to || '';
    document.getElementById('edit-from').value = state.from || '';
    document.getElementById('edit-intro-title').value = state.introTitle || '';
    document.getElementById('edit-message').value = state.message || '';
    renderCustomizeTracklist();
    renderCustomizePhotos();
  }

  function renderCustomizeTracklist() {
    const ul = document.getElementById('cust-tracklist');
    if (!ul) return;
    ul.innerHTML = '';
    if (state.tracks.length === 0) {
      ul.innerHTML = '<li class="cust-hint">No songs yet. Paste a YouTube link above to add one.</li>';
      return;
    }
    state.tracks.forEach(track => {
      const li = document.createElement('li');
      li.className = 'cust-track-row';
      li.innerHTML = `
        <div class="cust-track-meta">
          <div class="cust-track-name"></div>
          <div class="cust-track-sub"></div>
        </div>
        <button type="button" class="cust-remove-btn" aria-label="Remove song">&times;</button>
      `;
      li.querySelector('.cust-track-name').textContent = track.title;
      li.querySelector('.cust-track-sub').textContent = `${track.artist} · yt/${track.videoId}`;
      li.querySelector('.cust-remove-btn').addEventListener('click', () => {
        if (activeAudio && activeAudio.id === track.id && ytReady && ytPlayer) {
          ytPlayer.pauseVideo();
          activeAudio = null;
          isPlaying = false;
        }
        state.tracks = state.tracks.filter(t => t.id !== track.id);
        persistState();
        renderTracklist();
        renderCustomizeTracklist();
        updateAudioUI();
        showToast('Song removed');
      });
      ul.appendChild(li);
    });
  }

  function renderCustomizePhotos() {
    const host = document.getElementById('cust-photos-list');
    if (!host) return;
    host.innerHTML = '';
    state.photos.forEach((photo, idx) => {
      const card = document.createElement('div');
      card.className = 'cust-photo-thumb';
      card.innerHTML = `<img src="${photo.src}" alt="" />`;
      if (state.photos.length > 1) {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.textContent = '\u00D7';
        rm.title = 'Remove photo';
        rm.addEventListener('click', () => {
          state.photos.splice(idx, 1);
          persistState();
          renderPhotos();
          renderCustomizePhotos();
        });
        card.appendChild(rm);
      }
      host.appendChild(card);
    });
  }

  function copyShareableLink() {
    const link = buildShareLink();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link)
        .then(() => showToast('Shareable gift link copied!'))
        .catch(() => fallbackCopy(link));
    } else {
      fallbackCopy(link);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Shareable gift link copied!');
    } catch (_) {
      showToast('Copy failed — please copy from address bar.');
    }
    ta.remove();
  }

  /* ------------------------------------------------------------------------
     AMBIENT DESKTOP BACKDROP PETALS (CANVAS)
     ------------------------------------------------------------------------ */
  function initAmbientBackdropPetals() {
    const canvas = document.getElementById('ambient-petals-canvas');
    if (!canvas || window.innerWidth <= 520) return;
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const petals = Array.from({ length: 18 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 5 + Math.random() * 8,
      vx: -0.25 + Math.random() * 0.65,
      vy: 0.35 + Math.random() * 0.55,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.015,
      alpha: 0.22 + Math.random() * 0.28,
      color: ['#f4c6d0', '#f9dce2', '#f7e4d4', '#eec0c9'][Math.floor(Math.random() * 4)]
    }));

    window.addEventListener('resize', () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    function draw() {
      ctx.clearRect(0, 0, w, h);
      petals.forEach(p => {
        p.x += p.vx + Math.sin(p.y * 0.01) * 0.22;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
        if (p.x > w + 20) p.x = -20;
        if (p.x < -20) p.x = w + 20;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  /* ------------------------------------------------------------------------
     EVENT WIRING
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Open envelope (triggers animated blooming flowers next)
    document.getElementById('envelope-btn').addEventListener('click', openEnvelope);

    // Floating "Our Song" vinyl pill controls
    document.getElementById('our-song-toggle').addEventListener('click', toggleOurSong);
    document.getElementById('pill-meta-trigger').addEventListener('click', toggleOurSong);

    // Seek bar
    const bar = document.getElementById('playback-bar');
    bar.addEventListener('click', e => {
      if (!ytReady || !ytPlayer || typeof ytPlayer.getDuration !== 'function') return;
      const dur = ytPlayer.getDuration();
      if (!dur) return;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      ytPlayer.seekTo(ratio * dur, true);
    });

    // Letter modal
    document.getElementById('open-letter-btn').addEventListener('click', () => openModal('modal-letter'));
    document.getElementById('close-letter-btn').addEventListener('click', () => closeModal('modal-letter'));

    // Bouquet modal
    const bouquetCard = document.getElementById('bouquet-card');
    bouquetCard.addEventListener('click', () => openModal('modal-bouquet'));
    bouquetCard.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openModal('modal-bouquet');
      }
    });
    document.getElementById('close-bouquet-btn').addEventListener('click', () => closeModal('modal-bouquet'));

    // Photo modal
    document.getElementById('close-photo-btn').addEventListener('click', () => closeModal('modal-photo'));

    // Keepsake overlay close buttons
    document.getElementById('close-keepsake-btn').addEventListener('click', closeKeepsake);
    document.getElementById('close-keepsake-bottom-btn').addEventListener('click', closeKeepsake);

    // Replay intro (letter → animated flowers → gift)
    document.getElementById('replay-intro-btn').addEventListener('click', () => {
      startIntroSequence();
    });

    // Floating heart FAB (bursts hearts & reveals Letter, Bouquet & Photos keepsake stack)
    document.getElementById('fab-heart').addEventListener('click', () => {
      state.hearts = (state.hearts || 0) + 1;
      persistState();
      updateHeartsBadge();
      spawnHeartsBurst(7, 14, 90);
      openKeepsake();
    });

    // Click backdrop to close modals
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    // Keyboard Escape closes open modal first, then keepsake overlay
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const openModals = document.querySelectorAll('.modal-backdrop.is-open');
        if (openModals.length > 0) {
          openModals.forEach(m => closeModal(m.id));
        } else {
          closeKeepsake();
        }
      }
    });

    // Read-only shared link: do not attach any edit/customize listeners
    if (isSharedView) return;

    // Quick add song button
    const quickAddBtn = document.getElementById('quick-add-song-btn');
    if (quickAddBtn) {
      quickAddBtn.addEventListener('click', () => {
        openModal('modal-customize');
        activateCustomizeTab('songs');
        setTimeout(() => document.getElementById('new-song-url').focus(), 200);
      });
    }

    // Footer edit/share controls
    const customizeBtn = document.getElementById('customize-btn');
    if (customizeBtn) customizeBtn.addEventListener('click', () => openModal('modal-customize'));
    const shareBtn = document.getElementById('share-gift-btn');
    if (shareBtn) shareBtn.addEventListener('click', copyShareableLink);
    const closeCustomizeX = document.getElementById('close-customize-x');
    if (closeCustomizeX) closeCustomizeX.addEventListener('click', () => closeModal('modal-customize'));
    const copyLinkBtn = document.getElementById('cust-copy-link-btn');
    if (copyLinkBtn) copyLinkBtn.addEventListener('click', copyShareableLink);

    // Customize tabs
    document.querySelectorAll('.cust-tab').forEach(tab => {
      tab.addEventListener('click', () => activateCustomizeTab(tab.dataset.tab));
    });

    // Save "Our Song" YouTube link
    document.getElementById('save-our-song-btn').addEventListener('click', () => {
      const url = document.getElementById('our-song-url-input').value.trim();
      const label = document.getElementById('our-song-name-input').value.trim();
      const feedback = document.getElementById('song-form-feedback');
      const vid = extractYouTubeId(url);
      if (!vid) {
        feedback.textContent = 'Please paste a valid YouTube link for Our Song.';
        feedback.classList.add('is-error');
        return;
      }
      state.ourSong = {
        title: label || 'Our Song',
        url: url.startsWith('http') ? url : `https://www.youtube.com/watch?v=${vid}`,
        videoId: vid
      };
      persistState();
      document.getElementById('our-song-title').textContent = state.ourSong.title;
      feedback.textContent = 'Updated floating “Our Song”!';
      feedback.classList.remove('is-error');
      showToast('Our Song updated!');
    });

    // Add song to mixtape playlist
    document.getElementById('add-song-btn').addEventListener('click', () => {
      const url = document.getElementById('new-song-url').value.trim();
      const title = document.getElementById('new-song-title').value.trim();
      const artist = document.getElementById('new-song-artist').value.trim();
      const feedback = document.getElementById('song-form-feedback');

      const vid = extractYouTubeId(url);
      if (!vid) {
        feedback.textContent = 'Please enter a valid YouTube URL (youtube.com or youtu.be).';
        feedback.classList.add('is-error');
        return;
      }
      const newTrack = {
        id: `track-${Date.now()}`,
        title: title || 'New Song',
        artist: artist || 'YouTube',
        url: url.startsWith('http') ? url : `https://www.youtube.com/watch?v=${vid}`,
        videoId: vid
      };
      state.tracks.push(newTrack);
      persistState();
      renderTracklist();
      renderCustomizeTracklist();
      updateAudioUI();
      document.getElementById('new-song-url').value = '';
      document.getElementById('new-song-title').value = '';
      document.getElementById('new-song-artist').value = '';
      feedback.textContent = `Added “${newTrack.title}” to your mixtape!`;
      feedback.classList.remove('is-error');
      showToast(`Added “${newTrack.title}”`);
    });

    // Save names & message
    document.getElementById('save-details-btn').addEventListener('click', () => {
      state.to = document.getElementById('edit-to').value.trim() || 'Mazonty';
      state.from = document.getElementById('edit-from').value.trim() || 'Ahmed';
      state.introTitle = document.getElementById('edit-intro-title').value.trim() || 'my beloved';
      state.message = document.getElementById('edit-message').value.trim() || DEFAULT_MESSAGE;
      persistState();
      renderAllContent();
      showToast('Saved your message & names!');
    });

    // Reset defaults
    document.getElementById('reset-defaults-btn').addEventListener('click', () => {
      state = cloneDefaults();
      persistState();
      renderAllContent();
      populateCustomizeFields();
      showToast('Restored default gift');
    });

    // Add custom photo upload
    document.getElementById('photo-file-input').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) {
        showToast('Please pick an image under 4 MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        state.photos.push({
          id: `photo-${Date.now()}`,
          src: String(reader.result),
          label: file.name.replace(/\.[^.]+$/, '')
        });
        persistState();
        renderPhotos();
        renderCustomizePhotos();
        showToast('Added new scratch-off photo!');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
  }

  function activateCustomizeTab(tabName) {
    document.querySelectorAll('.cust-tab').forEach(t => {
      const active = t.dataset.tab === tabName;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.cust-panel').forEach(p => {
      p.classList.toggle('is-active', p.dataset.panel === tabName);
    });
  }

  /* ------------------------------------------------------------------------
     BOOT
     ------------------------------------------------------------------------ */
  function init() {
    if (isSharedView) {
      document.documentElement.classList.add('is-shared-view');
      document.body.classList.add('is-shared-view');
      // Remove edit UI completely in shareable links so recipients cannot edit anything
      document.querySelectorAll('.edit-only').forEach(el => el.remove());
      const customizeModal = document.getElementById('modal-customize');
      if (customizeModal) customizeModal.remove();
    }
    renderAllContent();
    bindEvents();
    initAmbientBackdropPetals();
    startIntroSequence();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
