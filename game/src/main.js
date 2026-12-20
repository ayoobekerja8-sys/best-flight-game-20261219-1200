// Cincin Langit Senja — boot, fixed-step loop, state machine, chase camera.
import { CFG } from './config.js';
import { buildTerrain, terrainHeight } from './terrain.js';
import { buildSky } from './sky.js';
import { buildPlane } from './plane.js';
import { buildMission, refreshRingColors, checkRingCrossing, activeTarget } from './mission.js';
import { newFlightState, stepFlight } from './flight.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || CFG.seedDefault;
const shotName = params.get('shot');
const shotMode = Boolean(shotName);

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: shotMode });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.07;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 12000);

const sky = buildSky(scene, seed);
const terrain = buildTerrain(scene, seed);
const mission = buildMission(scene);
const plane = buildPlane();
scene.add(plane.group);

const hud = createHud();
const input = createInput(canvas);
const audio = createAudio();

const state = newFlightState();
const game = {
  mode: 'title', // title | fly | win | lose | paused
  ringIndex: 0,
  score: 0,
  elapsed: 0,
  target: activeTarget(mission, 0),
  winStars: 0,
  landingBonus: 0,
  timeBonus: 0,
  loseReason: '',
};

// wingtip vapour trails + boost speed streaks (Points systems)
const TRAIL_N = 110;
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const DOT_TEX = dotTexture();
function makeTrail() {
  const pos = new Float32Array(TRAIL_N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color: '#ffe9d0', size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0.18,
    map: DOT_TEX, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, pos, geo };
}
const trailL = makeTrail(), trailR = makeTrail();
let trailPrefilled = false;
function wingtip(side) {
  const v = new THREE.Vector3(side * 6.25, 0.55, -0.6);
  return plane.group.localToWorld(v);
}
function pushTrail(trail, p) {
  trail.pos.copyWithin(3, 0, (TRAIL_N - 1) * 3);
  trail.pos[0] = p.x; trail.pos[1] = p.y; trail.pos[2] = p.z;
  trail.geo.attributes.position.needsUpdate = true;
}
function prefillTrails() {
  // deterministic arc behind the plane so stills show motion
  const fwd = new THREE.Vector3(Math.sin(state.heading), 0, -Math.cos(state.heading));
  const right = new THREE.Vector3(Math.cos(state.heading), 0, Math.sin(state.heading));
  for (const [trail, side] of [[trailL, -1], [trailR, 1]]) {
    const tip = wingtip(side);
    for (let i = 0; i < TRAIL_N; i++) {
      const d = i * 1.15;
      const p = tip.clone().addScaledVector(fwd, -d)
        .addScaledVector(right, Math.sin(i * 0.05) * side * 1.4 * (i / TRAIL_N));
      p.y += Math.sin(i * 0.07) * 0.5 * (i / TRAIL_N) + i * 0.012;
      trail.pos[i * 3] = p.x; trail.pos[i * 3 + 1] = p.y; trail.pos[i * 3 + 2] = p.z;
    }
    trail.geo.attributes.position.needsUpdate = true;
  }
}
const STREAK_N = 80;
const streakPos = new Float32Array(STREAK_N * 3);
const streakGeo = new THREE.BufferGeometry();
streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
const streakMat = new THREE.PointsMaterial({
  color: '#fff3d8', size: 1.9, sizeAttenuation: true, transparent: true, opacity: 0,
  map: DOT_TEX, blending: THREE.AdditiveBlending, depthWrite: false,
});
const streaks = new THREE.Points(streakGeo, streakMat);
streaks.frustumCulled = false;
scene.add(streaks);
let streakSeed = 987;
const srnd = () => { streakSeed = (streakSeed * 1103515245 + 12345) % 2147483648; return streakSeed / 2147483648; };
function resetStreak(i, spread) {
  const fwd = new THREE.Vector3(Math.sin(state.heading), Math.sin(state.pitch) * 0.4, -Math.cos(state.heading));
  const right = new THREE.Vector3(Math.cos(state.heading), 0, Math.sin(state.heading));
  const p = state.pos.clone().addScaledVector(fwd, 6 + srnd() * spread)
    .addScaledVector(right, (srnd() - 0.5) * 46);
  p.y += (srnd() - 0.5) * 22;
  streakPos[i * 3] = p.x; streakPos[i * 3 + 1] = p.y; streakPos[i * 3 + 2] = p.z;
}
for (let i = 0; i < STREAK_N; i++) resetStreak(i, 70);

