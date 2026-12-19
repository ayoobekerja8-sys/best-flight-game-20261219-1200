// Cincin Langit Senja — tuning constants and the sunset palette.
export const CFG = {
  seedDefault: 7,
  worldSize: 4200,          // terrain spans [-2100, 2100] on x and z
  terrainSegs: 160,
  seaLevel: 0,
  timeLimit: 240,           // seconds
  ringRadius: 16,
  ringTube: 1.1,
  // flight model
  maxSpeed: 88,             // m/s
  stallSpeed: 23,
  thrustAccel: 26,
  dragK: 0.0038,
  pitchRate: 0.85,          // rad/s at full input
  rollRate: 2.2,
  maxPitch: 0.62,
  maxRoll: 1.05,
  turnK: 0.62,              // turn rate = sin(roll) * turnK * speedFactor
  boostAccel: 7,
  brakeAccel: 16,
  gravitySink: 2.2,         // gentle sink when slow
  start: { x: -250, y: 72, z: 320, headingDeg: 268, speed: 42, throttle: 0.62 },
  // runway: strip along heading 270 (west), on the south island
  runway: { x0: 150, x1: -250, z: 800, width: 30, headingDeg: 270, y: 14 },
  sunDir: { x: -0.90, y: 0.11, z: -0.34 }, // low in the west, slightly north
};

export const PAL = {
  skyTop: '#26315e',
  skyMid: '#7a4a7e',
  skyLow: '#e2703a',
  skyHorizon: '#ffc46b',
  sun: '#ffd98a',
  seaShallow: '#2395ad',
  seaDeep: '#0f3d63',
  sand: '#e6cf8e',
  grass: '#3f8f3f',
  grassDark: '#2c6630',
  riceA: '#57b53e',
  riceB: '#2f9e7a',
  riceLine: '#1f6a42',
  rock: '#6a5a4c',
  volcano: '#4a3830',
  crater: '#ff7a33',
  planeCream: '#f6e7c8',
  planeOrange: '#e2703a',
  planeDark: '#3a3f4a',
  ringGold: '#ffc233',
  ringDone: '#3fae6a',
  ringWait: '#8a93a8',
  runway: '#3c4048',
  runwayLine: '#f4f1e6',
  hudInk: '#ffe9b8',
};
