function getActiveRoadColor(crs) {
  var baseRoad = crs.road;
  if (wk === "clear") return baseRoad;
  if (wk === "cloudy") return "#2d323b";
  if (wk === "rain") return "#212934";
  return "#161d26";
}

function getActiveGrassColor(crs) {
  if (wk === "clear") return "#1b222c";
  if (wk === "cloudy") return "#171d26";
  if (wk === "rain") return "#121922";
  return "#0d1219";
}

function spawnPuddlesForTrack() {
  puddles = [];
  var count = 18;
  for (var i = 0; i < count; i++) {
    var pz = START_STRAIGHT_Z + 1600 + ((i + 0.5) / count) * (GOAL - START_STRAIGHT_Z - 3200);
    var lm = ((pz % LAP) + LAP) % LAP;
    if (lm >= PIT_ZONE_START - 800) pz += 1400;
    var side = ((i % 2 === 0) ? -1 : 1) * (25 + Math.random() * (ROAD - 68));
    var halfLen = 130 + Math.random() * 95;
    var halfW = 26 + Math.random() * 14;
    puddles.push({ z: pz, offsetX: side, halfLen: halfLen, halfW: halfW });
  }
}

function clearPuddles() {
  puddles = [];
  sawHeavyRainCycle = false;
  onPuddle = false;
}

function handleWeatherTransition(nextW) {
  var prevW = wk;
  wk = nextW;
  weatherSelect.value = nextW;

  if (nextW === "heavy_rain") {
    sawHeavyRainCycle = true;
  } else if (nextW === "clear") {
    clearPuddles();
  } else if (sawHeavyRainCycle && ((prevW === "heavy_rain" && nextW === "rain") || (prevW === "rain" && nextW === "cloudy"))) {
    if (puddles.length === 0) spawnPuddlesForTrack();
  }

  prevWeatherState = nextW;
  bText = "WEATHER: " + weatherDefs[nextW].label + "!";
  if (nextW === "cloudy" && puddles.length > 0) {
    bSubText = "コース上に水たまり発生！大雨相当に注意";
  } else if (nextW === "clear") {
    bSubText = "晴れ間が戻り水たまりが乾燥";
  } else {
    bSubText = (nextW === "heavy_rain") ? "視界悪化・ハンドル超重！" : ((nextW === "rain") ? "路面ウェット・ハンドル低下" : "天候変化");
  }
  bTimer = 2.0;
  playTone(nextW === "heavy_rain" || nextW === "rain" ? 360 : 660, 0.18, "triangle", 0.08, nextW === "heavy_rain" || nextW === "rain" ? 260 : 880);
  syncDesc();
}

function triggerRandomWeatherChange() {
  var idx = weatherOrder.indexOf(wk);
  if (idx < 0) idx = 0;
  var candidates = [];
  if (idx > 0) candidates.push(weatherOrder[idx - 1]);
  if (idx < weatherOrder.length - 1) candidates.push(weatherOrder[idx + 1]);
  var nextW = candidates[Math.floor(Math.random() * candidates.length)];
  handleWeatherTransition(nextW);
}

function isCarOnPuddle(z, x) {
  if (puddles.length === 0) return false;
  for (var i = 0; i < puddles.length; i++) {
    var pd = puddles[i];
    if (Math.abs(z - pd.z) <= pd.halfLen) {
      var px = roadX(pd.z) + pd.offsetX;
      if (Math.abs(x - px) <= pd.halfW) return true;
    }
  }
  return false;
}

function shapeCurve(rawOffset, z) {
  if (z <= START_STRAIGHT_Z) return 0;
  var lm = ((z % LAP) + LAP) % LAP;
  if (lm >= PIT_ZONE_START) return 0;
  var blendStart = Math.min(1, (z - START_STRAIGHT_Z) / 1600);
  var smoothStart = blendStart * blendStart * (3 - 2 * blendStart);
  var blendPit = 1;
  if (lm > PIT_ZONE_START - 1400) {
    var t = (PIT_ZONE_START - lm) / 1400;
    blendPit = t * t * (3 - 2 * t);
  }
  return rawOffset * smoothStart * blendPit;
}

function singleSharpChicane(p, centerP, dir) {
  var d = (p - centerP) / 0.14;
  var env = Math.exp(-d * d);
  var bend = Math.tanh(d * 2.4) * 170 * dir;
  var snap = Math.exp(-Math.pow(d * 2.8, 2)) * 110 * (-dir);
  return env * (bend + snap);
}

