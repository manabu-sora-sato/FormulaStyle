var audioCtx = null;
var bgmTracks = [
  "sound/music001.mp3",
  "sound/music002.mp3",
  "sound/music003.mp3",
  "sound/music004.mp3",
  "sound/music005.mp3",
  "sound/music006.mp3"
];
var bgmAudio = new Audio();
bgmAudio.loop = true;
var bgmMediaSource = null;
var bgmLowShelf = null;
var bgmGainNode = null;
var bgmGraphReady = false;
var currentBgmFile = "";
var bgmFadingOut = false;
var bgmFadeTimer = 0;
var bgmFadeDuration = 1.0;
var bgmFadeStartVol = 0;
var bgmDuckFactor = 1.0;
var PIT_DUCK_TARGET = 0.68;
var PIT_LOW_CUT_MAX_DB = -14.0;

function getBgmVolume() {
  var v = parseFloat(bgmVolSelect.value);
  return isNaN(v) ? 0.50 : Math.max(0, Math.min(1, v));
}

function unlockAudio() {
  try {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  } catch (e) {}
}

function ensureBgmAudioGraph() {
  if (bgmGraphReady) return true;
  try {
    unlockAudio();
    if (!audioCtx) return false;
    bgmMediaSource = audioCtx.createMediaElementSource(bgmAudio);
    bgmLowShelf = audioCtx.createBiquadFilter();
    bgmLowShelf.type = "lowshelf";
    bgmLowShelf.frequency.value = 180;
    bgmLowShelf.gain.value = 0;
    bgmGainNode = audioCtx.createGain();
    bgmGainNode.gain.value = getBgmVolume();
    bgmMediaSource.connect(bgmLowShelf);
    bgmLowShelf.connect(bgmGainNode);
    bgmGainNode.connect(audioCtx.destination);
    bgmGraphReady = true;
    return true;
  } catch (e) {
    return false;
  }
}

function applyBgmLevels(overrideGain) {
  var baseVol = getBgmVolume();
  var gVal = (typeof overrideGain === "number") ? overrideGain : Math.max(0, Math.min(1, baseVol * bgmDuckFactor));
  if (bgmGraphReady && bgmGainNode && audioCtx) {
    try {
      bgmAudio.volume = 1.0;
      bgmGainNode.gain.setTargetAtTime(gVal, audioCtx.currentTime, 0.03);
      var pitAmt = Math.max(0, Math.min(1, (1.0 - bgmDuckFactor) / (1.0 - PIT_DUCK_TARGET)));
      if (bgmLowShelf) {
        bgmLowShelf.gain.setTargetAtTime(PIT_LOW_CUT_MAX_DB * pitAmt, audioCtx.currentTime, 0.04);
      }
      return;
    } catch (e) {}
  }
  try {
    bgmAudio.volume = gVal;
  } catch (e) {}
}

function applyBgmVolume() {
  if (bgmFadingOut) return;
  applyBgmLevels();
}

function resetBgmState() {
  bgmFadingOut = false;
  bgmFadeTimer = 0;
  bgmDuckFactor = 1.0;
  if (bgmGraphReady && bgmLowShelf && audioCtx) {
    try { bgmLowShelf.gain.setValueAtTime(0, audioCtx.currentTime); } catch (e) {}
  }
  try {
    bgmAudio.pause();
    bgmAudio.currentTime = 0;
    bgmAudio.removeAttribute("src");
    bgmAudio.load();
  } catch (e) {}
  currentBgmFile = "";
}

function pickBgmFile() {
  var sel = bgmSelect.value || "__random__";
  if (sel === "none") return "";
  if (sel === "__random__") {
    var pool = bgmTracks.filter(function(f) { return f !== currentBgmFile; });
    if (pool.length === 0) pool = bgmTracks;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return sel;
}

function startRaceBgm() {
  resetBgmState();
  var targetFile = pickBgmFile();
  if (!targetFile) return;
  currentBgmFile = targetFile;
  bgmAudio.src = targetFile;
  bgmAudio.currentTime = 0;
  bgmDuckFactor = 1.0;
  ensureBgmAudioGraph();
  applyBgmLevels(getBgmVolume());
  try {
    var p = bgmAudio.play();
    if (p && typeof p.catch === "function") p.catch(function() {});
  } catch (e) {}
}

function beginBgmFadeOut() {
  if (bgmFadingOut) return;
  try {
    if (bgmAudio.paused) {
      resetBgmState();
      return;
    }
    bgmFadingOut = true;
    bgmFadeTimer = 0;
    bgmFadeStartVol = Math.max(0.01, getBgmVolume() * bgmDuckFactor);
  } catch (e) {
    resetBgmState();
  }
}

function updateBgmFade(dt) {
  if (bgmFadingOut) {
    bgmFadeTimer += dt;
    var prog = Math.min(1, bgmFadeTimer / bgmFadeDuration);
    applyBgmLevels(Math.max(0, bgmFadeStartVol * (1 - prog)));
    if (prog >= 1) {
      resetBgmState();
    }
    return;
  }
  var isInPit = (phase === "racing" && !player.finished && !player.retired && player.pitMode !== "none");
  var targetDuck = isInPit ? PIT_DUCK_TARGET : 1.0;
  var fadeStep = dt / 0.55;
  if (bgmDuckFactor > targetDuck) {
    bgmDuckFactor = Math.max(targetDuck, bgmDuckFactor - fadeStep);
    applyBgmLevels();
  } else if (bgmDuckFactor < targetDuck) {
    bgmDuckFactor = Math.min(targetDuck, bgmDuckFactor + fadeStep);
    applyBgmLevels();
  }
}

function playTone(freq, dur, type, vol, slideFreq) {
  if (soundSelect.value !== "on") return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (slideFreq) osc.frequency.exponentialRampToValueAtTime(slideFreq, now + dur);
    gain.gain.setValueAtTime(vol || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur);
  } catch (e) {}
}

function playFinalLapBell() {
  var notes = [
    { f: 880, d: 0.11, t: 0, v: 0.085 },
    { f: 880, d: 0.11, t: 150, v: 0.085 },
    { f: 1046, d: 0.12, t: 300, v: 0.095 },
    { f: 1318, d: 0.26, t: 460, v: 0.105 }
  ];
  for (var i = 0; i < notes.length; i++) {
    (function(n) {
      setTimeout(function() { playTone(n.f, n.d, "triangle", n.v); }, n.t);
    })(notes[i]);
  }
}
