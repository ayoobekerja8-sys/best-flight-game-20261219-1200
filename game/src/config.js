// Cincin Langit Senja — tuning constants and the sunset palette.
export const CFG = {
  seedDefault: 7,
  worldSize: 4200,          // terrain spans [-2100, 2100] on x and z
  terrainSegs: 240,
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
  // volcano (north-west of centre) and its rising thermal
  volcano: { x: -350, z: -1050, r: 430, h: 240 },
  thermal: { radius: 300, maxLift: 9, ceiling: 340 },
  // prevailing sunset breeze: from the north-west, gusting slowly
  wind: { baseFromDeg: 315, swingDeg: 28, baseSpeed: 3.2, gustAmp: 1.6 },
};

export const PAL = {
  skyTop: '#26315e',
  skyMid: '#7a4a7e',
  skyLow: '#e2703a',
  skyHorizon: '#ffc46b',
  sun: '#ffd98a',
  seaShallow: '#2395ad',
  seaDeep: '#0f3d63',
  sand: '#f0dca0',
  grass: '#3f8f3f',
  grassDark: '#2c6630',
  riceA: '#8fe34f',
  riceB: '#14b8a6',
  riceC: '#2f9e44',
  riceWater: '#a8d8f0',
  riceLine: '#14532d',
  rock: '#7a5c44',
  rockDark: '#57402f',
  volcano: '#4a3428',
  basalt: '#2e211c',
  crater: '#ff7a33',
  lava: '#ff9a3c',
  planeCream: '#f6e7c8',
  planeOrange: '#e2703a',
  planeDark: '#3a3f4a',
  ringGold: '#ffc233',
  ringDone: '#3fae6a',
  ringWait: '#8a93a8',
  runway: '#3c4048',
  runwayLine: '#f4f1e6',
  hudInk: '#ffe9b8',
  roof: '#b5563c',
  lampWarm: '#ffca7a',
};