function chicaneWave(p) {
  var base = Math.sin(p) * 50;
  var ch1 = singleSharpChicane(p, 1.95, 1);
  var ch2 = singleSharpChicane(p, 4.15, -1);
  return base + ch1 + ch2;
}

function roadX(z) {
  var p = ((z % LAP) + LAP) % LAP / LAP * Math.PI * 2;
  return ROAD_CENTER_X + shapeCurve(courses[ck].fn(p), z);
}

function getPitGeometry(z, lm) {
  if (lm < PIT_START || lm > PIT_EXIT) return null;
  var rx = roadX(z);
  var baseCx = rx + ROAD + PIT_LANE_OFFSET;
  var halfW = 46;
  if (lm < PIT_START + 950) {
    var tIn = (lm - PIT_START) / 950;
    var sIn = tIn * tIn * (3 - 2 * tIn);
    var cx = rx + ROAD * 0.85 + (baseCx - (rx + ROAD * 0.85)) * sIn;
    var entryHalfW = 46 + (1 - sIn) * 42;
    return { cx: cx, halfW: entryHalfW };
  }
  if (lm > PIT_EXIT - 700) {
    var tOut = (PIT_EXIT - lm) / 700;
    var sOut = tOut * tOut * (3 - 2 * tOut);
    var cxOut = rx + ROAD * 0.85 + (baseCx - (rx + ROAD * 0.85)) * sOut;
    return { cx: cxOut, halfW: 46 + (1 - sOut) * 26 };
  }
  return { cx: baseCx, halfW: halfW };
}

function getTrackRelZ(targetZ, refZ) {
  var raw = targetZ - refZ;
  if (phase !== "racing" && phase !== "finished" && phase !== "retired") return raw;
  if (Math.abs(raw) <= LAP * 0.5) return raw;
  var wrapped = ((raw % LAP) + LAP) % LAP;
  if (wrapped > LAP * 0.5) wrapped -= LAP;
  return wrapped;
}

function curveAt(z) {
  var d1 = Math.abs(roadX(z + 220) - roadX(z));
  var d2 = Math.abs(roadX(z + 480) - roadX(z + 220));
  return Math.max(d1 * 1.45, d2 * 1.15);
}

function checkChicaneWarning(z) {
  if (ck !== "chicane" || z <= START_STRAIGHT_Z) return false;
  var lapBase = Math.floor(z / LAP) * LAP;
  for (var i = 0; i < chicaneCenters.length; i++) {
    var cz = lapBase + (chicaneCenters[i] / (Math.PI * 2)) * LAP;
    if (cz < z) cz += LAP;
    var dist = cz - z;
    if (dist > 450 && dist < 2400) return true;
  }
  return false;
}

function calcPitDuration(tireVal, turboVal, hpVal) {
  var tireTime = 0.75;
  var turboTime = ((100 - turboVal) / 100) * 0.45;
  var hpTime = ((100 - hpVal) / 100) * 1.25;
  return Math.max(tireTime, turboTime, hpTime);
}

function getSteerDelayFrames(tireVal) {
  if (tireVal <= 0) return 32;
  if (tireVal <= 10) return 24;
  if (tireVal <= 30) return 15;
  if (tireVal <= 50) return 7;
  return 0;
}

function getTireSteerDullness(tireVal) {
  if (tireVal <= 0) return 0.42;
  if (tireVal <= 10) return 0.56;
  if (tireVal <= 30) return 0.72;
  if (tireVal <= 50) return 0.86;
  return 1.0;
}

function spawnRetireSmoke(z, x, isDark) {
  if (smokes.length > 140) smokes.shift();
  smokes.push({
    z: z - 18,
    x: x + (Math.random() * 14 - 7),
    vx: (Math.random() * 24 - 12),
    vz: -18 - Math.random() * 26,
    r: 5 + Math.random() * 4,
    grow: 16 + Math.random() * 12,
    life: 0,
    maxLife: 0.75 + Math.random() * 0.45,
    dark: !!isDark
  });
}

