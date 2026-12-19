// Flight model: throttle, pitch, roll-to-turn, stall, terrain/water contact,
// plus a gusting sunset breeze and the volcano thermal.
import { CFG } from './config.js';
import { judgeTouchdown } from './mission.js';

export function newFlightState() {
  return {
    pos: new THREE.Vector3(CFG.start.x, CFG.start.y, CFG.start.z),
    prevPos: new THREE.Vector3(CFG.start.x, CFG.start.y, CFG.start.z),
    heading: THREE.MathUtils.degToRad(CFG.start.headingDeg),
    headingDeg: CFG.start.headingDeg,
    pitch: 0,
    roll: 0,
    speed: CFG.start.speed,
    throttle: CFG.start.throttle,
    vy: 0,
    stalled: false,
    grounded: false,
    t: 0,
    windFromDeg: CFG.wind.baseFromDeg,
    windKt: 6,
    thermal: false,
    thermalLift: 0,
  };
}

// Deterministic breeze: direction swings slowly, speed gusts in slow waves.
export function windAt(t) {
  const fromDeg = ((CFG.wind.baseFromDeg + Math.sin(t * 0.045) * CFG.wind.swingDeg) % 360 + 360) % 360;
  const speed = Math.max(1.2, CFG.wind.baseSpeed + Math.sin(t * 0.11 + 1.3) * CFG.wind.gustAmp);
  return { fromDeg, speed };
}

// Rising air over the volcano crater.
export function thermalLiftAt(pos) {
  const dx = pos.x - CFG.volcano.x, dz = pos.z - CFG.volcano.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const R = CFG.thermal.radius;
  if (dist >= R || pos.y >= CFG.thermal.ceiling) return 0;
  const horiz = 1 - dist / R;
  const vert = THREE.MathUtils.clamp((CFG.thermal.ceiling - pos.y) / 200, 0.25, 1);
  return CFG.thermal.maxLift * horiz * vert;
}

// input: { pitch: -1..1 (positive = nose up), roll: -1..1 (positive = bank right),
//          throttleDelta: -1..1, boost: bool, brake: bool }
// Returns event: null | 'crash' | 'landed-smooth' | 'landed-firm'
export function stepFlight(state, input, dt, terrainHeight) {
  state.prevPos.copy(state.pos);
  state.t += dt;

  state.throttle = THREE.MathUtils.clamp(state.throttle + input.throttleDelta * dt * 0.55, 0, 1);

  // pitch with stall behaviour: slow flight drops the nose
  state.stalled = state.speed < CFG.stallSpeed;
  let pitchInput = input.pitch;
  if (state.stalled) pitchInput = Math.min(pitchInput, -0.55);
  state.pitch = THREE.MathUtils.clamp(
    state.pitch + pitchInput * CFG.pitchRate * dt - state.pitch * dt * 0.35,
    -CFG.maxPitch, CFG.maxPitch
  );

  // roll eases toward the input; bank turns the plane
  const rollTarget = input.roll * CFG.maxRoll;
  state.roll += (rollTarget - state.roll) * Math.min(1, dt * 4.2);
  const speedFactor = THREE.MathUtils.clamp(state.speed / 45, 0.35, 1.25);
  state.heading += Math.sin(state.roll) * CFG.turnK * speedFactor * dt;
  state.headingDeg = ((THREE.MathUtils.radToDeg(state.heading) % 360) + 360) % 360;

  // speed: thrust vs drag, pitch trades speed for height
  let accel = state.throttle * CFG.thrustAccel - CFG.dragK * state.speed * state.speed;
  accel -= Math.sin(state.pitch) * 9.5;
  if (input.boost) accel += CFG.boostAccel;
  if (input.brake) accel -= CFG.brakeAccel;
  state.speed = THREE.MathUtils.clamp(state.speed + accel * dt, 0, CFG.maxSpeed);

  // velocity along heading/pitch
  const fwd = new THREE.Vector3(
    Math.sin(state.heading) * Math.cos(state.pitch),
    Math.sin(state.pitch),
    -Math.cos(state.heading) * Math.cos(state.pitch)
  );
  state.vy = fwd.y * state.speed;
  if (state.stalled) state.vy -= (CFG.stallSpeed - state.speed) * 0.35 + CFG.gravitySink;
  state.pos.addScaledVector(fwd, state.speed * dt);
  if (state.stalled) state.pos.y -= ((CFG.stallSpeed - state.speed) * 0.35 + CFG.gravitySink) * dt;

  // breeze: drifts the plane downwind (partial, arcade feel)
  const wind = windAt(state.t);
  state.windFromDeg = wind.fromDeg;
  state.windKt = Math.round(wind.speed * 1.944);
  const toRad = THREE.MathUtils.degToRad((wind.fromDeg + 180) % 360);
  state.pos.x += Math.sin(toRad) * wind.speed * 0.55 * dt;
  state.pos.z += -Math.cos(toRad) * wind.speed * 0.55 * dt;
  // gentle gust bobbing
  state.pos.y += Math.sin(state.t * 2.3) * wind.speed * 0.045 * dt;

  // volcano thermal: free lift in the rising column over the crater
  const lift = thermalLiftAt(state.pos);
  state.thermalLift = lift;
  state.thermal = lift > 1.0;
  if (lift > 0) {
    state.pos.y += lift * dt;
    state.vy += lift;
  }

  // world bounds: gentle push back inside
  const lim = CFG.worldSize / 2 - 60;
  state.pos.x = THREE.MathUtils.clamp(state.pos.x, -lim, lim);
  state.pos.z = THREE.MathUtils.clamp(state.pos.z, -lim, lim);
  state.pos.y = Math.min(state.pos.y, 420);

  // ground / water contact
  const groundY = Math.max(terrainHeight(state.pos.x, state.pos.z), CFG.seaLevel);
  const gearY = groundY + 1.6; // wheel bottoms + runway slab thickness
  if (state.pos.y <= gearY) {
    state.pos.y = gearY;
    const verdict = judgeTouchdown(state);
    if (verdict === 'smooth') return 'landed-smooth';
    if (verdict === 'firm') return 'landed-firm';
    return 'crash';
  }
  return null;
}
