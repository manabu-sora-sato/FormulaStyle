window.addEventListener("DOMContentLoaded", function() {
  c = document.getElementById("game");
  ctx = c.getContext("2d");
  W = c.width;
  H = c.height;
  GOAL = LAP * LAPS;

  setupFloat = document.getElementById("setupFloat");
  openSetupBtn = document.getElementById("openSetupBtn");
  floatBestLabel = document.getElementById("floatBestLabel");
  floatBestVal = document.getElementById("floatBestVal");

  vSteerZone = document.getElementById("vSteerZone");
  vBrakeZone = document.getElementById("vBrakeZone");
  vAccelTurboZone = document.getElementById("vAccelTurboZone");

  try {
    var saved = localStorage.getItem("f1_circus_best_v140");
    if (saved) bestRecords = JSON.parse(saved) || {};
  } catch (e) {}

  openSetupBtn.onclick = returnToSetupScreen;

  c.addEventListener("pointerdown", function(e) {
    if (handleCanvasTap(e.clientX, e.clientY)) {
      e.preventDefault();
    }
  });

  window.addEventListener("keydown", function(e) {
    unlockAudio();
    var wasDown = !!keys[e.code];
    keys[e.code] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0) e.preventDefault();
    if (e.code === "Space" && !wasDown) {
      if (phase === "waiting") {
        startRace();
      } else if (phase === "finished" || phase === "retired") {
        returnToSetupScreen();
      }
    }
  });
  window.addEventListener("keyup", function(e) { keys[e.code] = false; });

  bindVirtualZone(vSteerZone, "steer");
  bindVirtualZone(vBrakeZone, "brake");
  bindVirtualZone(vAccelTurboZone, "accel");

  window.addEventListener("pointerup", function(e) {
    if (activePointers[e.pointerId]) {
      delete activePointers[e.pointerId];
      recomputeTouchKeys();
    }
  });
  window.addEventListener("pointercancel", function(e) {
    if (activePointers[e.pointerId]) {
      delete activePointers[e.pointerId];
      recomputeTouchKeys();
    }
  });

  courseSelect.onchange = carSelect.onchange = diffSelect.onchange = lapsSelect.onchange = carsCountSelect.onchange = weatherRandSelect.onchange = function() {
    if (phase === "waiting") initGrid();
    else syncDesc();
  };
  weatherSelect.onchange = function() {
    if (phase === "waiting") {
      initGrid();
    } else {
      handleWeatherTransition(weatherSelect.value);
    }
  };
  bgmSelect.onchange = function() {
    if (phase === "racing" && !player.finished && !player.retired) {
      startRaceBgm();
    }
  };
  bgmVolSelect.onchange = function() {
    applyBgmVolume();
  };
  startBtn.onclick = startRace;

  initGrid();
  setSetupFloatVisible(true);
  requestAnimationFrame(loop);
});

var c = null, ctx = null, W = 740, H = 900;
var ROAD = 172, LAP = 25500, LAPS = 3, TOTAL_CARS = 8, GOAL = LAP * LAPS;
var Z_SCALE = 1.68, KMH_SCALE = 15.0;
var ROAD_CENTER_X = 395;
var START_STRAIGHT_Z = 1500;
var PIT_ZONE_START = LAP - 4400, PIT_START = LAP - 3700, PIT_ENTRY_END = LAP - 2450, PIT_BOX_Z = LAP - 1800, PIT_EXIT = LAP - 400, PIT_LANE_OFFSET = 112;

var keys = {};
var touchKeys = {};
var steerHistory = [];
var bestRecords = {};
var smokes = [];
var waterSprays = [];
var gridSlots = [];
var gridCamZ = 180;
var gridIntroTimer = 0;
var resultReturnBtnRect = null;

var setupFloat = null;
var openSetupBtn = null;
var floatBestLabel = null;
var floatBestVal = null;

var ck = "mix", vk = "std", dk = "hard", wk = "clear", wRand = true, phase = "waiting", sTimer = 0, sLights = 0, prevLights = 0, t0 = 0, elapsed = 0;
var weatherCycleTimer = 0, weatherChangesCount = 0;
var prevWeatherState = "clear";
var sawHeavyRainCycle = false;
var puddles = [];
var onPuddle = false;
var puddleWarnTimer = 0;
var bText = "", bSubText = "", bTimer = 0, invTimer = 0, slip = false, chicaneWarn = false, warnSoundTimer = 0, condAlarmTimer = 0;
var isNewBest = false;
var player = {}, rivals = [];
var frameCnt = 0, fpsVal = 60, fpsLast = performance.now();

var vSteerZone = null;
var vBrakeZone = null;
var vAccelTurboZone = null;
var activePointers = {};

function handleCanvasTap(clientX, clientY) {
  if ((phase !== "finished" && phase !== "retired") || !resultReturnBtnRect) return false;
  var rect = c.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  var cx = (clientX - rect.left) * (W / rect.width);
  var cy = (clientY - rect.top) * (H / rect.height);
  var b = resultReturnBtnRect;
  if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
    returnToSetupScreen();
    return true;
  }
  return false;
}