function spawnWaterSpray(z, x, spd, intensity) {
  if (spd < 4.5 || intensity <= 0) return;
  var spdRatio = Math.min(1.4, spd / 20.0);
  var count = (intensity === 2) ? (spdRatio > 0.85 ? 3 : 2) : (spdRatio > 0.75 ? 2 : 1);
  for (var k = 0; k < count; k++) {
    if (waterSprays.length > 260) waterSprays.shift();
    var side = (k % 2 === 0) ? -1 : 1;
    var spread = (intensity === 2 ? 24 : 16) * spdRatio;
    waterSprays.push({
      z: z - 24 - Math.random() * 8,
      x: x + side * (7 + Math.random() * 5),
      vx: side * (spread * (0.5 + Math.random() * 0.8)),
      vz: -28 - spd * 2.2 - Math.random() * 22,
      r: ((intensity === 2 ? 4.2 : 3.0) + spdRatio * 2.8) * (intensity === 2 ? 2.0 : 1.0),
      grow: ((intensity === 2 ? 16 : 11) * spdRatio) * (intensity === 2 ? 1.6 : 1.0),
      life: 0,
      maxLife: (intensity === 2 ? 0.36 : 0.28) + Math.random() * 0.12,
      heavy: (intensity === 2)
    });
  }
}

function updateWaterSprays(dt) {
  for (var i = waterSprays.length - 1; i >= 0; i--) {
    var sp = waterSprays[i];
    sp.life += dt;
    if (sp.life >= sp.maxLife) {
      waterSprays.splice(i, 1);
      continue;
    }
    sp.x += sp.vx * dt;
    sp.z += sp.vz * dt;
    sp.r += sp.grow * dt;
  }
}

function updateSmokes(dt) {
  for (var i = smokes.length - 1; i >= 0; i--) {
    var sm = smokes[i];
    sm.life += dt;
    if (sm.life >= sm.maxLife) {
      smokes.splice(i, 1);
      continue;
    }
    sm.x += sm.vx * dt;
    sm.z += sm.vz * dt;
    sm.r += sm.grow * dt;
  }
}

