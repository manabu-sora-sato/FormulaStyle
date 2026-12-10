function getBestKey() {
  return ck + "__" + dk + "__" + LAPS;
}

function refreshBestDisplay() {
  var key = getBestKey();
  var condTxt = courses[ck].name + " / " + diffs[dk].label + " / " + LAPS + "周";
  var timeTxt = (typeof bestRecords[key] === "number") ? (bestRecords[key].toFixed(2) + " 秒") : "--.-- 秒";
  bestCondLabel.textContent = condTxt;
  bestTimeVal.textContent = timeTxt;
  floatBestLabel.textContent = "最速記録 (" + diffs[dk].label + " / " + LAPS + "周)";
  floatBestVal.textContent = timeTxt;
}

function recordBestIfNeeded(sec) {
  var key = getBestKey();
  if (typeof bestRecords[key] !== "number" || sec < bestRecords[key]) {
    bestRecords[key] = sec;
    isNewBest = true;
    try { localStorage.setItem("f1_circus_best_v140", JSON.stringify(bestRecords)); } catch (e) {}
  } else {
    isNewBest = false;
  }
  refreshBestDisplay();
}

function applyConditionStyle(el, val, now) {
  el.classList.remove("blinkRed");
  if (val >= 80) {
    el.style.color = "#e6edf3";
  } else if (val >= 50) {
    el.style.color = "#79c0ff";
  } else if (val >= 30) {
    el.style.color = "#f2cc60";
  } else {
    el.classList.add("blinkRed");
    el.style.color = (Math.floor(now / 220) % 2 === 0) ? "#ff7b72" : "#f85149";
  }
}

function buildLapGapSummary(passedLapNum) {
  var all = [player].concat(rivals).sort(function(a, b) {
    if (a.retired && !b.retired) return 1;
    if (!a.retired && b.retired) return -1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.z - a.z;
  });
  var rkIdx = all.findIndex(function(x) { return x.isPlayer; });
  var rk = rkIdx + 1;
  var parts = [rk + "位/" + all.length + "台"];
  if (rkIdx > 0) {
    var ahead = all[rkIdx - 1];
    if (ahead.retired) {
      parts.push("前:なし");
    } else if (ahead.lapTimes && ahead.lapTimes[passedLapNum] !== undefined) {
      var gapAhead = Math.max(0.01, elapsed - ahead.lapTimes[passedLapNum]);
      parts.push("前差 -" + gapAhead.toFixed(2) + "s");
    } else {
      var estAhead = Math.max(0.05, (ahead.z - player.z) / (Math.max(10, player.speed) * Z_SCALE * 60));
      parts.push("前差 -" + estAhead.toFixed(2) + "s");
    }
  } else {
    parts.push("TOP走行");
  }
  if (rkIdx < all.length - 1 && !all[rkIdx + 1].retired) {
    var behind = all[rkIdx + 1];
    var estBehind = Math.max(0.05, (player.z - behind.z) / (Math.max(10, behind.speed) * Z_SCALE * 60));
    parts.push("後差 +" + estBehind.toFixed(2) + "s");
  }
  return parts.join(" | ");
}

function syncDesc() {
  ck = courseSelect.value;
  vk = carSelect.value;
  dk = diffSelect.value;
  wk = weatherSelect.value;
  wRand = (weatherRandSelect.value === "on");
  LAPS = parseInt(lapsSelect.value, 10) || 5;
  TOTAL_CARS = parseInt(carsCountSelect.value, 10) || 12;
  GOAL = LAP * LAPS;
  var wLabel = weatherDefs[wk] ? weatherDefs[wk].label : "晴天";
  var rLabel = wRand ? "変化ON" : "固定";
  specDesc.textContent = cars[vk].desc + " / " + courses[ck].name + " / 天候:" + wLabel + "(" + rLabel + ") / " + LAPS + "周 / " + TOTAL_CARS + "台";
  refreshBestDisplay();
}

function setSetupFloatVisible(show) {
  if (show) setupFloat.classList.remove("hidden");
  else setupFloat.classList.add("hidden");
}

