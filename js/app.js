import { PLAYLIST } from "./playlist.js";

/* =========================================================
   DOM REFERENCES
   ========================================================= */
const introScreen = document.getElementById("intro-screen");
const envelopeWrapper = document.getElementById("envelope-wrapper");
const openGiftBtn = document.getElementById("open-gift-btn");
const replayIntroBtn = document.getElementById("replay-intro-btn");
const mainApp = document.getElementById("main-app");

const effectsToggleBtn = document.getElementById("toggle-effects-btn");
const effectsToggleLabel = effectsToggleBtn.querySelector(".effects-toggle-label");
const particlesCanvas = document.getElementById("particles-canvas");

const cardTiltContainer = document.getElementById("card-tilt-container");
const cardFrame = document.getElementById("card-zoom-trigger");
const cardGlare = document.getElementById("card-glare");
const cardLightbox = document.getElementById("card-lightbox");
const closeLightboxBtn = document.getElementById("close-lightbox-btn");

const audioEl = document.getElementById("audio-player");
const trackAlbumEl = document.getElementById("track-album");
const trackCounterEl = document.getElementById("track-counter");
const trackTitleEl = document.getElementById("track-title");
const trackArtistEl = document.getElementById("track-artist");
const currentTimeEl = document.getElementById("current-time");
const totalTimeEl = document.getElementById("total-time");
const seekBar = document.getElementById("seek-bar");
const playPauseBtn = document.getElementById("play-pause-btn");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const shuffleBtn = document.getElementById("shuffle-btn");
const repeatBtn = document.getElementById("repeat-btn");
const repeatBadge = document.getElementById("repeat-badge");
const muteBtn = document.getElementById("mute-btn");
const volumeBar = document.getElementById("volume-bar");
const volumePct = document.getElementById("volume-pct");
const audioStatus = document.getElementById("audio-status");

const visualizerCanvas = document.getElementById("visualizer-canvas");
const playlistListEl = document.getElementById("playlist-list");
const filterButtons = Array.from(document.querySelectorAll(".filter-pill"));

/* =========================================================
   STATE
   ========================================================= */
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let effectsEnabled = !reducedMotionQuery.matches;
let currentIndex = 0;
let activeFilter = "all";
let isShuffle = false;
let repeatMode = "all"; // "all" | "one" | "off"
let isSeeking = false;
let lastVolume = 0.85;

// Web Audio API
let audioCtx = null;
let analyser = null;
let freqData = null;
let audioGraphConnected = false;

/* =========================================================
   HELPERS
   ========================================================= */
function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getFilteredTracks() {
  if (activeFilter === "all") return PLAYLIST;
  return PLAYLIST.filter((t) => t.disc === activeFilter);
}

function updateSliderFill(slider) {
  const min = Number(slider.min || 0);
  const max = Number(slider.max || 100);
  const val = Number(slider.value || 0);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  slider.style.background = `linear-gradient(90deg, #f0c260 0%, #f0c260 ${pct}%, rgba(255, 241, 194, 0.16) ${pct}%)`;
}

/* =========================================================
   WEB AUDIO API SETUP
   ========================================================= */
function ensureAudioGraph() {
  if (audioGraphConnected) {
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    audioCtx = new AudioContextClass();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    const source = audioCtx.createMediaElementSource(audioEl);
    source.connect(analyser);
    analyser.connect(audioCtx.destination);
    audioGraphConnected = true;

    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  } catch {
    // Gracefully fall back if Web Audio cannot attach (e.g., restricted file:// origin)
    audioGraphConnected = false;
  }
}

/* =========================================================
   PLAYLIST & PLAYER LOGIC
   ========================================================= */
