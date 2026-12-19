// Keyboard + mouse input. Arrows pitch/roll, W/S throttle, mouse steers.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const events = { start: false, restart: false, pause: false, mute: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Enter') events.start = true;
    if (e.code === 'KeyR') events.restart = true;
    if (e.code === 'KeyP') events.pause = true;
    if (e.code === 'KeyM') events.mute = true;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });
  canvas.addEventListener('mousedown', () => { events.start = true; });

  function read() {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has('ArrowUp')) pitch -= 1;    // push stick: nose down
    if (keys.has('ArrowDown')) pitch += 1;  // pull stick: nose up
    if (keys.has('ArrowLeft')) roll -= 1;
    if (keys.has('ArrowRight')) roll += 1;
    if (keys.has('KeyW')) throttleDelta += 1;
    if (keys.has('KeyS')) throttleDelta -= 1;
    if (mouse.active && pitch === 0 && roll === 0) {
      const dead = 0.08;
      if (Math.abs(mouse.y) > dead) pitch = -mouse.y * 0.9;
      if (Math.abs(mouse.x) > dead) roll = mouse.x * 0.95;
    }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttleDelta,
      boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      brake: keys.has('Space'),
    };
  }

  function consume(name) {
    const v = events[name];
    events[name] = false;
    return v;
  }

  return { read, consume, events };
}