const camPos = new THREE.Vector3(-290, 84, 360);
let framesRendered = 0;
let propAngle = 0;
let worldT = 0;      // animation clock for birds, boats, lighthouse, ring pulse
let wasThermal = false;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const cockpit = document.getElementById('cockpit');
  cockpit.width = Math.min(1100, Math.round(w * 0.92));
  cockpit.height = 118;
}
window.addEventListener('resize', resize);
resize();

function showPanel(id) {
  for (const p of ['panel-title', 'panel-win', 'panel-lose', 'panel-pause']) {
    document.getElementById(p).style.display = p === id ? 'flex' : 'none';
  }
  document.getElementById('hud').style.display = id === 'panel-title' ? 'none' : 'block';
}

function resetGame() {
  const fresh = newFlightState();
  Object.assign(state, fresh);
  state.pos.copy(fresh.pos);
  state.prevPos.copy(fresh.prevPos);
  game.ringIndex = 0;
  game.score = 0;
  game.elapsed = 0;
  game.winStars = 0;
  game.landingBonus = 0;
  game.timeBonus = 0;
  game.loseReason = '';
  wasThermal = false;
  game.target = activeTarget(mission, 0);
  refreshRingColors(mission, 0);
  snapCamera();
}

function startFlight() {
  audio.ensure();
  resetGame();
  game.mode = 'fly';
  showPanel(null);
  hud.setMessage('Fly through Ring 1 — follow the gold arrow!', true);
}

function endWin(kind) {
  game.mode = 'win';
  game.landingBonus = kind === 'landed-smooth' ? 150 : 80;
  game.timeBonus = Math.max(0, Math.round((CFG.timeLimit - game.elapsed) * 2));
  game.score = game.ringIndex * 100 + game.landingBonus + game.timeBonus;
  game.winStars = game.score >= 1000 ? 3 : game.score >= 800 ? 2 : 1;
  audio.thump();
  audio.finalChime();
  document.getElementById('win-score').textContent = `Score ${game.score}`;
  document.getElementById('win-detail').textContent =
    `Rings ${game.ringIndex * 100} · Landing +${game.landingBonus} · Time +${game.timeBonus} · ${hud.fmtTime(game.elapsed)}`;
  document.getElementById('win-stars').textContent = '★'.repeat(game.winStars) + '☆'.repeat(3 - game.winStars);
  showPanel('panel-win');
}

function endLose(reason) {
  game.mode = 'lose';
  game.loseReason = reason;
  audio.crash();
  document.getElementById('lose-reason').textContent = reason;
  document.getElementById('lose-score').textContent =
    `Rings cleared ${game.ringIndex}/8 · Score ${game.ringIndex * 100} · ${hud.fmtTime(game.elapsed)}`;
  showPanel('panel-lose');
}

function snapCamera() {
  const back = new THREE.Vector3(
    -Math.sin(state.heading) * Math.cos(state.pitch),
    0.32 - Math.sin(state.pitch) * 0.6,
    Math.cos(state.heading) * Math.cos(state.pitch)
  );
  camPos.copy(state.pos).addScaledVector(back, 17);
  camPos.y = Math.max(camPos.y, state.pos.y + 3.2);
}

function updateCamera(dt) {
  const back = new THREE.Vector3(
    -Math.sin(state.heading) * Math.cos(state.pitch),
    0.30 - Math.sin(state.pitch) * 0.55,
    Math.cos(state.heading) * Math.cos(state.pitch)
  );
  const want = state.pos.clone().addScaledVector(back, 17);
  want.y = Math.max(want.y, state.pos.y + 3.0);
  const groundY = Math.max(terrainHeight(want.x, want.z), 0) + 2.2;
  want.y = Math.max(want.y, groundY);
  camPos.lerp(want, Math.min(1, dt * 5.5));
  camera.position.copy(camPos);
  const look = state.pos.clone();
  look.x += Math.sin(state.heading) * 26;
  look.z += -Math.cos(state.heading) * 26;
  look.y += Math.sin(state.pitch) * 14 + 1.2;
  camera.lookAt(look);
}

function syncPlaneMesh() {
  plane.group.position.copy(state.pos);
  plane.group.rotation.order = 'YXZ';
  plane.group.rotation.y = -state.heading;
  plane.group.rotation.x = -state.pitch;
  plane.group.rotation.z = -state.roll;
  plane.prop.rotation.z = propAngle;
  // prop blur disc fades in with throttle
  const blurOn = state.throttle > 0.08;
  plane.blur.visible = blurOn;
  plane.blurRim.visible = blurOn;
  plane.blur.material.opacity = 0.05 + state.throttle * 0.15;
}

