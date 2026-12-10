var weatherDefs = {
  clear: { label: "晴天", grip: 1.00, steerMul: 1.00, wear: 1.00, topMul: 1.00, turboMul: 1.00, road: "#343942", grass: "#26632b", tint: "rgba(255,235,170,0.02)", sprayRate: 0 },
  cloudy: { label: "曇", grip: 0.95, steerMul: 0.95, wear: 0.96, topMul: 0.99, turboMul: 0.96, road: "#2d323b", grass: "#24572a", tint: "rgba(20,25,34,0.16)", sprayRate: 0 },
  rain: { label: "雨", grip: 0.78, steerMul: 0.64, wear: 0.78, topMul: 0.93, turboMul: 0.35, road: "#212934", grass: "#1c4524", tint: "rgba(18,36,62,0.30)", sprayRate: 1 },
  heavy_rain: { label: "大雨", grip: 0.60, steerMul: 0.44, wear: 0.65, topMul: 0.86, turboMul: 0.06, road: "#161d26", grass: "#133019", tint: "rgba(8,18,34,0.52)", sprayRate: 2 }
};

var weatherOrder = ["clear", "cloudy", "rain", "heavy_rain"];

var partsCatalog = {
  tireCompounds: [],
  suspensions: [],
  wings: [],
  engines: [],
  chassis: [],
  turbos: []
};

var defaultSetup = {
  tireCompound: "standard",
  suspensionStiffness: 0,
  wingAngle: 0,
  engineMode: "standard",
  chassisSpec: "standard",
  turboSpec: "standard"
};
