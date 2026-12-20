(() => {
'use strict';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
};
const VIDEO_EXT = ['mp4','m4v','mkv','webm','mov','avi','3gp','ogv','ts','mpg','mpeg'];
const AUDIO_EXT = ['mp3','m4a','aac','wav','flac','ogg','oga','opus','wma','amr','mka'];
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP_STEPS = [0, 15, 30, 60, 90];

const fmt = (s) => {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
const ext = (name) => (name.split('?')[0].split('.').pop() || '').toLowerCase();
const cleanName = (n) => n.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
const detectType = (name, mime = '') => {
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  const e = ext(name);
  if (AUDIO_EXT.includes(e)) return 'audio';
  if (VIDEO_EXT.includes(e)) return 'video';
  return 'video';
};

/* ---------- state ---------- */
const state = {
  items: [],
  index: -1,
  shuffle: LS.get('bmp.shuffle', false),
  repeat: LS.get('bmp.repeat', 'off'),   // off | all | one
  speed: LS.get('bmp.speed', 1),
  volume: LS.get('bmp.volume', 1),
  muted: false,
  filter: 'all',
  query: '',
  history: [],
  subsOn: true,
  sleepIdx: 0,
  sleepTimer: null,
  eq: LS.get('bmp.eq', [0, 0, 0])
};
let media = null;          // current <video> element
let seeking = false;
let lastSave = 0;
let nextId = 1;

/* Web Audio (equalizer + visualizer) */
let actx = null, srcNode = null, analyser = null, eqNodes = null, vizRaf = 0;

/* ---------- elements ---------- */
const el = {
  host: $('#host'), viz: $('#viz'), idle: $('#idle'), nowAudio: $('#nowAudio'), nowTitle: $('#nowTitle'),
  stage: $('#stage'), screen: $('#screen'), bigPlay: $('#bigPlay'), tapSeek: $('#tapSeek'),
  seek: $('#seek'), tCur: $('#tCur'), tDur: $('#tDur'),
  btnPlay: $('#btnPlay'), btnPrev: $('#btnPrev'), btnNext: $('#btnNext'), btnBack: $('#btnBack'), btnFwd: $('#btnFwd'),
  btnShuffle: $('#btnShuffle'), btnRepeat: $('#btnRepeat'), btnVol: $('#btnVol'), vol: $('#vol'),
  btnSpeed: $('#btnSpeed'), btnCC: $('#btnCC'), btnEQ: $('#btnEQ'), btnSleep: $('#btnSleep'), btnPiP: $('#btnPiP'), btnFull: $('#btnFull'),
  eqPanel: $('#eqPanel'), eqBass: $('#eqBass'), eqMid: $('#eqMid'), eqTreble: $('#eqTreble'), eqNote: $('#eqNote'),
  list: $('#list'), emptyList: $('#emptyList'), search: $('#search'), tabs: $('#tabs'), btnClear: $('#btnClear'),
  fileInput: $('#fileInput'), subInput: $('#subInput'), urlDialog: $('#urlDialog'), urlInput: $('#urlInput'), urlName: $('#urlName'),
  toast: $('#toast'), app: $('#app')
};

let toastTimer = 0;
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2400);
}

/* ---------- library ---------- */
function itemKey(it) { return it.isBlob ? `f:${it.name}:${it.size}` : `u:${it.src}`; }

function addFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  let firstNew = -1, added = 0;
  for (const f of files) {
    const type = detectType(f.name, f.type);
    const it = { id: nextId++, name: cleanName(f.name), type, src: URL.createObjectURL(f), isBlob: true, size: f.size, sub: null };
    if (state.items.some(x => itemKey(x) === itemKey(it))) { URL.revokeObjectURL(it.src); continue; }
    state.items.push(it);
    if (firstNew < 0) firstNew = state.items.length - 1;
    added++;
  }
  renderList();
  if (added) toast(`Added ${added} ${added === 1 ? 'file' : 'files'}`);
  else toast('Those files are already in your list');
  if (state.index < 0 && firstNew >= 0) play(firstNew);
}

function addUrl(url, name) {
  const it = { id: nextId++, name: name || cleanName(decodeURIComponent(url.split('?')[0].split('/').pop() || url)), type: detectType(url), src: url, isBlob: false, size: 0, sub: null };
  state.items.push(it);
  persistUrls();
  renderList();
  toast('Link added');
  if (state.index < 0) play(state.items.length - 1);
}