function bindVirtualZone(el, zoneName) {
  el.addEventListener("pointerdown", function(e) {
    e.preventDefault();
    unlockAudio();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    activePointers[e.pointerId] = { zone: zoneName, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY };
    recomputeTouchKeys();
  });
  el.addEventListener("pointermove", function(e) {
    var p = activePointers[e.pointerId];
    if (!p) return;
    e.preventDefault();
    p.x = e.clientX;
    p.y = e.clientY;
    recomputeTouchKeys();
  });
  function endPointer(e) {
    if (activePointers[e.pointerId]) {
      delete activePointers[e.pointerId];
      recomputeTouchKeys();
    }
  }
  el.addEventListener("pointerup", endPointer);
  el.addEventListener("pointercancel", endPointer);
}

function isPressed(code) {
  return !!(keys[code] || touchKeys[code]);
}

function initGrid() {
  syncDesc();
  steerHistory = [];
  smokes = [];
  waterSprays = [];
  isNewBest = false;
  var cs = cars[vk], ds = diffs[dk];
  var playerColorIdx = (vk === "spd") ? 0 : (vk === "std") ? 1 : 3;
  var teamCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  teamCounts[playerColorIdx] = 1;

  var rivalCount = Math.max(1, TOTAL_CARS - 1);
  var totalGrid = rivalCount + 1;
  var gridSpacingZ = 115;
  var gridStaggerZ = 52;
  var leftColX = -56;
  var rightColX = 56;
  function getGridPosByRank(rankIdx) {
    var row = Math.floor(rankIdx / 2);
    var isRight = (rankIdx % 2 === 1);
    var reverseRow = (Math.ceil(totalGrid / 2) - 1) - row;
    var zPos = 200 + reverseRow * gridSpacingZ + (isRight ? 0 : gridStaggerZ);
    var lanePos = isRight ? rightColX : leftColX;
    return { z: zPos, lane: lanePos };
  }

  gridSlots = [];
  for (var g = 0; g < totalGrid; g++) {
    gridSlots.push(getGridPosByRank(g));
  }

  var pSlot = gridSlots[totalGrid - 1];
  player = {
    name: "YOU", isPlayer: true, z: pSlot.z, x: roadX(pSlot.z) + pSlot.lane, y: H - 165,
    speed: 0, maxSpeed: cs.maxSpd, steer: 0, body: cs.body, wing: cs.wing,
    bodyHp: 100, tire: 100, turbo: 100,
    pitMode: "none", pitStopTimer: 0, pitTotalTime: 0, pitDoneThisLap: false,
    pitTireRate: 0, pitTurboRate: 0, pitHpRate: 0, pitExitInvTimer: 0,
    lapTimes: { 1: 0 }, retired: false, retireTimer: 0, smokeTick: 0, finished: false, finishTime: 0, finishScreenY: H - 165
  };

  rivals = [];
  var teamOrder = [playerColorIdx];
  for (var t = 0; t < teamPalette.length; t++) {
    if (t !== playerColorIdx) teamOrder.push(t);
  }
  var assignedTeamIndices = [];
  for (var slot = 0; slot < rivalCount; slot++) {
    var picked = -1;
    for (var pass = 0; pass < 2; pass++) {
      for (var oi = 0; oi < teamOrder.length; oi++) {
        var cIdx = teamOrder[oi];
        if (pass === 0 && teamCounts[cIdx] === 0) { picked = cIdx; break; }
        if (pass === 1 && teamCounts[cIdx] < 2) { picked = cIdx; break; }
      }
      if (picked >= 0) break;
    }
    if (picked < 0) picked = slot % teamPalette.length;
    teamCounts[picked]++;
    assignedTeamIndices.push(picked);
  }

  var usedNameNum = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  usedNameNum[playerColorIdx] = 1;
  for (var i = 0; i < rivalCount; i++) {
    var s = rivalSpecs[i % rivalSpecs.length];
    var cIdx = assignedTeamIndices[i];
    usedNameNum[cIdx]++;
    var col = teamPalette[cIdx];
    var rSlot = gridSlots[i];
    rivals.push({
      name: col.code + "-" + usedNameNum[cIdx], isPlayer: false, z: rSlot.z, lane: rSlot.lane, tLane: rSlot.lane,
      speed: 0, maxSpeed: s.spd * ds.rMul, body: col.body, wing: col.wing,
      bodyHp: 100, tire: 100, turbo: 100, wear: s.wear, turboBoost: s.turbo,
      turboActive: false, pitMode: "none", pitStopTimer: 0, pitDoneThisLap: false,
      pitTireRate: 0, pitTurboRate: 0, pitHpRate: 0, pitExitInvTimer: 0,
      lapTimes: { 1: 0 }, invTimer: 0, retired: false, retireTimer: 0, smokeTick: 0, finished: false, finishTime: 0
    });
  }
  gridCamZ = gridSlots[0].z;
  gridIntroTimer = 0;
  elapsed = 0; sTimer = 0; sLights = 0; prevLights = 0; bText = ""; bSubText = ""; bTimer = 0; invTimer = 0; slip = false; onPuddle = false; puddleWarnTimer = 0; chicaneWarn = false; warnSoundTimer = 0; condAlarmTimer = 0; weatherCycleTimer = 24.0 + Math.random() * 12.0; weatherChangesCount = 0; prevWeatherState = wk; sawHeavyRainCycle = (wk === "heavy_rain"); puddles = [];
}

function loop(now) {
  frameCnt++;
  if (now - fpsLast >= 500) { fpsVal = Math.round(frameCnt * 1000 / (now - fpsLast)); frameCnt = 0; fpsLast = now; }
  update(1 / 60);
  draw(now);
  requestAnimationFrame(loop);
}
