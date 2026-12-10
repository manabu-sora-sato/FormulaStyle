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

var chicaneCenters = [1.95, 4.15];

var courses = {
  mix: {
    name: "コースA（標準ミックス）",
    grass: "#26632b",
    road: "#343942",
    fn: function(p) { return Math.sin(p * 2) * 115 + Math.sin(p * 5) * 58; }
  },
  tech: {
    name: "コースB（テクニカル）",
    grass: "#2d5a3c",
    road: "#2f343d",
    fn: function(p) { return Math.sin(p * 3) * 125 + Math.sin(p * 8) * 72; }
  },
  speed: {
    name: "コースC（ハイスピード）",
    grass: "#3b5e2b",
    road: "#383d47",
    fn: function(p) { return Math.sin(p * 1) * 105 + Math.sin(p * 3) * 42; }
  },
  chicane: {
    name: "コースD（急シケイン）",
    grass: "#2e5735",
    road: "#30353e",
    fn: chicaneWave
  }
};

var cars = {
  std: { name: "バランス型", body: "#1f6feb", wing: "#79c0ff", maxSpd: 21.2, accel: 0.38, steer: 1.10, wear: 1.0, turbo: 1.18, desc: "万能型（ブルー）" },
  spd: { name: "最高速型", body: "#da3633", wing: "#ffa657", maxSpd: 22.4, accel: 0.42, steer: 0.92, wear: 1.25, turbo: 1.24, desc: "直線＆ターボ重視（レッド）" },
  grip: { name: "コーナリング型", body: "#2ea043", wing: "#f2cc60", maxSpd: 20.4, accel: 0.36, steer: 1.38, wear: 0.68, turbo: 1.15, desc: "旋回＆タイヤ温存（グリーン）" }
};

var diffs = {
  easy: { label: "EASY", rMul: 0.99, cBrake: 0.84, wMul: 0.9, lFreq: 0.014, cLoss: 0.60, dmg: 16 },
  normal: { label: "NORMAL", rMul: 1.045, cBrake: 0.91, wMul: 1.1, lFreq: 0.022, cLoss: 0.46, dmg: 22 },
  hard: { label: "HARD", rMul: 1.09, cBrake: 0.96, wMul: 1.35, lFreq: 0.032, cLoss: 0.35, dmg: 30 }
};

var teamPalette = [
  { code: "FER", body: "#dc0000", wing: "#ffd60a", sub: "#141820", helmet: "#ffd60a" },
  { code: "RBR", body: "#141c3a", wing: "#e10600", sub: "#ffd60a", helmet: "#ffd60a" },
  { code: "MER", body: "#b8c2cc", wing: "#00d2be", sub: "#161b22", helmet: "#00d2be" },
  { code: "MCL", body: "#ff8000", wing: "#1b1f26", sub: "#2ea8ff", helmet: "#ff8000" },
  { code: "BEN", body: "#1e90ff", wing: "#4cd964", sub: "#ffd60a", helmet: "#ffd60a" },
  { code: "LOT", body: "#16181d", wing: "#d4af37", sub: "#f0f6fc", helmet: "#f0f6fc" },
  { code: "JOR", body: "#f5c71a", wing: "#14161a", sub: "#dc2626", helmet: "#dc2626" },
  { code: "WIL", body: "#f4f6f9", wing: "#1d4ed8", sub: "#d97706", helmet: "#1d4ed8" },
  { code: "AST", body: "#00594f", wing: "#cedc00", sub: "#f0f6fc", helmet: "#cedc00" },
  { code: "ALP", body: "#ff4da6", wing: "#0077cc", sub: "#141820", helmet: "#f0f6fc" },
  { code: "VLT", body: "#6f42c1", wing: "#39d353", sub: "#f0f6fc", helmet: "#39d353" },
  { code: "COR", body: "#ff6b6b", wing: "#2b2d42", sub: "#edf2f4", helmet: "#edf2f4" }
];

var rivalSpecs = [
  { spd: 21.5, lane: -75, wear: 1.12, turbo: 1.22 },
  { spd: 21.1, lane: 65, wear: 0.98, turbo: 1.18 },
  { spd: 20.7, lane: -30, wear: 0.92, turbo: 1.17 },
  { spd: 20.3, lane: 95, wear: 0.92, turbo: 1.17 },
  { spd: 19.9, lane: -105, wear: 0.74, turbo: 1.15 },
  { spd: 19.5, lane: 20, wear: 0.74, turbo: 1.15 },
  { spd: 19.1, lane: -55, wear: 1.12, turbo: 1.22 },
  { spd: 21.3, lane: -15, wear: 0.98, turbo: 1.18 },
  { spd: 20.6, lane: 45, wear: 0.92, turbo: 1.17 },
  { spd: 19.8, lane: -88, wear: 0.74, turbo: 1.15 },
  { spd: 21.0, lane: 80, wear: 1.12, turbo: 1.22 },
  { spd: 20.2, lane: -65, wear: 0.98, turbo: 1.18 },
  { spd: 19.4, lane: 10, wear: 0.92, turbo: 1.17 },
  { spd: 21.4, lane: -42, wear: 1.10, turbo: 1.21 },
  { spd: 20.8, lane: 55, wear: 0.96, turbo: 1.18 },
  { spd: 20.4, lane: -95, wear: 0.88, turbo: 1.16 },
  { spd: 20.0, lane: 32, wear: 0.82, turbo: 1.16 },
  { spd: 19.6, lane: -20, wear: 0.76, turbo: 1.15 },
  { spd: 19.2, lane: 88, wear: 0.90, turbo: 1.17 }
];