function persistUrls() {
  LS.set('bmp.urls', state.items.filter(i => !i.isBlob).map(i => ({ src: i.src, name: i.name, type: i.type })));
}

function removeItem(id) {
  const i = state.items.findIndex(x => x.id === id);
  if (i < 0) return;
  const wasCurrent = i === state.index;
  const it = state.items[i];
  if (it.isBlob) URL.revokeObjectURL(it.src);
  if (it.sub) URL.revokeObjectURL(it.sub);
  state.items.splice(i, 1);
  state.history = [];
  if (wasCurrent) {
    teardown();
    state.index = -1;
    if (state.items.length) play(Math.min(i, state.items.length - 1));
    else showIdle();
  } else if (i < state.index) {
    state.index--;
  }
  persistUrls();
  renderList();
}

function clearAll() {
  teardown();
  state.items.forEach(it => { if (it.isBlob) URL.revokeObjectURL(it.src); if (it.sub) URL.revokeObjectURL(it.sub); });
  state.items = []; state.index = -1; state.history = [];
  persistUrls();
  renderList(); showIdle();
}

function visibleItems() {
  const q = state.query.trim().toLowerCase();
  return state.items.filter(it => (state.filter === 'all' || it.type === state.filter) && (!q || it.name.toLowerCase().includes(q)));
}

function renderList() {
  const vis = visibleItems();
  el.list.innerHTML = '';
  for (const it of vis) {
    const li = document.createElement('li');
    li.dataset.id = it.id;
    if (state.items[state.index] === it) li.classList.add('cur');
    li.innerHTML = `<span class="kind ${it.type === 'video' ? 'v' : 'a'}">${it.type === 'video' ? 'Video' : 'Audio'}</span>
      <div class="meta"><div class="nm"></div><div class="sb"></div></div>
      <button class="rm" type="button" aria-label="Remove from list">&times;</button>`;
    li.querySelector('.nm').textContent = it.name;
    li.querySelector('.sb').textContent = it.isBlob ? sizeText(it.size) : 'Online link';
    el.list.appendChild(li);
  }
  el.emptyList.hidden = state.items.length > 0;
  el.emptyList.textContent = state.items.length ? '' : 'Your list is empty. Tap Add files to start.';
  if (state.items.length && !vis.length) { el.emptyList.hidden = false; el.emptyList.textContent = 'Nothing matches. Try another search or tab.'; }
}
const sizeText = (b) => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';

/* ---------- audio graph ---------- */
function setupGraph(m) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!actx) actx = new AC();
    srcNode = actx.createMediaElementSource(m);
    const bass = actx.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 200;
    const mid = actx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.9;
    const treble = actx.createBiquadFilter(); treble.type = 'highshelf'; treble.frequency.value = 4000;
    analyser = actx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.8;
    srcNode.connect(bass); bass.connect(mid); mid.connect(treble); treble.connect(analyser); analyser.connect(actx.destination);
    eqNodes = { bass, mid, treble };
    applyEq();
    return true;
  } catch (e) {
    srcNode = null; analyser = null; eqNodes = null;
    return false;
  }
}
function applyEq() {
  if (!eqNodes) return;
  eqNodes.bass.gain.value = state.eq[0];
  eqNodes.mid.gain.value = state.eq[1];
  eqNodes.treble.gain.value = state.eq[2];
}
function syncEqUi() {
  el.eqBass.value = state.eq[0]; el.eqMid.value = state.eq[1]; el.eqTreble.value = state.eq[2];
  [el.eqBass, el.eqMid, el.eqTreble].forEach(i => { i.nextElementSibling.textContent = `${i.value} dB`; });
}

/* ---------- visualizer ---------- */
function startViz() {
  cancelAnimationFrame(vizRaf);
  const cv = el.viz, ctx = cv.getContext('2d');
  const draw = () => {
    vizRaf = requestAnimationFrame(draw);
    const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!analyser || !media || media.paused) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    const bars = 48, gap = 3, bw = (w - gap * (bars - 1)) / bars;
    for (let i = 0; i < bars; i++) {
      const v = data[Math.floor(i * (data.length * 0.75) / bars)] / 255;
      const bh = Math.max(3, v * h * 0.55);
      ctx.fillStyle = `rgba(255,193,69,${0.35 + v * 0.65})`;
      ctx.fillRect(i * (bw + gap), h - bh - h * 0.06, bw, bh);
    }
  };
  draw();
}
function stopViz() { cancelAnimationFrame(vizRaf); const c = el.viz.getContext('2d'); c.clearRect(0, 0, el.viz.width, el.viz.height); }