function updateArrow() {
  const t = game.target;
  const ahead = new THREE.Vector3(
    state.pos.x + Math.sin(state.heading) * 20,
    state.pos.y + 4.0,
    state.pos.z - Math.cos(state.heading) * 20
  );
  mission.arrow.position.copy(ahead);
  mission.arrow.lookAt(t.x, t.y, t.z);
  mission.arrow.rotateX(Math.PI / 2);
  mission.arrow.visible = game.mode === 'fly';
}

function step(dt) {
  if (game.mode !== 'fly') return;
  game.elapsed += dt;
  if (game.elapsed >= CFG.timeLimit) {
    endLose('The sun set before you landed. Time is up!');
    return;
  }
  const inp = input.read();
  const event = stepFlight(state, inp, dt, terrainHeight);
  audio.setEngine(state.throttle, state.speed);
  if (state.thermal && !wasThermal) {
    hud.setMessage('Thermal lift! Rising air over the volcano — free climb!');
  }
  wasThermal = state.thermal;

  if (game.ringIndex < mission.rings.length) {
    const ring = mission.rings[game.ringIndex];
    if (checkRingCrossing(ring, state.prevPos, state.pos)) {
      game.ringIndex += 1;
      game.score = game.ringIndex * 100;
      mission.burst(ring);
      audio.ringChime();
      refreshRingColors(mission, game.ringIndex);
      game.target = activeTarget(mission, game.ringIndex);
      hud.setMessage(game.ringIndex < 8
        ? `Ring ${game.ringIndex} clear! Next: Ring ${game.ringIndex + 1}`
        : 'All rings clear! Land on the runway island, heading west.');
    }
  }

  if (event === 'crash') {
    endLose(game.ringIndex < 8
      ? 'You crashed. Ease off near the ground and watch your speed.'
      : 'That landing was too rough. Come in slow, level, along the strip.');
  } else if (event === 'landed-smooth' || event === 'landed-firm') {
    if (game.ringIndex >= 8) {
      state.speed = 0;
      endWin(event);
    } else {
      endLose('You landed before clearing all 8 rings. The mission needs every ring first.');
    }
  }
}