function update(dt) {
  var cs = cars[vk], ds = diffs[dk];
  if (bTimer > 0) { bTimer -= dt; if (bTimer <= 0) bSubText = ""; }
  if (invTimer > 0) invTimer -= dt;
  if (player.pitExitInvTimer > 0) player.pitExitInvTimer = Math.max(0, player.pitExitInvTimer - dt);
  if (warnSoundTimer > 0) warnSoundTimer -= dt;
  if (condAlarmTimer > 0) condAlarmTimer -= dt;
  if (puddleWarnTimer > 0) puddleWarnTimer -= dt;

  updateSmokes(dt);
  updateWaterSprays(dt);
  updateBgmFade(dt);
  if (phase === "waiting") return;

  if (phase === "grid_intro") {
    gridIntroTimer += dt;
    var leadHold = 0.45;
    var scrollDur = Math.max(1.2, Math.min(2.6, (gridSlots[0].z - player.z) / 950));
    var endHold = 0.35;
    if (gridIntroTimer <= leadHold) {
      gridCamZ = gridSlots[0].z;
    } else if (gridIntroTimer <= leadHold + scrollDur) {
      var t = (gridIntroTimer - leadHold) / scrollDur;
      var ease = t * t * (3 - 2 * t);
      gridCamZ = gridSlots[0].z + (player.z - gridSlots[0].z) * ease;
    } else {
      gridCamZ = player.z;
      if (gridIntroTimer >= leadHold + scrollDur + endHold) {
        phase = "signal";
        sTimer = 0;
        sLights = 0;
        prevLights = 0;
      }
    }
    return;
  }

  if (phase === "signal") {
    sTimer += dt;
    var countElapsed = Math.max(0, sTimer - 0.5);
    sLights = (sTimer < 0.5) ? 0 : Math.min(5, Math.floor(countElapsed / 0.7) + 1);
    if (sLights > prevLights) {
      prevLights = sLights;
      playTone(520, 0.12, "square", 0.07);
    }
    if (sTimer >= 4.7) {
      phase = "racing"; t0 = performance.now(); bText = "GO!!"; bSubText = ""; bTimer = 1.2;
      startRaceBgm();
      playTone(1040, 0.32, "square", 0.10);
    }
    return;
  }

  if (phase === "racing" || phase === "finished") elapsed = (performance.now() - t0) / 1000;
  if (phase === "racing" && wRand && weatherChangesCount < 4 && !player.finished && !player.retired) {
    weatherCycleTimer -= dt;
    if (weatherCycleTimer <= 0) {
      weatherCycleTimer = 25.0 + Math.random() * 15.0;
      if (Math.random() < 0.32) {
        weatherChangesCount++;
        triggerRandomWeatherChange();
      }
    }
  }
  chicaneWarn = (phase === "racing" && !player.finished && !player.retired) ? checkChicaneWarning(player.z) : false;
  if (chicaneWarn && warnSoundTimer <= 0) {
    warnSoundTimer = 0.45;
    playTone(920, 0.09, "sawtooth", 0.06, 740);
  }

  if (phase === "racing" && !player.finished && !player.retired && player.pitMode === "none") {
    var minCond = Math.min(player.tire, player.bodyHp);
    if (minCond <= 50 && condAlarmTimer <= 0) {
      var isCritical = (minCond < 30);
      condAlarmTimer = isCritical ? 0.32 : 0.65;
      playTone(isCritical ? 980 : 780, 0.08, "square", 0.055, isCritical ? 740 : 640);
    }
  }

  var rawLt = !!(isPressed("ArrowLeft") || isPressed("KeyA"));
  var rawRt = !!(isPressed("ArrowRight") || isPressed("KeyD"));
  steerHistory.push({ lt: rawLt, rt: rawRt });
  if (steerHistory.length > 45) steerHistory.shift();

  var rc = roadX(player.z), dc = player.x - rc, lm = ((player.z % LAP) + LAP) % LAP;
  var inPitZone = (lm >= PIT_ZONE_START);
  var off = (!inPitZone) && (Math.abs(dc) > ROAD);
  if (lm < PIT_START) { player.pitDoneThisLap = false; }

  var pitGeo = getPitGeometry(player.z, lm);
  if (!player.finished && !player.retired && phase === "racing" && player.pitMode === "none" && !player.pitDoneThisLap && lm >= PIT_START && lm <= PIT_ENTRY_END) {
    if (dc > ROAD - 6 && dc < ROAD + 170) {
      player.pitMode = "entering";
      bText = "PIT LANE IN"; bSubText = ""; bTimer = 0.8;
      playTone(660, 0.16, "triangle", 0.08, 440);
    }
  }

  slip = false;
  if (!player.finished && !player.retired && phase === "racing" && player.pitMode === "none" && !off && player.speed > 10) {
    for (var s = 0; s < rivals.length; s++) {
      var rv = rivals[s];
      if (rv.retired || rv.finished || rv.pitMode !== "none") continue;
      var dz = getTrackRelZ(rv.z, player.z);
      if (dz > 65 && dz < 380 && Math.abs(roadX(rv.z) + rv.lane - player.x) < 32) { slip = true; break; }
    }
  }

  if (player.retired) {
    player.retireTimer += dt;
    if (player.speed > 0.08) {
      player.speed *= 0.968;
      player.z += player.speed * Z_SCALE;
      var pullLane = roadX(player.z) + (player.x >= roadX(player.z) ? (ROAD - 26) : (-ROAD + 26));
      player.x += (pullLane - player.x) * 0.025;
      player.steer *= 0.90;
    } else {
      player.speed = 0;
      player.steer = 0;
    }
    player.smokeTick += dt;
    if (player.retireTimer < 6.5 && player.smokeTick >= 0.045) {
      player.smokeTick = 0;
      spawnRetireSmoke(player.z, player.x, Math.random() < 0.65);
    }
  } else if (!player.finished) {
    if (player.pitMode === "entering") {
      var targetX = (pitGeo !== null) ? pitGeo.cx : (rc + ROAD + PIT_LANE_OFFSET);
      player.x += (targetX - player.x) * 0.16;
      player.steer = (targetX - player.x) * 0.004;
      var distBox = (Math.floor(player.z / LAP) * LAP + PIT_BOX_Z) - player.z;
      var desireSpd = Math.max(2.0, Math.min(10.0, distBox / 115));
      player.speed += (desireSpd - player.speed) * 0.15;
      player.z += player.speed * Z_SCALE;
      if (Math.abs(distBox) < 38) {
        player.pitMode = "stopped";
        var totalDur = calcPitDuration(player.tire, player.turbo, player.bodyHp);
        player.pitStopTimer = totalDur;
        player.pitTotalTime = totalDur;
        player.pitTireRate = (100 - player.tire) / 0.75;
        player.pitTurboRate = (100 - player.turbo) / Math.max(0.05, ((100 - player.turbo) / 100) * 0.45);
        player.pitHpRate = (100 - player.bodyHp) / Math.max(0.05, ((100 - player.bodyHp) / 100) * 1.25);
        player.speed = 0;
        bText = "PIT WORK (" + totalDur.toFixed(1) + "s)"; bSubText = ""; bTimer = totalDur;
        playTone(300, 0.14, "square", 0.08);
      }
    } else if (player.pitMode === "stopped") {
      var stopX = (pitGeo !== null) ? pitGeo.cx : (rc + ROAD + PIT_LANE_OFFSET);
      player.x += (stopX - player.x) * 0.25;
      player.steer = 0;
      player.speed = 0;
      player.pitStopTimer -= dt;
      player.tire = Math.min(100, player.tire + player.pitTireRate * dt);
      player.turbo = Math.min(100, player.turbo + player.pitTurboRate * dt);
      player.bodyHp = Math.min(100, player.bodyHp + player.pitHpRate * dt);
      if (player.pitStopTimer <= 0) {
        player.tire = 100; player.turbo = 100; player.bodyHp = 100;
        player.pitMode = "exiting";
        player.pitDoneThisLap = true;
        player.pitExitInvTimer = 1.0;
        player.speed = 4.2;
        bText = "PIT OUT!"; bSubText = ""; bTimer = 0.9;
        playTone(580, 0.18, "triangle", 0.09, 880);
      }
    } else if (player.pitMode === "exiting") {
      var followX = (pitGeo !== null) ? pitGeo.cx : (rc + ROAD * 0.45);
      player.x += (followX - player.x) * 0.22;
      player.steer = (followX - player.x) * 0.0025;
      player.speed = Math.min(player.maxSpeed * 0.76, player.speed + cs.accel * 0.70);
      player.z += player.speed * Z_SCALE;
      if (lm >= PIT_EXIT) {
        player.pitMode = "none";
      }
    } else {
      var up = isPressed("ArrowUp") || isPressed("KeyW"), dn = isPressed("ArrowDown") || isPressed("KeyS");
      var delayFrames = getSteerDelayFrames(player.tire);
      var delayedIdx = Math.max(0, steerHistory.length - 1 - delayFrames);
      var delayedInput = steerHistory[delayedIdx] || { lt: false, rt: false };
      var lt = delayedInput.lt, rt = delayedInput.rt;
      var dullness = getTireSteerDullness(player.tire);

      onPuddle = (!off && isCarOnPuddle(player.z, player.x));
      var wInfo = onPuddle ? weatherDefs.heavy_rain : (weatherDefs[wk] || weatherDefs.clear);
      if (onPuddle && puddleWarnTimer <= 0) {
        puddleWarnTimer = 0.55;
        playTone(320, 0.09, "sawtooth", 0.06, 240);
      }
      var tb = isPressed("Space") && player.turbo > 0 && !off && up;
      var tf = 0.88 + 0.12 * (player.tire / 100);
      var hpFactor = 0.88 + 0.12 * (player.bodyHp / 100);
      var ms = player.maxSpeed * tf * hpFactor * wInfo.topMul;
      if (off) ms *= 0.44;
      if (slip) ms *= 1.09;
      var tMul = wInfo.turboMul !== undefined ? wInfo.turboMul : 1.0;
      if (tb) {
        var effTopTurbo = 1 + (cs.turbo - 1) * tMul;
        ms *= effTopTurbo;
        player.turbo = Math.max(0, player.turbo - 22 * dt);
      }
      var effAccTurbo = tb ? (1 + 0.32 * tMul) : 1;
      var ac = cs.accel * (slip ? 1.18 : 1) * effAccTurbo * (0.75 + 0.25 * wInfo.grip);
      if (up) player.speed += ac * tf; else if (dn) player.speed -= 0.72; else player.speed *= 0.985;
      if (player.speed > ms) player.speed += (ms - player.speed) * 0.15;
      if (player.speed < 0) player.speed = 0;
      if (player.speed > 1) {
        player.tire = Math.max(0, player.tire - (off ? 3.6 : 0.72) * cs.wear * ds.wMul * wInfo.wear * (player.speed / player.maxSpeed) * dt);
      }
      var wSteerMul = wInfo.steerMul || 1.0;
      var st = player.speed > 0.3 ? (6.2 + player.speed * 0.22) * cs.steer * tf * dullness * wSteerMul : 0;
      var steerVis = 0.15 * dullness * (0.65 + 0.35 * wSteerMul);
      if (lt) { player.x -= st; player.steer = -steerVis; } else if (rt) { player.x += st; player.steer = steerVis; } else player.steer *= 0.7;

      if (inPitZone) {
        var leftWall = rc - ROAD + 16;
        var rightWall = (pitGeo !== null) ? (pitGeo.cx + pitGeo.halfW - 12) : (rc + ROAD - 10);
        if (player.x < leftWall) {
          player.x = leftWall;
          player.speed *= 0.82;
          if (bTimer <= 0) { bText = "WALL HIT!"; bSubText = ""; bTimer = 0.35; playTone(180, 0.08, "sawtooth", 0.07); }
        } else if (player.x > rightWall) {
          player.x = rightWall;
          player.speed *= 0.80;
          if (bTimer <= 0) { bText = "PIT WALL!"; bSubText = ""; bTimer = 0.35; playTone(180, 0.08, "sawtooth", 0.07); }
        }
      } else {
        if (player.x < 95) player.x = 95;
        if (player.x > W - 25) player.x = W - 25;
      }

      var pl = Math.floor(player.z / LAP) + 1;
      player.z += player.speed * Z_SCALE;
      var nl = Math.floor(player.z / LAP) + 1;
      if (player.z >= GOAL) {
        player.finished = true;
        player.finishTime = elapsed;
        player.finishScreenY = player.y;
        phase = "finished";
        beginBgmFadeOut();
        recordBestIfNeeded(player.finishTime);
        playTone(784, 0.14, "square", 0.09);
        setTimeout(function() { playTone(1046, 0.28, "square", 0.10); }, 130);
      } else if (nl > pl) {
        player.lapTimes[nl] = elapsed;
        if (nl === LAPS) {
          bText = "FINAL LAP!";
          playFinalLapBell();
        } else {
          bText = "LAP " + nl + " / " + LAPS;
          playTone(880, 0.15, "triangle", 0.08);
        }
        bSubText = buildLapGapSummary(nl);
        bTimer = 2.2;
      }
    }
  } else {
    player.speed = Math.max(0, player.speed * 0.985);
    player.steer *= 0.85;
    player.z += player.speed * Z_SCALE;
    if (player.finishScreenY > -90) {
      player.finishScreenY -= Math.max(10, player.speed * 0.85);
    }
  }

  for (var i = 0; i < rivals.length; i++) {
    var r = rivals[i];
    if (r.invTimer > 0) r.invTimer -= dt;
    if (r.pitExitInvTimer > 0) r.pitExitInvTimer = Math.max(0, r.pitExitInvTimer - dt);
    r.isLapped = (!r.retired && !r.finished && phase === "racing" && (player.z - r.z) >= LAP * 0.95);
    if (r.retired) {
      r.retireTimer += dt;
      r.turboActive = false;
      r.pitMode = "none";
      if (r.speed > 0.08) {
        r.speed *= 0.966;
        r.z += r.speed * Z_SCALE;
        var sidePull = (r.lane >= 0) ? (ROAD - 26) : (-ROAD + 26);
        r.lane += (sidePull - r.lane) * 0.025;
      } else {
        r.speed = 0;
      }
      r.smokeTick += dt;
      if (r.retireTimer < 4.8 && r.smokeTick >= 0.055) {
        r.smokeTick = 0;
        spawnRetireSmoke(r.z, roadX(r.z) + r.lane, Math.random() < 0.65);
      }
      continue;
    }
    if (r.finished) {
      r.turboActive = false;
      r.pitMode = "none";
      r.speed = Math.max(0, r.speed * 0.985);
      r.z += r.speed * Z_SCALE;
      continue;
    }

    var rLm = ((r.z % LAP) + LAP) % LAP;
    if (rLm < PIT_START) { r.pitDoneThisLap = false; }
    var rPitGeo = getPitGeometry(r.z, rLm);

    if (phase === "racing" && r.pitMode === "none" && !r.pitDoneThisLap && Math.floor(r.z / LAP) < LAPS - 1 && (r.tire < 40 || r.bodyHp < 45) && rLm >= PIT_START && rLm <= PIT_ENTRY_END) {
      r.pitMode = "entering";
    }

    if (r.pitMode === "entering") {
      var rTarget = (rPitGeo !== null) ? (rPitGeo.cx - roadX(r.z)) : (ROAD + PIT_LANE_OFFSET);
      r.lane += (rTarget - r.lane) * 0.12;
      var rDistBox = (Math.floor(r.z / LAP) * LAP + PIT_BOX_Z) - r.z;
      var rDesire = Math.max(2.0, Math.min(9.5, rDistBox / 120));
      r.speed += (rDesire - r.speed) * 0.14;
      r.z += r.speed * Z_SCALE;
      if (Math.abs(rDistBox) < 42) {
        r.pitMode = "stopped";
        var rDur = calcPitDuration(r.tire, r.turbo, r.bodyHp);
        r.pitStopTimer = rDur;
        r.pitTireRate = (100 - r.tire) / 0.75;
        r.pitTurboRate = (100 - r.turbo) / Math.max(0.05, ((100 - r.turbo) / 100) * 0.45);
        r.pitHpRate = (100 - r.bodyHp) / Math.max(0.05, ((100 - r.bodyHp) / 100) * 1.25);
        r.speed = 0;
      }
    } else if (r.pitMode === "stopped") {
      r.lane += ((ROAD + PIT_LANE_OFFSET) - r.lane) * 0.2;
      r.speed = 0;
      r.pitStopTimer -= dt;
      r.tire = Math.min(100, r.tire + r.pitTireRate * dt);
      r.turbo = Math.min(100, r.turbo + r.pitTurboRate * dt);
      r.bodyHp = Math.min(100, r.bodyHp + r.pitHpRate * dt);
      if (r.pitStopTimer <= 0) {
        r.tire = 100; r.turbo = 100; r.bodyHp = 100;
        r.pitMode = "exiting"; r.pitDoneThisLap = true; r.pitExitInvTimer = 1.0; r.speed = 4.2;
      }
    } else if (r.pitMode === "exiting") {
      var exitLane = (rPitGeo !== null) ? (rPitGeo.cx - roadX(r.z)) : (ROAD * 0.45);
      r.lane += (exitLane - r.lane) * 0.20;
      r.speed = Math.min(r.maxSpeed * 0.76, r.speed + 0.24);
      r.z += r.speed * Z_SCALE;
      if (rLm >= PIT_EXIT) { r.pitMode = "none"; r.tLane = r.lane; }
    } else {
      if (Math.random() < ds.lFreq) r.tLane = (Math.random() * 2 - 1) * (ROAD - 42);
      r.lane += (r.tLane - r.lane) * 0.04;
      var cv = curveAt(r.z);
      if (phase === "racing" && cv < 28 && r.turbo > 15) {
        if (!r.turboActive && Math.random() < 0.018) r.turboActive = true;
      } else {
        r.turboActive = false;
      }
      if (r.turboActive) {
        r.turbo = Math.max(0, r.turbo - 22 * dt);
        if (r.turbo <= 0) r.turboActive = false;
      }
      var rOnPuddle = (r.pitMode === "none" && isCarOnPuddle(r.z, roadX(r.z) + r.lane));
      var wInfoR = rOnPuddle ? weatherDefs.heavy_rain : (weatherDefs[wk] || weatherDefs.clear);
      var rTf = 0.88 + 0.12 * (r.tire / 100);
      var rHpF = 0.88 + 0.12 * (r.bodyHp / 100);
      var curveMul = 1;
      if (cv > 115) curveMul = ds.cBrake * 0.62 * (0.8 + 0.2 * wInfoR.grip);
      else if (cv > 65) curveMul = ds.cBrake * (0.85 + 0.15 * wInfoR.grip);
      else if (cv > 35) curveMul = 1 - (1 - ds.cBrake) * 0.45;
      var ts = r.maxSpeed * rTf * rHpF * curveMul * wInfoR.topMul;
      if (r.turboActive) {
        var rTMul = wInfoR.turboMul !== undefined ? wInfoR.turboMul : 1.0;
        ts *= (1 + (r.turboBoost - 1) * rTMul);
      }
      if (r.speed < ts) r.speed += 0.34 * rTf; else r.speed += (ts - r.speed) * 0.14;
      if (r.speed > 1) {
        r.tire = Math.max(0, r.tire - 0.68 * r.wear * ds.wMul * wInfoR.wear * (r.speed / r.maxSpeed) * dt);
      }
      var rPrevLap = Math.floor(r.z / LAP) + 1;
      r.z += r.speed * Z_SCALE;
      var rNextLap = Math.floor(r.z / LAP) + 1;
      if (rNextLap > rPrevLap) r.lapTimes[rNextLap] = elapsed;
      if (r.z >= GOAL) {
        r.turboActive = false;
        r.pitMode = "none";
        r.finished = true;
        r.finishTime = elapsed;
      }
    }
  }

  var sprayLevel = Math.max((weatherDefs[wk] ? weatherDefs[wk].sprayRate : 0), (onPuddle ? 2 : 0));
  if (sprayLevel > 0 && (phase === "racing" || phase === "finished" || phase === "retired")) {
    if (player.speed > 4.5) {
      spawnWaterSpray(player.z, player.x, player.speed, sprayLevel);
    }
    for (var si = 0; si < rivals.length; si++) {
      var sr = rivals[si];
      if (sr.speed > 4.5) {
        var sLm = ((sr.z % LAP) + LAP) % LAP;
        var sPit = (sr.pitMode !== "none") ? getPitGeometry(sr.z, sLm) : null;
        var srx = (sPit !== null) ? sPit.cx : (roadX(sr.z) + sr.lane);
        spawnWaterSpray(sr.z, srx, sr.speed, sprayLevel);
      }
    }
  }

  if (phase === "racing") {
    for (var i = 0; i < rivals.length; i++) {
      var a = rivals[i];
      if (a.retired || a.finished || a.pitMode !== "none" || a.pitExitInvTimer > 0) continue;
      for (var j = i + 1; j < rivals.length; j++) {
        var b = rivals[j];
        if (b.retired || b.finished || b.pitMode !== "none" || b.pitExitInvTimer > 0) continue;
        var dz = getTrackRelZ(b.z, a.z), dl = b.lane - a.lane;
        if (Math.abs(dl) < 30 && Math.abs(dz) < 150) {
          var rear = (dz > 0) ? a : b, front = (dz > 0) ? b : a;
          if (rear.speed > front.speed) {
            rear.tLane = (front.lane > 0) ? Math.max(-ROAD + 38, front.lane - 52) : Math.min(ROAD - 38, front.lane + 52);
          }
        }
        if (Math.abs(dl) < 28 && Math.abs(dz) < 54) {
          var rCar = (dz >= 0) ? a : b, fCar = (dz >= 0) ? b : a;
          rCar.speed = Math.min(rCar.speed, fCar.speed * 0.85);
          rCar.z -= 6;
          if (rCar.invTimer <= 0) {
            rCar.bodyHp = Math.max(0, rCar.bodyHp - Math.round(ds.dmg * 0.6));
            rCar.invTimer = 0.5;
            if (rCar.bodyHp <= 0) {
              rCar.bodyHp = 0;
              rCar.retired = true;
              rCar.retireTimer = 0;
              for (var sk = 0; sk < 6; sk++) spawnRetireSmoke(rCar.z, roadX(rCar.z) + rCar.lane, sk % 2 === 0);
            }
          }
          if (dl >= 0) { b.lane = Math.min(ROAD - 32, b.lane + 4); a.lane = Math.max(-ROAD + 32, a.lane - 4); }
          else { b.lane = Math.max(-ROAD + 32, b.lane - 4); a.lane = Math.min(ROAD - 32, a.lane + 4); }
        }
      }
    }

    for (var i = 0; i < rivals.length; i++) {
      var r = rivals[i];
      if (r.retired || r.finished || r.pitMode !== "none" || r.pitExitInvTimer > 0 || player.pitExitInvTimer > 0) continue;
      var relZ = getTrackRelZ(r.z, player.z);
      var sy = player.y - relZ, sx = roadX(r.z) + r.lane;
      if (!player.finished && !player.retired && player.pitMode === "none" && Math.abs(sx - player.x) < 32 && Math.abs(sy - player.y) < 54) {
        if (relZ >= 0) {
          var rel = Math.max(0.45, Math.abs(player.speed - r.speed) / 12 + 0.6);
          player.speed *= ds.cLoss;
          player.tire = Math.max(0, player.tire - 2.5 * ds.wMul);
          player.x += (player.x < sx) ? -18 : 18;
          r.z += 16;
          if (invTimer <= 0) {
            var dmg = Math.round(ds.dmg * rel);
            player.bodyHp = Math.max(0, player.bodyHp - dmg);
            invTimer = 0.45;
            bText = (r.isLapped ? "LAPPED CRASH! -" : "CRASH! -") + dmg + "%";
            bSubText = "";
            bTimer = 0.8;
            playTone(135, 0.22, "sawtooth", 0.11, 55);
            if (player.bodyHp <= 0) {
              player.bodyHp = 0;
              player.retired = true;
              player.retireTimer = 0;
              phase = "retired";
              beginBgmFadeOut();
              for (var psk = 0; psk < 8; psk++) spawnRetireSmoke(player.z, player.x, psk % 2 === 0);
              break;
            }
          }
        } else {
          r.speed = Math.min(r.speed, player.speed * 0.60);
          r.z -= 18;
          if (r.invTimer <= 0) {
            r.bodyHp = Math.max(0, r.bodyHp - Math.round(ds.dmg * 0.75));
            r.invTimer = 0.45;
            playTone(260, 0.11, "square", 0.08, 160);
            if (r.bodyHp <= 0) {
              r.bodyHp = 0;
              r.retired = true;
              r.retireTimer = 0;
              for (var rsk = 0; rsk < 6; rsk++) spawnRetireSmoke(r.z, roadX(r.z) + r.lane, rsk % 2 === 0);
              bText = "BLOCK! " + r.name + " リタイア!";
              bSubText = "";
              bTimer = 0.9;
            } else if (bTimer <= 0) {
              bText = "BLOCK!";
              bSubText = "";
              bTimer = 0.45;
            }
          }
        }
      }
    }
  }
}
