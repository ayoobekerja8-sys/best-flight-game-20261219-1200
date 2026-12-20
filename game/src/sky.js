// Sunset sky dome, layered sun glow, early stars, three cloud layers,
// distant birds and warm lighting.
import { CFG, PAL } from './config.js';
import { mulberry32, rngRange } from './random.js';

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#101736');
  grad.addColorStop(0.26, '#2c2a5e');
  grad.addColorStop(0.40, '#6e3a6e');
  grad.addColorStop(0.47, '#c65a4e');
  grad.addColorStop(0.505, '#f08a3c');
  grad.addColorStop(0.53, PAL.skyHorizon);
  grad.addColorStop(0.56, '#ffe9b0');
  grad.addColorStop(1.0, '#ffe9b0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.25, outer);
  grad.addColorStop(1, 'rgba(255,140,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function cloudTexture(seed, warm) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const rng = mulberry32(seed);
  const core = warm ? 'rgba(255,220,185,0.6)' : 'rgba(232,196,222,0.5)';
  const mid = warm ? 'rgba(255,170,140,0.3)' : 'rgba(190,150,200,0.26)';
  const edge = warm ? 'rgba(255,150,140,0)' : 'rgba(170,140,190,0)';
  for (let i = 0; i < 30; i++) {
    const x = 26 + rng() * 204, y = 42 + rng() * 44, r = 12 + rng() * 34;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, core);
    grad.addColorStop(0.7, mid);
    grad.addColorStop(1, edge);
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return new THREE.CanvasTexture(c);
}

function buildStars(scene, seed) {
  const rng = mulberry32(seed * 99991 + 3);
  for (const [count, size, opacity] of [[420, 1.6, 0.75], [180, 2.6, 0.9]]) {
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const e = 0.35 + rng() * 1.15; // elevation: upper sky only
      const r = 5800;
      pts[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pts[i * 3 + 1] = Math.sin(e) * r;
      pts[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({
      color: '#e8ecff', size, sizeAttenuation: false, transparent: true, opacity, fog: false, depthWrite: false,
    }));
    scene.add(stars);
  }
}

function buildBirds(scene, seed) {
  const rng = mulberry32(seed * 27183 + 7);
  const mat = new THREE.MeshBasicMaterial({ color: '#241e30', side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(3.6, 0.8);
  const flocks = [];
  const flockDefs = [
    { cx: -700, cz: -200, r: 340, y: 190, speed: 0.045, n: 7 },
    { cx: 500, cz: 500, r: 280, y: 160, speed: -0.055, n: 6 },
    { cx: -200, cz: -900, r: 420, y: 240, speed: 0.038, n: 8 },
    { cx: -780, cz: 60, r: 170, y: 118, speed: 0.06, n: 9 },
    { cx: -120, cz: -760, r: 300, y: 265, speed: -0.042, n: 7 },
  ];
  for (const def of flockDefs) {
    const birds = [];
    for (let i = 0; i < def.n; i++) {
      const bird = new THREE.Group();
      const wl = new THREE.Mesh(wingGeo, mat);
      wl.position.x = -1.8;
      const wr = new THREE.Mesh(wingGeo, mat);
      wr.position.x = 1.8;
      const wlPivot = new THREE.Group(); wlPivot.add(wl);
      const wrPivot = new THREE.Group(); wrPivot.add(wr);
      bird.add(wlPivot, wrPivot);
      const row = Math.floor((i + 1) / 2), side = i % 2 === 0 ? 1 : -1;
      bird.userData = { wlPivot, wrPivot, phase: rng() * 6.28, ox: side * row * 7, oz: row * 9, oy: (rng() - 0.5) * 4 };
      scene.add(bird);
      birds.push(bird);
    }
    flocks.push({ ...def, birds });
  }
  function tick(t) {
    for (const f of flocks) {
      const a = t * f.speed;
      const cx = f.cx + Math.cos(a) * f.r;
      const cz = f.cz + Math.sin(a) * f.r;
      const heading = Math.atan2(-Math.sin(a) * Math.sign(f.speed), -Math.cos(a) * Math.sign(f.speed));
      for (const b of f.birds) {
        const u = b.userData;
        const cos = Math.cos(heading), sin = Math.sin(heading);
        b.position.set(
          cx + u.ox * cos + u.oz * sin,
          f.y + u.oy + Math.sin(t * 0.9 + u.phase) * 1.6,
          cz - u.ox * sin + u.oz * cos
        );
        b.rotation.y = -heading;
        const flap = 0.18 + 0.5 * Math.sin(t * 6.5 + u.phase);
        u.wlPivot.rotation.z = flap;
        u.wrPivot.rotation.z = -flap;
      }
    }
  }
  return { tick };
}

export function buildSky(scene, seed) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false })
  );
  scene.add(dome);
  buildStars(scene, seed);

  const sunPos = new THREE.Vector3(CFG.sunDir.x, CFG.sunDir.y, CFG.sunDir.z).normalize().multiplyScalar(5200);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,190,110,0.55)', 'rgba(255,140,70,0.28)'),
    transparent: true, fog: false, depthWrite: false, opacity: 0.8,
  }));
  halo.position.copy(sunPos);
  halo.scale.set(2100, 2100, 1);
  scene.add(halo);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,244,200,1)', 'rgba(255,170,80,0.75)'),
    transparent: true, fog: false, depthWrite: false,
  }));
  sun.position.copy(sunPos);
  sun.scale.set(1050, 1050, 1);
  scene.add(sun);
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,255,240,1)', 'rgba(255,205,120,0.95)'),
    transparent: true, fog: false, depthWrite: false,
  }));
  sunCore.position.copy(sunPos);
  sunCore.scale.set(340, 340, 1);
  scene.add(sunCore);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,220,160,0.5)', 'rgba(255,170,90,0.18)'),
    transparent: true, fog: false, depthWrite: false, opacity: 0.5,
  }));
  flare.position.copy(sunPos);
  flare.scale.set(1700, 120, 1);
  scene.add(flare);

  const sunLight = new THREE.DirectionalLight(0xffb36b, 1.4);
  sunLight.position.set(CFG.sunDir.x * 1000, CFG.sunDir.y * 1000 + 220, CFG.sunDir.z * 1000);
  scene.add(sunLight);
  // soft sky-bounce fill from the south-east so shaded slopes stay readable
  const fill = new THREE.DirectionalLight(0xffd9b0, 0.38);
  fill.position.set(700, 420, 900);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0x8a7bd8, 0x3a4a3a, 0.65));
  scene.add(new THREE.AmbientLight(0xffe0b8, 0.18));

  scene.fog = new THREE.Fog(0xe59a63, 1050, 5600);

  const rng = mulberry32(seed * 15485863 + 3);
  const texWarmA = cloudTexture(seed * 7 + 1, true);
  const texWarmB = cloudTexture(seed * 7 + 2, true);
  const texCool = cloudTexture(seed * 7 + 3, false);
  const layers = [
    { n: 13, yLo: 250, yHi: 340, wLo: 420, wHi: 760, opacity: 0.78, dLo: 1100, tex: [texWarmA, texWarmB] },
    { n: 18, yLo: 380, yHi: 520, wLo: 380, wHi: 720, opacity: 0.85, dLo: 700, tex: [texWarmB, texCool] },
    { n: 12, yLo: 560, yHi: 740, wLo: 650, wHi: 1150, opacity: 0.5, dLo: 900, tex: [texCool] },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: layer.tex[i % layer.tex.length], transparent: true, depthWrite: false, opacity: layer.opacity,
      }));
      const a = rng() * Math.PI * 2;
      const d = rngRange(rng, layer.dLo, 3000);
      sp.position.set(Math.cos(a) * d, rngRange(rng, layer.yLo, layer.yHi), Math.sin(a) * d);
      const w = rngRange(rng, layer.wLo, layer.wHi);
      sp.scale.set(w, w * 0.32, 1);
      scene.add(sp);
    }
  }
  const birds = buildBirds(scene, seed);
  return { sunLight, tick: birds.tick };
}