/* ---------- media element ---------- */
function teardown() {
  releaseWake();
  stopViz();
  if (media) {
    try { media.pause(); } catch {}
    media.removeAttribute('src');
    try { media.load(); } catch {}
    media.remove();
  }
  try { if (srcNode) srcNode.disconnect(); } catch {}
  media = null; srcNode = null; analyser = null; eqNodes = null;
  el.host.innerHTML = '';
  el.app.classList.remove('playing');
}

function showIdle() {
  el.idle.hidden = false; el.nowAudio.hidden = true; el.viz.hidden = true; el.bigPlay.hidden = true;
  el.nowTitle.textContent = '';
  el.seek.value = 0; el.tCur.textContent = '0:00'; el.tDur.textContent = '0:00';
  updatePlayButtons();
}

function mount(it) {
  teardown();
  const m = document.createElement('video');
  m.setAttribute('playsinline', ''); m.playsInline = true;
  m.preload = 'metadata';
  m.controls = false;
  m.src = it.src;
  m.defaultPlaybackRate = state.speed; m.playbackRate = state.speed;
  m.volume = state.volume; m.muted = state.muted;
  el.host.appendChild(m);
  media = m;

  const graphOk = it.isBlob ? setupGraph(m) : false;
  el.eqNote.textContent = graphOk ? 'Equalizer is active for this file.' : 'The equalizer works on files from your phone, not online links.';

  m.addEventListener('loadedmetadata', () => {
    el.tDur.textContent = fmt(m.duration);
    m.playbackRate = state.speed;
    const saved = LS.get('bmp.pos.' + itemKey(it), 0);
    if (saved > 5 && isFinite(m.duration) && saved < m.duration - 8) {
      m.currentTime = saved;
      toast(`Resumed at ${fmt(saved)}`);
    }
  });
  m.addEventListener('timeupdate', onTime);
  m.addEventListener('durationchange', () => { el.tDur.textContent = fmt(m.duration); });
  m.addEventListener('play', () => { el.app.classList.add('playing'); updatePlayButtons(); requestWake(); if (actx && actx.state === 'suspended') actx.resume(); if (it.type === 'audio' && analyser) startViz(); });
  m.addEventListener('pause', () => { el.app.classList.remove('playing'); updatePlayButtons(); releaseWake(); saveProgress(true); });
  m.addEventListener('ended', () => { LS.set('bmp.pos.' + itemKey(it), 0); goNext(true); });
  m.addEventListener('error', () => {
    toast("Can't play this file. Its format may not be supported on this phone.");
  });

  // Idle / audio / video presentation
  el.idle.hidden = true;
  const isAudio = it.type === 'audio';
  el.nowAudio.hidden = !isAudio;
  el.viz.hidden = !(isAudio && graphOk);
  el.host.style.visibility = isAudio ? 'hidden' : 'visible';
  el.bigPlay.hidden = false;
  el.nowTitle.textContent = it.name;
  if (it.sub) addTrack(it.sub);
  updateMediaSession(it);
  renderList();
  scrollToCurrent();
}

function play(i) {
  if (i < 0 || i >= state.items.length) return;
  if (state.index >= 0 && state.index !== i) state.history.push(state.index);
  state.index = i;
  const it = state.items[i];
  mount(it);
  const p = media.play();
  if (p && p.catch) p.catch(() => { /* needs a tap or unsupported; the error handler explains */ });
}

function onTime() {
  if (!media) return;
  if (!seeking && isFinite(media.duration) && media.duration > 0) {
    el.seek.value = Math.round((media.currentTime / media.duration) * 1000);
  }
  el.tCur.textContent = fmt(media.currentTime);
  saveProgress(false);
  if ('mediaSession' in navigator && isFinite(media.duration)) {
    try { navigator.mediaSession.setPositionState({ duration: media.duration, position: Math.min(media.currentTime, media.duration), playbackRate: media.playbackRate }); } catch {}
  }
}
function saveProgress(force) {
  const now = Date.now();
  if (!media || (!force && now - lastSave < 3000)) return;
  lastSave = now;
  const it = state.items[state.index];
  if (it && isFinite(media.duration) && media.duration > 20) LS.set('bmp.pos.' + itemKey(it), media.currentTime);
}

