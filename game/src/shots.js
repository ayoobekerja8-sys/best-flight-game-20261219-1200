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
    // close behind ring 1 on the sunset line: the big gold ring frames the
    // sun, rice terraces below, plane banking three-quarter to camera
    set(-606, 74, 255, 291, 0.03, -0.4, 54, 0.7);
    game.ringIndex = 0; game.score = 0; game.elapsed = 9; game.mode = 'fly';
  } else if (name === 'ring') {
    // high south of the volcano, banking north: the whole glowing crater
    // and its lava flow in frame, ring 4 beyond the rim
    set(-318, 296, -598, 358, -0.05, 0.42, 52, 0.72);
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