function returnToSetupScreen() {
  unlockAudio();
  phase = "waiting";
  resultReturnBtnRect = null;
  initGrid();
  setSetupFloatVisible(true);
  playTone(520, 0.08, "triangle", 0.06);
}

function startRace() {
  unlockAudio();
  resetBgmState();
  resultReturnBtnRect = null;
  initGrid();
  phase = "grid_intro";
  gridCamZ = gridSlots.length > 0 ? gridSlots[0].z : player.z;
  gridIntroTimer = 0;
  setSetupFloatVisible(false);
  openSetupBtn.textContent = "設定変更 / 最初からやり直す";
  playTone(440, 0.08, "square", 0.05);
}

function updateVirtualPadVisuals() {
  vSteerZone.classList.toggle("activeL", !!touchKeys.ArrowLeft);
  vSteerZone.classList.toggle("activeR", !!touchKeys.ArrowRight);
  vBrakeZone.classList.toggle("active", !!touchKeys.ArrowDown);
  vAccelTurboZone.classList.toggle("accelOn", !!touchKeys.ArrowUp && !touchKeys.Space);
  vAccelTurboZone.classList.toggle("turboOn", !!touchKeys.Space);
}

function recomputeTouchKeys() {
  var next = {};
  var brakeHeld = false;
  var ids = Object.keys(activePointers);
  for (var i = 0; i < ids.length; i++) {
    var p = activePointers[ids[i]];
    if (p.zone === "steer") {
      var rect = vSteerZone.getBoundingClientRect();
      var cx = rect.left + rect.width * 0.5;
      var dead = rect.width * 0.06;
      var dx = p.x - cx;
      if (dx < -dead) next.ArrowLeft = true;
      else if (dx > dead) next.ArrowRight = true;
    } else if (p.zone === "brake") {
      brakeHeld = true;
    } else if (p.zone === "accel") {
      var dy = p.startY - p.y;
      next.ArrowUp = true;
      if (dy > 22) next.Space = true;
    }
  }
  if (brakeHeld) {
    next.ArrowDown = true;
    delete next.ArrowUp;
    delete next.Space;
  }
  touchKeys = next;
  updateVirtualPadVisuals();
}