/* ---------- transport ---------- */
function togglePlay() {
  if (!media) { if (state.items.length) play(Math.max(0, state.index)); return; }
  if (media.paused) { const p = media.play(); if (p && p.catch) p.catch(() => {}); } else media.pause();
}
function seekBy(sec) {
  if (!media) return;
  const d = isFinite(media.duration) ? media.duration : Infinity;
  media.currentTime = Math.max(0, Math.min(d, media.currentTime + sec));
}
function goNext(auto) {
  const n = state.items.length;
  if (!n) return;
  if (auto && state.repeat === 'one' && media) { media.currentTime = 0; media.play().catch(() => {}); return; }
  if (state.shuffle && n > 1) {
    let r; do { r = Math.floor(Math.random() * n); } while (r === state.index);
    play(r); return;
  }
  if (state.index + 1 < n) play(state.index + 1);
  else if (state.repeat === 'all' || !auto) play(0);
  else { if (media) media.pause(); toast('End of list'); }
}
function goPrev() {
  if (!state.items.length) return;
  if (media && media.currentTime > 3) { media.currentTime = 0; return; }
  if (state.shuffle && state.history.length) {
    const back = state.history.pop();
    state.index = -1; // so play() does not push the current track back onto history
    play(back); return;
  }
  play(state.index > 0 ? state.index - 1 : state.items.length - 1);
}

function updatePlayButtons() {
  const playing = media && !media.paused;
  el.btnPlay.textContent = playing ? 'Pause' : 'Play';
  el.btnShuffle.classList.toggle('on', state.shuffle);
  el.btnRepeat.classList.toggle('on', state.repeat !== 'off');
  el.btnRepeat.textContent = 'Repeat: ' + (state.repeat === 'one' ? 'one' : state.repeat);
  el.btnSpeed.textContent = state.speed + 'x';
  el.btnVol.textContent = state.muted || state.volume === 0 ? 'Muted' : 'Volume';
  el.btnVol.classList.toggle('on', state.muted || state.volume === 0);
  el.btnCC.classList.toggle('on', state.subsOn && !!(state.items[state.index] && state.items[state.index].sub));
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}

/* ---------- subtitles ---------- */
function srtToVtt(text) {
  return 'WEBVTT\n\n' + text.replace(/\r+/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
}
function addTrack(url) {
  if (!media) return;
  [...media.querySelectorAll('track')].forEach(t => t.remove());
  const t = document.createElement('track');
  t.kind = 'subtitles'; t.label = 'Subtitles'; t.srclang = 'en'; t.src = url; t.default = true;
  media.appendChild(t);
  t.addEventListener('load', () => { if (media && media.textTracks[0]) media.textTracks[0].mode = state.subsOn ? 'showing' : 'hidden'; });
  setTimeout(() => { if (media && media.textTracks[0]) media.textTracks[0].mode = state.subsOn ? 'showing' : 'hidden'; }, 200);
}
async function loadSubtitle(file) {
  const it = state.items[state.index];
  if (!it) { toast('Play a video first, then add subtitles'); return; }
  let text = await file.text();
  if (ext(file.name) !== 'vtt' && !text.trim().startsWith('WEBVTT')) text = srtToVtt(text);
  if (it.sub) URL.revokeObjectURL(it.sub);
  it.sub = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }));
  state.subsOn = true;
  addTrack(it.sub);
  updatePlayButtons();
  toast('Subtitles loaded');
}

/* ---------- full screen, wake lock, media session ---------- */
let wake = null;
async function requestWake() { try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch {} }
function releaseWake() { try { if (wake) wake.release(); } catch {} wake = null; }

let uiTimer = 0;
function poke() {
  el.stage.classList.remove('hide-ui');
  clearTimeout(uiTimer);
  if (el.stage.classList.contains('full') && media && !media.paused) uiTimer = setTimeout(() => el.stage.classList.add('hide-ui'), 3000);
}
function setFull(on) {
  el.stage.classList.toggle('full', on);
  el.btnFull.textContent = on ? 'Exit full screen' : 'Full screen';
  if (on) {
    history.pushState({ full: 1 }, '');
    try { if (screen.orientation && screen.orientation.lock && state.items[state.index] && state.items[state.index].type === 'video') screen.orientation.lock('landscape').catch(() => {}); } catch {}
    poke();
  } else {
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch {}
    el.stage.classList.remove('hide-ui');
  }
}
window.addEventListener('popstate', () => { if (el.stage.classList.contains('full')) setFull(false); });