let last = performance.now();
let acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const frameDt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!shotMode) {
    if (input.consume('start')) {
      if (game.mode === 'title' || game.mode === 'win' || game.mode === 'lose') startFlight();
      else if (game.mode === 'paused') { game.mode = 'fly'; showPanel(null); }
    }
    if (input.consume('restart')) startFlight();
    if (input.consume('pause')) {
      if (game.mode === 'fly') { game.mode = 'paused'; showPanel('panel-pause'); }
      else if (game.mode === 'paused') { game.mode = 'fly'; showPanel(null); }
    }
    if (input.consume('mute')) {
      const m = audio.toggleMute();
      hud.setMessage(m ? 'Sound off' : 'Sound on');
    }
    acc += frameDt;
    const fixed = 1 / 60;
    let guard = 0;
    while (acc >= fixed && guard < 6) {
      step(fixed);
      acc -= fixed;
      guard += 1;
    }
    if (game.mode === 'fly') propAngle += frameDt * (6 + state.throttle * 55);
    else if (game.mode === 'title') {
      // gentle title orbit: slow drift above the rice island
      const t = now / 1000;
      state.pos.set(-560 + Math.cos(t * 0.07) * 60, 86, 280 + Math.sin(t * 0.07) * 60);
      state.heading = THREE.MathUtils.degToRad(266);
      state.headingDeg = 266;
      propAngle += frameDt * 20;
    }
  } else {
    propAngle = 0.6; // fixed for deterministic shots
  }

  // ambient world animation (fixed clock in shot mode for stable screenshots)
  worldT = shotMode ? 12.5 : worldT + frameDt;
  sky.tick(worldT);
  terrain.tick(worldT);
  mission.tick(worldT);

  syncPlaneMesh();
  updateArrow();
  // trails + speed streaks
  if (shotMode) {
    if (!trailPrefilled) { prefillTrails(); trailPrefilled = true; }
    streakMat.opacity = state.speed > 48 ? 0.25 : 0;
  } else if (game.mode === 'fly') {
    pushTrail(trailL, wingtip(-1));
    pushTrail(trailR, wingtip(1));
    const boosting = state.speed > 60;
    streakMat.opacity += ((boosting ? 0.55 : 0) - streakMat.opacity) * Math.min(1, frameDt * 6);
    if (streakMat.opacity > 0.02) {
      const fwd = new THREE.Vector3(Math.sin(state.heading), Math.sin(state.pitch) * 0.4, -Math.cos(state.heading));
      for (let i = 0; i < STREAK_N; i++) {
        streakPos[i * 3] -= fwd.x * state.speed * 1.5 * frameDt;
        streakPos[i * 3 + 1] -= fwd.y * state.speed * 1.5 * frameDt;
        streakPos[i * 3 + 2] -= fwd.z * state.speed * 1.5 * frameDt;
        const dx = streakPos[i * 3] - state.pos.x, dy = streakPos[i * 3 + 1] - state.pos.y, dz = streakPos[i * 3 + 2] - state.pos.z;
        if (dx * dx + dy * dy + dz * dz > 90 * 90) resetStreak(i, 30);
      }
      streakGeo.attributes.position.needsUpdate = true;
    }
  }
  if (shotMode && shotName === 'win') {
    // front-quarter view, plane low-left in frame so it stays clear of the panel
    camera.position.set(state.pos.x - 20, state.pos.y + 4.5, state.pos.z + 16);
    camera.lookAt(state.pos.x + 12, state.pos.y + 11, state.pos.z - 4);
  } else if (shotMode) {
    const fwd = new THREE.Vector3(Math.sin(state.heading), 0, -Math.cos(state.heading));
    const right = new THREE.Vector3(Math.cos(state.heading), 0, Math.sin(state.heading));
    if (shotName === 'cover') {
      // three-quarter rear-side view: banking plane low-left, big gold ring
      // framing the sun ahead, terraces and glitter path below
      camera.position.copy(state.pos).addScaledVector(fwd, -21).addScaledVector(right, 10);
      camera.position.y = state.pos.y + 3.5;
      const ring = mission.rings[0];
      const look = new THREE.Vector3(ring.x, ring.y + 2, ring.z).lerp(state.pos, 0.28);
      camera.lookAt(look);
    } else if (shotName === 'ring') {
      // raised camera looking down the volcano's south slope so the full
      // glowing crater + lava flow sit centre-frame above the cockpit
      camera.position.copy(state.pos).addScaledVector(fwd, -24).addScaledVector(right, 12);
      camera.position.y = state.pos.y + 4;
      const look = new THREE.Vector3(CFG.volcano.x, 168, CFG.volcano.z).lerp(state.pos, 0.3);
      camera.lookAt(look);
    } else {
      snapCamera();
      camera.position.copy(camPos);
      const look = state.pos.clone();
      look.x += Math.sin(state.heading) * 26;
      look.z += -Math.cos(state.heading) * 26;
      look.y += Math.sin(state.pitch) * 14 + 1.2;
      camera.lookAt(look);
    }
  } else {
    updateCamera(frameDt);
  }
  hud.update(state, game);
  renderer.render(scene, camera);
  framesRendered += 1;
  if (shotMode && framesRendered >= 8) window.__shotReady = true;
}

// buttons
document.getElementById('btn-start').addEventListener('click', startFlight);
document.getElementById('btn-again-win').addEventListener('click', startFlight);
document.getElementById('btn-again-lose').addEventListener('click', startFlight);
document.getElementById('btn-resume').addEventListener('click', () => { game.mode = 'fly'; showPanel(null); });

if (shotMode && stageShot(shotName, state, game)) {
  refreshRingColors(mission, game.ringIndex);
  game.target = activeTarget(mission, game.ringIndex);
  if (game.mode === 'win') {
    document.getElementById('win-score').textContent = `Score ${game.score}`;
    document.getElementById('win-detail').textContent =
      `Rings 800 · Landing +${game.landingBonus} · Time +${game.timeBonus} · ${hud.fmtTime(game.elapsed)}`;
    document.getElementById('win-stars').textContent = '★'.repeat(game.winStars) + '☆'.repeat(3 - game.winStars);
    showPanel('panel-win');
  } else {
    showPanel(null);
    hud.setMessage(game.ringIndex < 8 ? `Ring ${game.ringIndex + 1} ahead — thread the gold ring!` : 'Final approach — runway ahead, land gently.', true);
  }
  snapCamera();
} else {
  showPanel('panel-title');
}

window.__game = { state, game, mission, startFlight };
requestAnimationFrame(loop);