function drawLeftDistanceGauge() {
  var gx = 22, gyTop = 215, gyBot = 855, gh = gyBot - gyTop, gw = 14;
  ctx.save();
  ctx.fillStyle = "rgba(13,17,23,0.88)";
  ctx.fillRect(10, gyTop - 28, 70, gh + 52);
  ctx.strokeStyle = "#444c56"; ctx.lineWidth = 1.5;
  ctx.strokeRect(10, gyTop - 28, 70, gh + 52);

  ctx.textAlign = "center";
  ctx.font = "bold 11px sans-serif";
  ctx.fillStyle = "#f2cc60";
  ctx.fillText("GOAL", 45, gyTop - 12);

  for (var l = 1; l < LAPS; l++) {
    var ly = gyBot - (l / LAPS) * gh;
    ctx.strokeStyle = "rgba(230,237,243,0.35)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx - 3, ly); ctx.lineTo(gx + gw + 3, ly); ctx.stroke();
  }

  ctx.fillStyle = "#21262d";
  ctx.fillRect(gx, gyTop, gw, gh);
  var pProg = Math.max(0, Math.min(1, player.z / GOAL));
  var pFillH = pProg * gh;
  ctx.fillStyle = "rgba(56,139,253,0.55)";
  ctx.fillRect(gx, gyBot - pFillH, gw, pFillH);
  ctx.strokeStyle = "#8b949e"; ctx.lineWidth = 1;
  ctx.strokeRect(gx, gyTop, gw, gh);

  for (var i = 0; i < rivals.length; i++) {
    var r = rivals[i];
    if (r.retired) continue;
    var rProg = Math.max(0, Math.min(1, r.z / GOAL));
    var ry = gyBot - rProg * gh;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = r.body;
    ctx.fillRect(gx + gw + 4, ry - 3, 9, 6);
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 0.8;
    ctx.strokeRect(gx + gw + 4, ry - 3, 9, 6);
  }
  ctx.globalAlpha = 1;

  var py = gyBot - pProg * gh;
  ctx.fillStyle = "#79c0ff";
  ctx.beginPath();
  ctx.moveTo(gx - 7, py);
  ctx.lineTo(gx + 1, py - 5);
  ctx.lineTo(gx + 1, py + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(gx - 1, py - 3.5, gw + 2, 7);

  var remM = Math.max(0, Math.round((GOAL - player.z) / 8.5));
  ctx.fillStyle = "#e6edf3";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText("残" + remM + "m", 45, gyBot + 15);
  ctx.restore();
}

function drawHudRank(all, rk) {
  var idx = rk - 1, s = Math.max(0, idx - 1), e = Math.min(all.length - 1, idx + 1);
  if (s === 0) e = Math.min(all.length - 1, 2);
  if (e === all.length - 1) s = Math.max(0, all.length - 3);
  var rows = e - s + 1, bh = 30 + rows * 26;
  ctx.fillStyle = "rgba(13,17,23,0.86)"; ctx.fillRect(10, 12, 216, bh);
  ctx.strokeStyle = "#444c56"; ctx.lineWidth = 1.5; ctx.strokeRect(10, 12, 216, bh);
  ctx.textAlign = "left"; ctx.font = "bold 12px sans-serif"; ctx.fillStyle = "#8b949e";
  ctx.fillText("POS " + rk + "/" + all.length + "  (前後マシン)", 20, 30);
  for (var i = s; i <= e; i++) {
    var item = all[i], ry = 52 + (i - s) * 26, isMe = item.isPlayer;
    if (isMe) { ctx.fillStyle = "rgba(31,111,235,0.35)"; ctx.fillRect(14, ry - 15, 208, 21); }
    ctx.fillStyle = item.body; ctx.fillRect(20, ry - 10, 10, 10);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(20, ry - 10, 10, 10);
    ctx.font = isMe ? "bold 13px sans-serif" : "13px sans-serif";
    ctx.fillStyle = isMe ? "#79c0ff" : (item.retired ? "#8b949e" : "#e6edf3");
    ctx.fillText((i + 1) + "位 " + item.name, 36, ry);
    ctx.textAlign = "right";
    if (isMe) {
      var curLap = Math.min(LAPS, Math.floor(item.z / LAP) + 1);
      ctx.fillStyle = "#f2cc60";
      ctx.fillText(curLap + "/" + LAPS + "周", 216, ry);
    } else if (item.retired) {
      ctx.fillStyle = "#f85149"; ctx.fillText("OUT", 216, ry);
    } else if (item.finished) {
      ctx.fillStyle = "#7ee787"; ctx.fillText("GOAL", 216, ry);
    } else {
      var dm = Math.round((item.z - player.z) / 8.5);
      ctx.fillStyle = dm > 0 ? "#ff7b72" : "#7ee787";
      ctx.fillText((dm > 0 ? "+" + dm : dm) + "m", 216, ry);
    }
    ctx.textAlign = "left";
  }
}

function drawChicaneWarning(now) {
  var blink = Math.floor(now / 160) % 2 === 0;
  ctx.save();
  ctx.fillStyle = blink ? "rgba(210,153,34,0.92)" : "rgba(248,81,73,0.92)";
  ctx.fillRect(ROAD_CENTER_X - 125, 14, 250, 42);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  ctx.strokeRect(ROAD_CENTER_X - 125, 14, 250, 42);
  ctx.fillStyle = "#111418";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("！  急シケイン注意  ！", ROAD_CENTER_X, 42);
  ctx.restore();
}

function drawResultReturnButton(x, y, w, h) {
  resultReturnBtnRect = { x: x, y: y, w: w, h: h };
  ctx.fillStyle = "#1f6feb";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#79c0ff";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("レース設定画面に戻る（Spaceでも戻る）", x + w / 2, y + h * 0.64);
}

function drawGridBracket(cx, cy, w, h, col) {
  var leg = Math.min(12, h * 0.32);
  ctx.save();
  ctx.strokeStyle = col || "rgba(255,255,255,0.88)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy - h / 2 + leg);
  ctx.lineTo(cx - w / 2, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy - h / 2 + leg);
  ctx.stroke();
  ctx.restore();
}

function drawWaterSprays(camZ) {
  if (waterSprays.length === 0) return;
  ctx.save();
  for (var i = 0; i < waterSprays.length; i++) {
    var sp = waterSprays[i];
    var relZ = getTrackRelZ(sp.z, camZ);
    var sy = player.y - relZ;
    if (sy < -60 || sy > H + 60) continue;
    var t = sp.life / sp.maxLife;
    var alpha = (1 - t) * (sp.heavy ? 0.58 : 0.42);
    ctx.fillStyle = "rgba(215,235,255," + alpha.toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(sp.x, sy, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStartingGridMarkers(camZ) {
  var baseLap = Math.floor(camZ / LAP) * LAP;
  for (var lapShift = -LAP; lapShift <= LAP; lapShift += LAP) {
    var lapOrigin = baseLap + lapShift;
    if (lapOrigin < 0 || lapOrigin >= GOAL) continue;
    for (var i = 0; i < gridSlots.length; i++) {
      var slot = gridSlots[i];
      var gz = lapOrigin + slot.z;
      var sy = player.y - (gz - camZ);
      if (sy > -80 && sy < H + 80) {
        var gx = roadX(gz) + slot.lane;
        drawGridBracket(gx, sy, 52, 70, "rgba(240,246,252,0.88)");
        if (lapOrigin === 0 && (phase === "grid_intro" || phase === "signal" || phase === "waiting")) {
          ctx.save();
          ctx.fillStyle = "rgba(240,246,252,0.72)";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("P" + (i + 1), gx, sy + 46);
          ctx.restore();
        }
      }
    }
  }
}

function draw(now) {
  var crs = courses[ck], cs = cars[vk], wInfo = weatherDefs[wk] || weatherDefs.clear;
  ctx.fillStyle = getActiveGrassColor(crs); ctx.fillRect(0, 0, W, H);
  var camZ = (phase === "grid_intro") ? gridCamZ : (player.finished ? GOAL : player.z);
  var step = 14;
  for (var y = H; y >= -step; y -= step) {
    var wz = camZ + (player.y - y), cx = roadX(wz), st = Math.floor(wz / 64) % 2 === 0, lm = ((wz % LAP) + LAP) % LAP;
    if (lm >= PIT_ZONE_START) {
      ctx.fillStyle = "#22272e";
      ctx.fillRect(90, y, W - 90, step + 1);
      ctx.fillStyle = st ? "#8b949e" : "#484f58";
      ctx.fillRect(cx - ROAD - 22, y, 8, step + 1);
    }
    var pGeo = getPitGeometry(wz, lm);
    if (pGeo !== null) {
      ctx.fillStyle = st ? "#f2cc60" : "#484f58";
      ctx.fillRect(pGeo.cx - pGeo.halfW, y, pGeo.halfW * 2, step + 1);
      ctx.fillStyle = crs.road;
      ctx.fillRect(pGeo.cx - pGeo.halfW + 7, y, (pGeo.halfW - 7) * 2, step + 1);
      if (Math.abs(lm - PIT_BOX_Z) < 70) {
        ctx.fillStyle = "rgba(63,185,80,0.5)";
        ctx.fillRect(pGeo.cx - 32, y, 64, step + 1);
      }
    }
    var sharp = (ck === "chicane" && Math.abs(roadX(wz + 120) - cx) > 32);
    ctx.fillStyle = sharp ? (st ? "#f2cc60" : "#16191e") : (st ? "#da3633" : "#e6edf3");
    ctx.fillRect(cx - ROAD - 15, y, (ROAD + 15) * 2, step + 1);
    ctx.fillStyle = getActiveRoadColor(crs); ctx.fillRect(cx - ROAD, y, ROAD * 2, step + 1);
    if (lm < 42) { ctx.fillStyle = Math.floor(lm / 21) % 2 === 0 ? "#fff" : "#111"; ctx.fillRect(cx - ROAD, y, ROAD * 2, step + 1); }
  }

  if (puddles.length > 0) {
    ctx.save();
    for (var pi = 0; pi < puddles.length; pi++) {
      var pd = puddles[pi];
      var relZ = getTrackRelZ(pd.z, camZ);
      var py = player.y - relZ;
      var pLen = pd.halfLen * 2;
      if (py + pLen * 0.5 < -60 || py - pLen * 0.5 > H + 60) continue;
      var px = roadX(pd.z) + pd.offsetX;
      var pw = pd.halfW * 2;
      ctx.fillStyle = "rgba(56,139,253,0.42)";
      ctx.strokeStyle = "rgba(165,214,255,0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(px, py, pw * 0.5, pLen * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(220,240,255,0.22)";
      ctx.beginPath();
      ctx.ellipse(px - pw * 0.14, py - pLen * 0.12, pw * 0.22, pLen * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  var curLapBase = Math.floor(camZ / LAP) * LAP;
  var pitSignOffsets = [PIT_START - 1050, PIT_START - 620, PIT_START - 200];
  for (var ps = 0; ps < pitSignOffsets.length; ps++) {
    var sz = curLapBase + pitSignOffsets[ps];
    if (sz < camZ - 140) sz += LAP;
    var sy = player.y - (sz - camZ);
    if (sy > -40 && sy < H + 40 && sz < GOAL) {
      var sx = roadX(sz) + ROAD - 56;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, 2);
      ctx.font = "900 18px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#111418";
      ctx.fillText("PIT→", 1, 1);
      ctx.fillStyle = "#f2cc60";
      ctx.fillText("PIT→", 0, 0);
      ctx.restore();
    }
  }

  var all = [player].concat(rivals).sort(function(a, b) {
    if (a.retired && !b.retired) return 1;
    if (!a.retired && b.retired) return -1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.z - a.z;
  });
  var rk = all.findIndex(function(x) { return x.isPlayer; }) + 1;
  var rankMap = {};
  for (var rmIdx = 0; rmIdx < all.length; rmIdx++) {
    rankMap[all[rmIdx].name] = (rmIdx + 1) + "位";
  }

  drawStartingGridMarkers(camZ);
  for (var i = 0; i < rivals.length; i++) {
    var r = rivals[i];
    if (r.retired && r.retireTimer > 5.5) continue;
    var relZ = r.finished ? (r.z - camZ) : getTrackRelZ(r.z, camZ);
    var sy = player.y - relZ;
    if (sy > -90 && sy < H + 60) {
      var rLm = ((r.z % LAP) + LAP) % LAP;
      var pGeoR = (r.pitMode !== "none") ? getPitGeometry(r.z, rLm) : null;
      var rx = (pGeoR !== null) ? pGeoR.cx : (roadX(r.z) + r.lane);
      var rPitInv = (r.pitExitInvTimer > 0 && (Math.floor(now / 80) % 2 === 0));
      var rRankLabel = (phase === "racing" && !r.retired && !r.isLapped) ? rankMap[r.name] : "";
      drawCar(rx, sy, r.body, r.wing, 0, false, r.turboActive, r.retired, r.isLapped, rPitInv, rRankLabel);
    }
  }
  var pDrawY = (phase === "grid_intro" || phase === "signal") ? (player.y - (player.z - camZ)) : (player.finished ? player.finishScreenY : player.y);
  if (pDrawY > -90) {
    var pTurbo = (isPressed("Space") && player.turbo > 0 && !player.finished && !player.retired && player.pitMode === "none" && phase === "racing");
    var pPitInv = (player.pitExitInvTimer > 0 && (Math.floor(now / 80) % 2 === 0));
    var pRankLabel = (phase === "racing" && !player.retired) ? rankMap[player.name] : "";
    drawCar(player.x, pDrawY, cs.body, cs.wing, player.steer, slip, pTurbo, player.retired, false, pPitInv, pRankLabel);
  }
  drawWaterSprays(camZ);
  drawSmokes(camZ);

  if (wk !== "clear") {
    ctx.save();
    ctx.fillStyle = wInfo.tint;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (!player.finished && phase !== "retired") {
    drawHudRank(all, rk);
    drawLeftDistanceGauge();
  }
  if (chicaneWarn) { drawChicaneWarning(now); }
  if (currentBgmFile && !bgmAudio.paused) {
    var songName = currentBgmFile.split("/").pop();
    ctx.save();
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#000000";
    ctx.strokeText("♪[" + songName + "]", 14, H - 14);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("♪[" + songName + "]", 14, H - 14);
    ctx.restore();
  }

  resultReturnBtnRect = null;
  ctx.textAlign = "center";
  if (phase === "grid_intro") {
    ctx.fillStyle = "rgba(13,17,23,0.82)";
    ctx.fillRect(ROAD_CENTER_X - 155, 74, 310, 44);
    ctx.strokeStyle = "#58a6ff"; ctx.lineWidth = 2;
    ctx.strokeRect(ROAD_CENTER_X - 155, 74, 310, 44);
    ctx.fillStyle = "#f2cc60"; ctx.font = "bold 18px sans-serif";
    ctx.fillText("STARTING GRID (" + TOTAL_CARS + "台)", ROAD_CENTER_X, 102);
  } else if (phase === "signal") {
    ctx.fillStyle = "rgba(13,17,23,0.85)"; ctx.fillRect(W / 2 - 170, 135, 340, 84);
    for (var i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(W / 2 - 120 + i * 60, 177, 20, 0, Math.PI * 2);
      ctx.fillStyle = i < sLights ? "#f85149" : "#21262d"; ctx.fill();
      ctx.strokeStyle = "#8b949e"; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  if (phase === "retired") {
    var rBoxX = 130, rBoxY = 210, rBoxW = W - 260, rBoxH = 290;
    ctx.fillStyle = "rgba(13,17,23,0.86)"; ctx.fillRect(rBoxX, rBoxY, rBoxW, rBoxH);
    ctx.strokeStyle = "#f85149"; ctx.lineWidth = 3; ctx.strokeRect(rBoxX, rBoxY, rBoxW, rBoxH);
    ctx.fillStyle = "#ff7b72"; ctx.font = "bold 32px sans-serif"; ctx.fillText("MACHINE DESTROYED!", W / 2, rBoxY + 68);
    ctx.fillStyle = "#e6edf3"; ctx.font = "20px sans-serif"; ctx.fillText("本体HP 0% リタイア (" + Math.floor(player.z / 8.5) + "m)", W / 2, rBoxY + 124);
    ctx.fillStyle = "#8b949e"; ctx.font = "13px sans-serif"; ctx.fillText("Spaceキー1回で設定画面へ戻り、2回目で同条件再スタート", W / 2, rBoxY + 174);
    drawResultReturnButton(W / 2 - 190, rBoxY + rBoxH - 68, 380, 46);
  } else if (phase === "finished") {
    var rowStep = (all.length <= 8) ? 35 : ((all.length <= 10) ? 32 : ((all.length <= 12) ? 29 : ((all.length <= 14) ? 27 : 23)));
    var fontSize = (all.length <= 10) ? 19 : ((all.length <= 12) ? 17 : ((all.length <= 14) ? 16 : 14));
    var boxTop = (all.length > 14) ? 48 : Math.max(70, 185 - (all.length - 8) * 18);
    var listStartY = boxTop + ((all.length > 14) ? 68 : 82);
    var boxH = (listStartY - boxTop) + (all.length - 1) * rowStep + ((all.length > 14) ? 78 : 94);
    ctx.fillStyle = "rgba(13,17,23,0.90)"; ctx.fillRect(75, boxTop, W - 150, boxH);
    ctx.strokeStyle = "#f2cc60"; ctx.lineWidth = 3; ctx.strokeRect(75, boxTop, W - 150, boxH);
    ctx.fillStyle = "#f2cc60"; ctx.font = "bold 23px sans-serif"; ctx.fillText("GOAL! " + crs.name + " (" + diffs[dk].label + " / " + LAPS + "周)", W / 2, boxTop + 38);
    ctx.font = "bold " + fontSize + "px sans-serif";
    for (var k = 0; k < all.length; k++) {
      var item = all[k];
      ctx.fillStyle = item.isPlayer ? "#79c0ff" : (item.retired ? "#8b949e" : "#e6edf3");
      var ts = item.retired ? "RETIRED (HP 0%)" : (item.finished ? item.finishTime.toFixed(2) + "秒" : "走行中 (" + Math.max(0, Math.round((GOAL - item.z) / 8.5)) + "m)");
      if (item.isPlayer && isNewBest) ts += "  ★NEW RECORD!";
      ctx.fillText((k + 1) + "位 : " + item.name + " (" + ts + ")", W / 2, listStartY + k * rowStep);
    }
    drawResultReturnButton(W / 2 - 195, boxTop + boxH - 54, 390, 40);
  } else if (bTimer > 0) {
    if (bSubText) {
      ctx.font = "bold 22px sans-serif";
      var w1 = ctx.measureText(bText).width;
      var w2 = ctx.measureText(bSubText).width;
      var boxW = Math.min(W - 40, Math.max(390, Math.max(w1, w2) + 48));
      var boxX = Math.max(20, Math.min(W - boxW - 20, ROAD_CENTER_X - boxW / 2));
      var textCx = boxX + boxW / 2;
      ctx.fillStyle = "rgba(13,17,23,0.82)";
      ctx.fillRect(boxX, 212, boxW, 56);
      ctx.strokeStyle = "#f2cc60"; ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, 212, boxW, 56);
      ctx.fillStyle = "#f2cc60"; ctx.fillText(bText, textCx, 235);
      ctx.fillStyle = "#f2cc60"; ctx.fillText(bSubText, textCx, 261);
    } else {
      ctx.fillStyle = "#f2cc60"; ctx.font = "bold 30px sans-serif"; ctx.fillText(bText, ROAD_CENTER_X, 240);
    }
  }
  if (frameCnt % 3 === 0) {
    rankDisplay.textContent = rk + "位 / " + all.length + "台";
    var cl = Math.min(LAPS, Math.floor(player.z / LAP) + 1);
    lapDisplay.textContent = phase === "retired" ? "RETIRED" : (player.finished ? "GOAL!" : (cl + " / " + LAPS + " 周"));
    spdDisplay.textContent = Math.round(player.speed * KMH_SCALE) + " km/h";
    var stLabel = (onPuddle ? "水たまり走行(大雨相当)!" : (slip ? "スリップストリーム!" : "通常走行")) + " [" + (onPuddle ? "大雨(水たまり)" : wInfo.label) + "]";
    if (phase === "retired") stLabel = "マシン故障停止";
    else if (player.finished) stLabel = "完走（ウイニングラン）";
    else if (player.pitMode === "entering") stLabel = "ピット進入中";
    else if (player.pitMode === "stopped") stLabel = "ピット作業中";
    else if (player.pitMode === "exiting") stLabel = "ピット発進合流中";
    slipDisplay.textContent = stLabel;
    slipDisplay.style.color = (phase === "retired") ? "#ff7b72" : ((player.finished || player.pitMode !== "none") ? "#7ee787" : (slip ? "#79c0ff" : "#e6edf3"));
    timeDisplay.textContent = (player.finished ? player.finishTime : elapsed).toFixed(2) + " 秒";
    fpsDisplay.textContent = fpsVal + " fps";
    var bhp = Math.round(player.bodyHp), tp = Math.round(player.tire), tbp = Math.round(player.turbo);
    bodyDisplay.textContent = bhp + "%"; bodyBar.style.width = bhp + "%";
    tireDisplay.textContent = tp + "%"; tireBar.style.width = tp + "%";
    turboDisplay.textContent = tbp + "%"; turboBar.style.width = tbp + "%";
    applyConditionStyle(bodyDisplay, bhp, now);
    applyConditionStyle(tireDisplay, tp, now);
  }
}