function updateMediaSession(it) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: it.name, artist: 'Rich Media Player' });
    const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
    set('play', togglePlay); set('pause', togglePlay);
    set('previoustrack', goPrev); set('nexttrack', () => goNext(false));
    set('seekbackward', () => seekBy(-10)); set('seekforward', () => seekBy(10));
    set('seekto', (d) => { if (media && d.seekTime != null) media.currentTime = d.seekTime; });
  } catch {}
}

function scrollToCurrent() {
  const li = el.list.querySelector('li.cur');
  if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
}

/* ---------- events ---------- */
el.fileInput.addEventListener('change', () => { addFiles(el.fileInput.files); el.fileInput.value = ''; });
$('#btnAddUrl').addEventListener('click', () => { el.urlInput.value = ''; el.urlName.value = ''; el.urlDialog.showModal(); });
$('#urlForm').addEventListener('submit', (e) => {
  const v = e.submitter && e.submitter.value;
  if (v === 'ok' && el.urlInput.value.trim()) addUrl(el.urlInput.value.trim(), el.urlName.value.trim());
});
el.subInput.addEventListener('change', () => { if (el.subInput.files[0]) loadSubtitle(el.subInput.files[0]); el.subInput.value = ''; });

el.btnPlay.addEventListener('click', togglePlay);
el.btnNext.addEventListener('click', () => goNext(false));
el.btnPrev.addEventListener('click', goPrev);
el.btnBack.addEventListener('click', () => seekBy(-10));
el.btnFwd.addEventListener('click', () => seekBy(10));
el.btnShuffle.addEventListener('click', () => { state.shuffle = !state.shuffle; LS.set('bmp.shuffle', state.shuffle); updatePlayButtons(); toast(state.shuffle ? 'Shuffle on' : 'Shuffle off'); });
el.btnRepeat.addEventListener('click', () => { state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off'; LS.set('bmp.repeat', state.repeat); updatePlayButtons(); });

el.seek.addEventListener('input', () => {
  seeking = true;
  if (media && isFinite(media.duration)) el.tCur.textContent = fmt((el.seek.value / 1000) * media.duration);
});
el.seek.addEventListener('change', () => {
  if (media && isFinite(media.duration)) media.currentTime = (el.seek.value / 1000) * media.duration;
  seeking = false;
});

el.vol.value = state.volume;
el.vol.addEventListener('input', () => {
  state.volume = parseFloat(el.vol.value); state.muted = state.volume === 0;
  if (media) { media.volume = state.volume; media.muted = state.muted; }
  LS.set('bmp.volume', state.volume); updatePlayButtons();
});
el.btnVol.addEventListener('click', () => { state.muted = !state.muted; if (media) media.muted = state.muted; updatePlayButtons(); });

el.btnSpeed.addEventListener('click', () => {
  const i = SPEEDS.indexOf(state.speed);
  state.speed = SPEEDS[(i + 1) % SPEEDS.length];
  if (media) { media.defaultPlaybackRate = state.speed; media.playbackRate = state.speed; }
  LS.set('bmp.speed', state.speed); updatePlayButtons();
});
el.btnCC.addEventListener('click', () => {
  const it = state.items[state.index];
  if (it && it.sub) {
    state.subsOn = !state.subsOn;
    if (media && media.textTracks[0]) media.textTracks[0].mode = state.subsOn ? 'showing' : 'hidden';
    updatePlayButtons(); toast(state.subsOn ? 'Subtitles on' : 'Subtitles off');
  } else el.subInput.click();
});
el.btnCC.addEventListener('contextmenu', (e) => { e.preventDefault(); el.subInput.click(); });

el.btnEQ.addEventListener('click', () => { el.eqPanel.hidden = !el.eqPanel.hidden; el.btnEQ.classList.toggle('on', !el.eqPanel.hidden); });
[el.eqBass, el.eqMid, el.eqTreble].forEach((inp, i) => inp.addEventListener('input', () => {
  state.eq[i] = parseFloat(inp.value); inp.nextElementSibling.textContent = `${inp.value} dB`;
  LS.set('bmp.eq', state.eq); applyEq();
}));
el.eqPanel.addEventListener('click', (e) => {
  const b = e.target.closest('[data-eq]'); if (!b) return;
  state.eq = b.dataset.eq.split(',').map(Number); LS.set('bmp.eq', state.eq); syncEqUi(); applyEq();
});

el.btnSleep.addEventListener('click', () => {
  state.sleepIdx = (state.sleepIdx + 1) % SLEEP_STEPS.length;
  const mins = SLEEP_STEPS[state.sleepIdx];
  clearTimeout(state.sleepTimer);
  if (mins) {
    state.sleepTimer = setTimeout(() => { if (media) media.pause(); state.sleepIdx = 0; el.btnSleep.textContent = 'Sleep: off'; el.btnSleep.classList.remove('on'); toast('Sleep timer: paused'); }, mins * 60000);
    el.btnSleep.textContent = `Sleep: ${mins} min`; toast(`Will pause in ${mins} minutes`);
  } else el.btnSleep.textContent = 'Sleep: off';
  el.btnSleep.classList.toggle('on', !!mins);
});

el.btnPiP.addEventListener('click', async () => {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else if (media && document.pictureInPictureEnabled && state.items[state.index].type === 'video') await media.requestPictureInPicture();
    else toast('Pop-out is not available on this phone');
  } catch { toast('Pop-out is not available on this phone'); }
});
el.btnFull.addEventListener('click', () => {
  if (el.stage.classList.contains('full')) history.back(); else setFull(true);
});

// Tap / double-tap on the video area
let lastTap = 0, tapTimer = 0;
el.bigPlay.addEventListener('click', (e) => {
  const now = Date.now();
  const rect = el.bigPlay.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  if (now - lastTap < 300 && (x < 0.35 || x > 0.65)) {
    clearTimeout(tapTimer);
    const back = x < 0.35;
    seekBy(back ? -10 : 10);
    el.tapSeek.textContent = back ? '-10 s' : '+10 s';
    el.tapSeek.style.left = back ? '12%' : 'auto'; el.tapSeek.style.right = back ? 'auto' : '12%';
    el.tapSeek.hidden = false; setTimeout(() => { el.tapSeek.hidden = true; }, 600);
    lastTap = 0; return;
  }
  lastTap = now;
  tapTimer = setTimeout(() => {
    if (el.stage.classList.contains('full')) {
      if (el.stage.classList.contains('hide-ui')) poke(); else togglePlay();
    } else togglePlay();
    poke();
  }, 300);
});
el.stage.addEventListener('pointermove', poke);
el.stage.addEventListener('pointerdown', poke);

// Playlist
el.list.addEventListener('click', (e) => {
  const li = e.target.closest('li'); if (!li) return;
  const id = Number(li.dataset.id);
  if (e.target.closest('.rm')) { removeItem(id); return; }
  const i = state.items.findIndex(x => x.id === id);
  if (i === state.index && media) togglePlay(); else play(i);
});
el.tabs.addEventListener('click', (e) => {
  const t = e.target.closest('.tab'); if (!t) return;
  state.filter = t.dataset.f;
  el.tabs.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
  renderList();
});
el.search.addEventListener('input', () => { state.query = el.search.value; renderList(); });
el.btnClear.addEventListener('click', () => { if (state.items.length && confirm('Remove everything from your list?')) clearAll(); });

// Drag and drop (desktop browsers)
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

// Keyboard
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement && document.activeElement.tagName) && document.activeElement.type !== 'range') return;
  switch (e.key) {
    case ' ': e.preventDefault(); togglePlay(); break;
    case 'ArrowRight': seekBy(10); break;
    case 'ArrowLeft': seekBy(-10); break;
    case 'ArrowUp': e.preventDefault(); el.vol.value = Math.min(1, +el.vol.value + 0.05); el.vol.dispatchEvent(new Event('input')); break;
    case 'ArrowDown': e.preventDefault(); el.vol.value = Math.max(0, +el.vol.value - 0.05); el.vol.dispatchEvent(new Event('input')); break;
    case 'n': case 'N': goNext(false); break;
    case 'p': case 'P': goPrev(); break;
    case 'm': case 'M': el.btnVol.click(); break;
    case 'f': case 'F': el.btnFull.click(); break;
    case 's': case 'S': el.btnShuffle.click(); break;
    case 'Escape': if (el.stage.classList.contains('full')) history.back(); break;
  }
});

/* ---------- start ---------- */
(function init() {
  // Restore saved links (local files cannot be restored; the phone must grant them again)
  (LS.get('bmp.urls', []) || []).forEach(u => state.items.push({ id: nextId++, name: u.name, type: u.type, src: u.src, isBlob: false, size: 0, sub: null }));
  syncEqUi();
  renderList();
  showIdle();
})();
})();