function renderPlaylist() {
  const tracks = getFilteredTracks();
  const fragment = document.createDocumentFragment();

  tracks.forEach((track) => {
    const globalIdx = PLAYLIST.findIndex((p) => p.id === track.id);
    const isCurrent = globalIdx === currentIndex;
    const isPlaying = isCurrent && !audioEl.paused;

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `playlist-item-btn${isCurrent ? " is-current" : ""}`;
    btn.setAttribute("aria-current", isCurrent ? "true" : "false");

    const idxSpan = document.createElement("span");
    idxSpan.className = "item-index";
    if (isCurrent) {
      const eq = document.createElement("span");
      eq.className = `mini-eq${isPlaying ? " is-playing" : ""}`;
      eq.setAttribute("aria-hidden", "true");
      eq.innerHTML = "<i></i><i></i><i></i>";
      idxSpan.appendChild(eq);
    } else {
      idxSpan.textContent = String(globalIdx + 1).padStart(2, "0");
    }

    const meta = document.createElement("span");
    meta.className = "item-meta";
    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = track.title;
    const sub = document.createElement("span");
    sub.className = "item-sub";
    sub.textContent = `${track.discLabel} · Pista ${track.trackNo}`;
    meta.append(title, sub);

    const dur = document.createElement("span");
    dur.className = "item-duration";
    dur.textContent = formatTime(track.duration);

    btn.append(idxSpan, meta, dur);
    btn.addEventListener("click", () => {
      loadTrack(globalIdx, true);
    });

    li.appendChild(btn);
    fragment.appendChild(li);
  });

  playlistListEl.replaceChildren(fragment);
}

