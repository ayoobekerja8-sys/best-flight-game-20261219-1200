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
  };

  if (name === 'cover') {
    // heading west into the sunset toward ring 1 over the rice island
    set(-360, 74, 300, 266, 0.02, -0.06, 46, 0.66);
    game.ringIndex = 0; game.score = 0; game.elapsed = 9; game.mode = 'fly';
  } else if (name === 'ring') {
    // banking through ring 4 with the volcano beyond
    set(-430, 150, -1015, 82, 0.03, 0.55, 52, 0.72);
    game.ringIndex = 3; game.score = 300; game.elapsed = 96; game.mode = 'fly';
  } else if (name === 'landing') {
    // short final: runway strip and edge lights straight ahead
    set(320, 34, 800, 270, -0.045, 0.0, 31, 0.34);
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
