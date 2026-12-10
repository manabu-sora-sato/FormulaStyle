var pixelCarSpriteCache = {};

function getTeamMetaByBodyWing(body, wing) {
  for (var i = 0; i < teamPalette.length; i++) {
    if (teamPalette[i].body === body && teamPalette[i].wing === wing) return teamPalette[i];
  }
  return { code: "F1", body: body, wing: wing, sub: "#ffd60a", helmet: wing || "#ffd60a" };
}

function drawSafeRoundRect(ctx, x, y, w, h, r) {
  var rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function createSlimBCarCanvas(mainHex, accHex, subHex, helmetHex) {
  var w = 46, h = 67;
  var oc = document.createElement("canvas");
  oc.width = w;
  oc.height = h;
  var ctx = oc.getContext("2d");
  var cx = w / 2;

  var frontInward = 0.17 / 3;
  var fwHalfW = 0.34;
  var bodySideX = 0.285;
  var bodyTailX = 0.42;
  var bodyNoseW = 0.082;
  var cockpitR = 0.082;

  var refH = 64;
  var fTireW = w * 0.17;
  var fTireH = refH * 0.20;
  var rTireW = w * 0.19;
  var rTireH = refH * 0.22;

  var fTireY = h * 0.14;
  var rTireY = h * 0.65;

  var fOffset = (0.36 - frontInward) * w;
  var fLeftX = cx - fOffset - fTireW * 0.5;
  var fRightX = cx + fOffset - fTireW * 0.5;
  var rLeftX = w * 0.03;
  var rRightX = w * 0.78;

  var shSideX = w * (bodySideX + 0.02);
  var shTailX = w * (bodyTailX + 0.01);
  var shNoseW = w * (bodyNoseW * 0.9);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.015, h * 0.075);
  ctx.lineTo(cx + shNoseW + w * 0.015, h * 0.35);
  ctx.lineTo(w - shSideX + w * 0.015, h * 0.42);
  ctx.lineTo(w - shTailX + w * 0.015, h * 0.86);
  ctx.lineTo(shTailX + w * 0.015, h * 0.86);
  ctx.lineTo(shSideX + w * 0.015, h * 0.42);
  ctx.lineTo(cx - shNoseW + w * 0.015, h * 0.35);
  ctx.closePath();
  ctx.fill();

  var fAxle1 = fTireY + fTireH * 0.40;
  var fAxle2 = fTireY + fTireH * 0.66;
  var rAxle1 = rTireY + rTireH * 0.38;
  var rAxle2 = rTireY + rTireH * 0.62;
  ctx.strokeStyle = "#11151d";
  ctx.lineWidth = Math.max(1.8, w * 0.042);
  ctx.beginPath();
  ctx.moveTo(fLeftX + fTireW * 0.5, fAxle1); ctx.lineTo(fRightX + fTireW * 0.5, fAxle1);
  ctx.moveTo(fLeftX + fTireW * 0.5, fAxle2); ctx.lineTo(fRightX + fTireW * 0.5, fAxle2);
  ctx.moveTo(rLeftX + rTireW * 0.5, rAxle1); ctx.lineTo(rRightX + rTireW * 0.5, rAxle1);
  ctx.moveTo(rLeftX + rTireW * 0.5, rAxle2); ctx.lineTo(rRightX + rTireW * 0.5, rAxle2);
  ctx.stroke();

  function drawTire(tx, ty, tw, th) {
    ctx.fillStyle = "#181c22";
    ctx.strokeStyle = "#090b0e";
    ctx.lineWidth = Math.max(1.1, w * 0.022);
    drawSafeRoundRect(ctx, tx, ty, tw, th, tw * 0.28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(tx + tw * 0.22, ty + th * 0.14, tw * 0.22, th * 0.72);
  }
  drawTire(fLeftX, fTireY, fTireW, fTireH);
  drawTire(fRightX, fTireY, fTireW, fTireH);
  drawTire(rLeftX, rTireY, rTireW, rTireH);
  drawTire(rRightX, rTireY, rTireW, rTireH);

  var fwL = cx - w * fwHalfW;
  var fwR = cx + w * fwHalfW;
  ctx.fillStyle = mainHex;
  ctx.strokeStyle = "#0d1117";
  ctx.lineWidth = Math.max(1.2, w * 0.025);
  ctx.beginPath();
  ctx.moveTo(fwL, h * 0.085);
  ctx.lineTo(cx, h * 0.04);
  ctx.lineTo(fwR, h * 0.085);
  ctx.lineTo(fwR - w * 0.03, h * 0.13);
  ctx.lineTo(fwL + w * 0.03, h * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accHex;
  ctx.fillRect(fwL - w * 0.02, h * 0.055, w * 0.045, h * 0.085);
  ctx.fillRect(fwR - w * 0.025, h * 0.055, w * 0.045, h * 0.085);

  var sxL = w * bodySideX;
  var sxR = w * (1 - bodySideX);
  var txL = w * bodyTailX;
  var txR = w * (1 - bodyTailX);
  var nxL = cx - w * bodyNoseW;
  var nxR = cx + w * bodyNoseW;

  ctx.fillStyle = mainHex;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.045);
  ctx.quadraticCurveTo(nxR, h * 0.24, sxR, h * 0.40);
  ctx.quadraticCurveTo(sxR * 1.01, h * 0.62, txR, h * 0.84);
  ctx.lineTo(txL, h * 0.84);
  ctx.quadraticCurveTo(sxL * 0.99, h * 0.62, sxL, h * 0.40);
  ctx.quadraticCurveTo(nxL, h * 0.24, cx, h * 0.045);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accHex;
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.065);
  ctx.lineTo(cx + w * (bodyNoseW * 0.65), h * 0.34);
  ctx.lineTo(cx + w * 0.03, h * 0.83);
  ctx.lineTo(cx - w * 0.03, h * 0.83);
  ctx.lineTo(cx - w * (bodyNoseW * 0.65), h * 0.34);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = subHex;
  ctx.fillRect(sxL + w * 0.015, h * 0.43, w * 0.032, h * 0.22);
  ctx.fillRect(sxR - w * 0.047, h * 0.43, w * 0.032, h * 0.22);

  ctx.fillStyle = "#090c10";
  ctx.beginPath();
  ctx.ellipse(cx, h * 0.47, w * cockpitR, refH * 0.105, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f0f6fc";
  ctx.beginPath();
  ctx.arc(cx, h * 0.46, w * 0.054, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = helmetHex;
  ctx.fillRect(cx - w * 0.045, h * 0.438, w * 0.09, refH * 0.022);

  ctx.fillStyle = mainHex;
  ctx.fillRect(w * 0.15, h * 0.855, w * 0.70, h * 0.10);
  ctx.strokeRect(w * 0.15, h * 0.855, w * 0.70, h * 0.10);
  ctx.fillStyle = accHex;
  ctx.fillRect(w * 0.18, h * 0.885, w * 0.64, h * 0.032);

  return oc;
}

function getPixelCarSprite(body, wing) {
  var meta = getTeamMetaByBodyWing(body, wing);
  var key = body + "|" + wing + "|" + meta.sub + "|" + meta.helmet;
  if (!pixelCarSpriteCache[key]) {
    pixelCarSpriteCache[key] = createSlimBCarCanvas(body, wing, meta.sub, meta.helmet);
  }
  return pixelCarSpriteCache[key];
}

function drawCar(x, y, body, wing, tilt, isSlip, isTurbo, isRetired, isLapped, isPitInv, rankLabel) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt || 0);
  if (isRetired) ctx.globalAlpha = 0.72;
  else if (isPitInv) ctx.globalAlpha = 0.55;
  if (isSlip && !isRetired) {
    ctx.strokeStyle = "rgba(121,192,255,0.75)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-17, -40); ctx.lineTo(0, -52); ctx.lineTo(17, -40); ctx.stroke();
  }
  if (isTurbo && !isRetired) {
    ctx.fillStyle = "#ffa657";
    ctx.beginPath(); ctx.moveTo(-6, 32); ctx.lineTo(0, 46); ctx.lineTo(6, 32); ctx.closePath(); ctx.fill();
  }
  var sprite = getPixelCarSprite(body, wing);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, -23, -33.5, 46, 67);
  if (isRetired) {
    ctx.fillStyle = "rgba(22,27,34,0.45)";
    ctx.fillRect(-14, -22, 28, 44);
    ctx.rotate(-(tilt || 0));
    ctx.fillStyle = "#ff7b72";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("OUT", 0, -36);
  } else if (isLapped) {
    ctx.rotate(-(tilt || 0));
    ctx.fillStyle = "#f2cc60";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LAPPED", 0, -38);
  } else if (rankLabel) {
    ctx.rotate(-(tilt || 0));
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(rankLabel, 0, -38);
  }
  ctx.restore();
}

function drawSmokes(camZ) {
  if (smokes.length === 0) return;
  ctx.save();
  for (var i = 0; i < smokes.length; i++) {
    var sm = smokes[i];
    var relZ = getTrackRelZ(sm.z, camZ);
    var sy = player.y - relZ;
    if (sy < -60 || sy > H + 60) continue;
    var t = sm.life / sm.maxLife;
    var alpha = (1 - t) * 0.72;
    ctx.fillStyle = sm.dark ? ("rgba(35,40,48," + alpha.toFixed(3) + ")") : ("rgba(210,218,226," + alpha.toFixed(3) + ")");
    ctx.beginPath();
    ctx.arc(sm.x, sy, sm.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