function updateNowPlayingUI() {
  const track = PLAYLIST[currentIndex];
  trackAlbumEl.textContent = track.album;
  trackCounterEl.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${PLAYLIST.length}`;
  trackTitleEl.textContent = track.title;
  trackArtistEl.textContent = track.artist;
  totalTimeEl.textContent = formatTime(audioEl.duration || track.duration);
  renderPlaylist();
}

function loadTrack(index, autoplay = false) {
  currentIndex = ((index % PLAYLIST.length) + PLAYLIST.length) % PLAYLIST.length;
  const track = PLAYLIST[currentIndex];
  audioEl.src = track.src;
  audioEl.load();
  currentTimeEl.textContent = "0:00";
  seekBar.value = "0";
  updateSliderFill(seekBar);
  audioStatus.textContent = "";
  updateNowPlayingUI();

  if (autoplay) {
    playAudio();
  }
}

function playAudio() {
  ensureAudioGraph();
  const promise = audioEl.play();
  if (promise && typeof promise.then === "function") {
    promise
      .then(() => {
        audioStatus.textContent = "";
        syncPlayButton(true);
      })
      .catch(() => {
        syncPlayButton(false);
        audioStatus.textContent = "Pulsa reproducir para escuchar la canción.";
      });
  }
}

function syncPlayButton(playing) {
  playPauseBtn.classList.toggle("is-playing", playing);
  playPauseBtn.setAttribute("aria-label", playing ? "Pausar" : "Reproducir");
  renderPlaylist();
}

function togglePlayPause() {
  if (!audioEl.src) {
    loadTrack(currentIndex, true);
    return;
  }
  if (audioEl.paused) {
    playAudio();
  } else {
    audioEl.pause();
    syncPlayButton(false);
  }
}

function pickNextIndex(step = 1) {
  if (isShuffle && PLAYLIST.length > 1) {
    let next = currentIndex;
    while (next === currentIndex) {
      next = Math.floor(Math.random() * PLAYLIST.length);
    }
    return next;
  }
  return (currentIndex + step + PLAYLIST.length) % PLAYLIST.length;
}

function playNext() {
  loadTrack(pickNextIndex(1), true);
}

function playPrev() {
  if (audioEl.currentTime > 3) {
    audioEl.currentTime = 0;
    return;
  }
  loadTrack(pickNextIndex(-1), true);
}

/* Audio element events */
audioEl.volume = lastVolume;
updateSliderFill(volumeBar);

audioEl.addEventListener("play", () => syncPlayButton(true));
audioEl.addEventListener("pause", () => syncPlayButton(false));

audioEl.addEventListener("loadedmetadata", () => {
  totalTimeEl.textContent = formatTime(audioEl.duration || PLAYLIST[currentIndex].duration);
});

audioEl.addEventListener("timeupdate", () => {
  if (isSeeking || !Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return;
  const pct = (audioEl.currentTime / audioEl.duration) * 100;
  seekBar.value = String(pct);
  updateSliderFill(seekBar);
  currentTimeEl.textContent = formatTime(audioEl.currentTime);
});

audioEl.addEventListener("ended", () => {
  if (repeatMode === "one") {
    audioEl.currentTime = 0;
    playAudio();
    return;
  }
  if (repeatMode === "off" && currentIndex === PLAYLIST.length - 1 && !isShuffle) {
    syncPlayButton(false);
    return;
  }
  playNext();
});

audioEl.addEventListener("error", () => {
  audioStatus.textContent = "No se pudo cargar el archivo de audio.";
  syncPlayButton(false);
});

/* Control handlers */
playPauseBtn.addEventListener("click", togglePlayPause);
nextBtn.addEventListener("click", playNext);
prevBtn.addEventListener("click", playPrev);

shuffleBtn.addEventListener("click", () => {
  isShuffle = !isShuffle;
  shuffleBtn.classList.toggle("is-active", isShuffle);
  shuffleBtn.setAttribute("aria-pressed", String(isShuffle));
  shuffleBtn.title = isShuffle ? "Aleatorio: Activado" : "Aleatorio";
});

repeatBtn.addEventListener("click", () => {
  if (repeatMode === "all") {
    repeatMode = "one";
    repeatBtn.classList.add("is-active");
    repeatBadge.hidden = false;
    repeatBtn.setAttribute("aria-label", "Repetir esta canción");
    repeatBtn.title = "Repetir: Una canción";
  } else if (repeatMode === "one") {
    repeatMode = "off";
    repeatBtn.classList.remove("is-active");
    repeatBadge.hidden = true;
    repeatBtn.setAttribute("aria-label", "No repetir");
    repeatBtn.title = "Repetir: Desactivado";
  } else {
    repeatMode = "all";
    repeatBtn.classList.add("is-active");
    repeatBadge.hidden = true;
    repeatBtn.setAttribute("aria-label", "Repetir lista");
    repeatBtn.title = "Repetir: Lista";
  }
});
repeatBtn.classList.add("is-active");

seekBar.addEventListener("input", () => {
  isSeeking = true;
  updateSliderFill(seekBar);
  if (Number.isFinite(audioEl.duration)) {
    const target = (Number(seekBar.value) / 100) * audioEl.duration;
    currentTimeEl.textContent = formatTime(target);
  }
});

seekBar.addEventListener("change", () => {
  if (Number.isFinite(audioEl.duration)) {
    audioEl.currentTime = (Number(seekBar.value) / 100) * audioEl.duration;
  }
  isSeeking = false;
});

function applyVolume(v) {
  const clamped = Math.max(0, Math.min(1, v));
  audioEl.volume = clamped;
  audioEl.muted = clamped === 0;
  volumeBar.value = String(clamped);
  volumePct.textContent = `${Math.round(clamped * 100)}%`;
  muteBtn.classList.toggle("is-muted", clamped === 0);
  muteBtn.setAttribute("aria-label", clamped === 0 ? "Activar sonido" : "Silenciar");
  updateSliderFill(volumeBar);
}

volumeBar.addEventListener("input", () => {
  const val = Number(volumeBar.value);
  if (val > 0) lastVolume = val;
  applyVolume(val);
});

muteBtn.addEventListener("click", () => {
  if (audioEl.muted || audioEl.volume === 0) {
    applyVolume(lastVolume > 0 ? lastVolume : 0.85);
  } else {
    lastVolume = audioEl.volume;
    applyVolume(0);
  }
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    activeFilter = btn.dataset.filter || "all";
    filterButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
    renderPlaylist();
  });
});

// Keyboard shortcuts
document.addEventListener("keydown", (event) => {
  if (mainApp.hidden || cardLightbox.open) return;
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A") return;

  if (event.code === "Space") {
    event.preventDefault();
    togglePlayPause();
  }
});

/* =========================================================
   INTRO OVERLAY (ABRIR REGALO)
   ========================================================= */
openGiftBtn.addEventListener("click", () => {
  envelopeWrapper.classList.add("is-opening");
  ensureAudioGraph();
  if (!audioEl.src) {
    loadTrack(0, true);
  } else {
    playAudio();
  }

  const delay = reducedMotionQuery.matches ? 80 : 620;
  window.setTimeout(() => {
    introScreen.classList.add("is-leaving");
    mainApp.hidden = false;
    mainApp.classList.add("is-entering");
    resizeVisualizer();
  }, delay);
});

replayIntroBtn.addEventListener("click", () => {
  envelopeWrapper.classList.remove("is-opening");
  introScreen.classList.remove("is-leaving");
});

/* =========================================================
   LIGHTBOX DIALOG
   ========================================================= */
cardFrame.addEventListener("click", () => {
  if (typeof cardLightbox.showModal === "function") {
    cardLightbox.showModal();
  }
});

closeLightboxBtn.addEventListener("click", () => {
  cardLightbox.close();
});

cardLightbox.addEventListener("click", (event) => {
  if (event.target === cardLightbox) {
    cardLightbox.close();
  }
});

/* =========================================================
   3D CARD TILT / PARALLAX
   ========================================================= */
let targetRx = 0;
let targetRy = 0;
let currentRx = 0;
let currentRy = 0;
let targetGlareX = 50;
let targetGlareY = 50;
let glareOpacity = 0;

function updateTiltFromPoint(clientX, clientY) {
  if (!effectsEnabled) return;
  const rect = cardTiltContainer.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = (clientX - rect.left) / rect.width;
  const py = (clientY - rect.top) / rect.height;

  targetRy = (px - 0.5) * 14; // max +-7 deg
  targetRx = (0.5 - py) * 12; // max +-6 deg
  targetGlareX = px * 100;
  targetGlareY = py * 100;
  glareOpacity = 0.85;
}

cardTiltContainer.addEventListener("pointermove", (event) => {
  updateTiltFromPoint(event.clientX, event.clientY);
});

cardTiltContainer.addEventListener("pointerleave", () => {
  targetRx = 0;
  targetRy = 0;
  glareOpacity = 0;
});

cardTiltContainer.addEventListener(
  "touchmove",
  (event) => {
    const touch = event.touches?.[0];
    if (touch) updateTiltFromPoint(touch.clientX, touch.clientY);
  },
  { passive: true }
);

cardTiltContainer.addEventListener("touchend", () => {
  targetRx = 0;
  targetRy = 0;
  glareOpacity = 0;
});

window.addEventListener("deviceorientation", (event) => {
  if (!effectsEnabled || mainApp.hidden) return;
  if (event.gamma === null || event.beta === null) return;
  targetRy = Math.max(-7, Math.min(7, event.gamma * 0.28));
  targetRx = Math.max(-6, Math.min(6, (event.beta - 45) * 0.2));
});

function animateCardTilt() {
  if (effectsEnabled) {
    currentRx += (targetRx - currentRx) * 0.1;
    currentRy += (targetRy - currentRy) * 0.1;
    cardFrame.style.transform = `rotateX(${currentRx.toFixed(2)}deg) rotateY(${currentRy.toFixed(2)}deg)`;
    cardGlare.style.background = `radial-gradient(circle at ${targetGlareX}% ${targetGlareY}%, rgba(255, 244, 204, 0.45) 0%, rgba(255, 244, 204, 0) 58%)`;
    cardGlare.style.opacity = String(glareOpacity);
  } else {
    cardFrame.style.transform = "none";
    cardGlare.style.opacity = "0";
  }
  requestAnimationFrame(animateCardTilt);
}

/* =========================================================
   WEB AUDIO VISUALIZER
   ========================================================= */
const vCtx = visualizerCanvas.getContext("2d");

function resizeVisualizer() {
  const rect = visualizerCanvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (rect.width > 0 && rect.height > 0) {
    visualizerCanvas.width = Math.round(rect.width * dpr);
    visualizerCanvas.height = Math.round(rect.height * dpr);
    vCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

window.addEventListener("resize", resizeVisualizer);

let idlePhase = 0;

function drawVisualizer() {
  const rect = visualizerCanvas.getBoundingClientRect();
  const w = rect.width || visualizerCanvas.width;
  const h = rect.height || visualizerCanvas.height;

  vCtx.clearRect(0, 0, w, h);

  const barCount = 42;
  const gap = 4;
  const totalGap = gap * (barCount - 1);
  const barWidth = Math.max(2, (w - 28 - totalGap) / barCount);
  const startX = (w - (barWidth * barCount + totalGap)) / 2;

  let energySum = 0;
  let hasLiveAudio = false;

  if (analyser && freqData && !audioEl.paused && audioGraphConnected) {
    analyser.getByteFrequencyData(freqData);
    hasLiveAudio = true;
  }

  idlePhase += audioEl.paused ? 0.018 : 0.08;

  for (let i = 0; i < barCount; i++) {
    let ratio;
    if (hasLiveAudio) {
      // Mirror spectrum around the center so bass & mids dance symmetrically across all bars
      const centerDist = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
      const maxUsefulBin = Math.floor(freqData.length * 0.56);
      const bin = Math.min(maxUsefulBin, Math.floor(Math.pow(centerDist, 1.15) * maxUsefulBin));
      ratio = freqData[bin] / 255;
      energySum += ratio;
    } else if (!audioEl.paused) {
      // Gentle rhythmic fallback if Web Audio graph couldn't attach
      ratio = 0.22 + 0.38 * Math.abs(Math.sin(idlePhase + i * 0.28));
      energySum += ratio;
    } else {
      ratio = 0.08 + 0.05 * Math.sin(idlePhase + i * 0.35);
    }

    const barH = Math.max(4, Math.min(h - 14, ratio * (h - 16)));
    const x = startX + i * (barWidth + gap);
    const y = (h - barH) / 2;

    const grad = vCtx.createLinearGradient(0, y, 0, y + barH);
    grad.addColorStop(0, "#fff2c6");
    grad.addColorStop(0.5, "#f0c260");
    grad.addColorStop(1, "#b86b1a");

    vCtx.fillStyle = grad;
    vCtx.beginPath();
    if (vCtx.roundRect) {
      vCtx.roundRect(x, y, barWidth, barH, 4);
    } else {
      vCtx.rect(x, y, barWidth, barH);
    }
    vCtx.fill();
  }

  const normalizedEnergy = audioEl.paused ? 0 : Math.min(1, energySum / (barCount * 0.52));
  document.documentElement.style.setProperty("--energy", normalizedEnergy.toFixed(3));

  requestAnimationFrame(drawVisualizer);
}

/* =========================================================
   SNOW & GOLDEN SPARKLES CANVAS
   ========================================================= */
const pCtx = particlesCanvas.getContext("2d");
let particles = [];
let pWidth = window.innerWidth;
let pHeight = window.innerHeight;

function resizeParticles() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  pWidth = window.innerWidth;
  pHeight = window.innerHeight;
  particlesCanvas.width = Math.round(pWidth * dpr);
  particlesCanvas.height = Math.round(pHeight * dpr);
  pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function initParticles() {
  resizeParticles();
  const count = pWidth < 600 ? 44 : 78;
  particles = Array.from({ length: count }, (_, idx) => {
    const isGold = idx % 3 !== 0;
    return {
      x: Math.random() * pWidth,
      y: Math.random() * pHeight,
      r: isGold ? 1 + Math.random() * 2.1 : 1.1 + Math.random() * 2.3,
      vx: (Math.random() - 0.5) * 0.35,
      vy: 0.22 + Math.random() * 0.52,
      alpha: isGold ? 0.28 + Math.random() * 0.55 : 0.16 + Math.random() * 0.35,
      twinkle: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.015 + Math.random() * 0.025,
      isGold
    };
  });
}

function drawParticles() {
  pCtx.clearRect(0, 0, pWidth, pHeight);

  if (effectsEnabled) {
    for (const p of particles) {
      p.x += p.vx + Math.sin(p.twinkle) * 0.14;
      p.y += p.vy;
      p.twinkle += p.twinkleSpeed;

      if (p.y > pHeight + 10) {
        p.y = -10;
        p.x = Math.random() * pWidth;
      }
      if (p.x < -10) p.x = pWidth + 10;
      if (p.x > pWidth + 10) p.x = -10;

      const glowAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.twinkle));
      pCtx.beginPath();
      pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      pCtx.fillStyle = p.isGold
        ? `rgba(255, 224, 138, ${glowAlpha.toFixed(3)})`
        : `rgba(255, 248, 236, ${glowAlpha.toFixed(3)})`;
      pCtx.fill();
    }
  }

  requestAnimationFrame(drawParticles);
}

window.addEventListener("resize", resizeParticles);

/* Effects toggle button */
function syncEffectsToggle() {
  effectsToggleLabel.textContent = effectsEnabled ? "Pausar nieve" : "Activar nieve";
  effectsToggleBtn.setAttribute(
    "aria-label",
    effectsEnabled ? "Pausar efectos de nieve y brillo" : "Activar efectos de nieve y brillo"
  );
}

effectsToggleBtn.addEventListener("click", () => {
  effectsEnabled = !effectsEnabled;
  syncEffectsToggle();
});

reducedMotionQuery.addEventListener("change", (event) => {
  effectsEnabled = !event.matches;
  syncEffectsToggle();
});

/* =========================================================
   BOOT
   ========================================================= */
syncEffectsToggle();
loadTrack(0, false);
initParticles();
resizeVisualizer();
requestAnimationFrame(drawParticles);
requestAnimationFrame(drawVisualizer);
requestAnimationFrame(animateCardTilt);
