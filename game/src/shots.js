// Deterministic screenshot staging (?shot=cover|ring|landing|win&seed=7).
import { CFG } from './config.js';

export function stageShot(name, state, game) {
  const set = (x, y, z, headingDeg, pitch, roll, speed, throttle) => {
    state.pos.set(x, y, z);
    state.prevPos.copy(state.pos);
    state.heading = THREE.MathUtils.degToRad(headingDeg);
    state.headingDeg = headingDeg;
    state.pitch = pitch;
    state.roll = roll;
    state.speed = speed;
    state.throttle = throttle;
    state.vy = Math.sin(pitch) * speed;
    state.stalled = false;
    state.t = 40;
    state.windFromDeg = 318;
    state.windKt = 7;
    state.thermal = false;
    state.thermalLift = 0;
  };

  if (name === 'cover') {
    // north-west into the sunset: ring 1 big ahead, rice terraces below-left,
    // the volcano silhouetted on the right horizon
    set(-560, 122, 390, 328, 0.01, -0.10, 46, 0.66);
    game.ringIndex = 0; game.score = 0; game.elapsed = 9; game.mode = 'fly';
  } else if (name === 'ring') {
    // banking north over the volcano's south slope, riding its thermal,
    // crater glowing ahead with ring 4 beyond the rim
    set(-285, 242, -865, 357, 0.02, 0.5, 52, 0.72);
    state.thermal = true; state.thermalLift = 3.4;
    game.ringIndex = 3; game.score = 300; game.elapsed = 96; game.mode = 'fly';
  } else if (name === 'landing') {
    // short final: runway strip ahead, lighthouse and lamplit village to the right
    set(350, 37, 800, 270, -0.045, 0.0, 31, 0.34);
    game.ringIndex = 8; game.score = 800; game.elapsed = 168; game.mode = 'fly';
  } else if (name === 'win') {
    set(-30, CFG.runway.y + 1.6, 800, 270, 0, 0, 0, 0);
    game.ringIndex = 8; game.score = 1185; game.elapsed = 171; game.mode = 'win';
    game.winStars = 3; game.landingBonus = 150; game.timeBonus = 135;
  } else {
    return false;
  }
  return true;
}
