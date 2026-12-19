// Sunset sky dome, low sun with glow, procedural clouds, warm lighting.
import { CFG, PAL } from './config.js';
import { mulberry32, rngRange } from './random.js';

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1c2850');
  grad.addColorStop(0.30, '#39457a');
  grad.addColorStop(0.42, '#8a557e');
  grad.addColorStop(0.485, PAL.skyLow);
  grad.addColorStop(0.52, PAL.skyHorizon);
  grad.addColorStop(0.56, '#ffe3a3');
  grad.addColorStop(1.0, '#ffe3a3');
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

function cloudTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const rng = mulberry32(seed);
  for (let i = 0; i < 26; i++) {
    const x = 30 + rng() * 196, y = 48 + rng() * 36, r = 14 + rng() * 30;
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(255,214,178,0.55)');
    grad.addColorStop(0.7, 'rgba(255,170,150,0.28)');
    grad.addColorStop(1, 'rgba(255,150,140,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return new THREE.CanvasTexture(c);
}

export function buildSky(scene, seed) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false })
  );
  scene.add(dome);

  const sunPos = new THREE.Vector3(CFG.sunDir.x, CFG.sunDir.y, CFG.sunDir.z).normalize().multiplyScalar(5200);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,244,200,1)', 'rgba(255,170,80,0.75)'),
    transparent: true, fog: false, depthWrite: false,
  }));
  sun.position.copy(sunPos);
  sun.scale.set(950, 950, 1);
  scene.add(sun);
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,255,235,1)', 'rgba(255,200,110,0.9)'),
    transparent: true, fog: false, depthWrite: false,
  }));
  sunCore.position.copy(sunPos);
  sunCore.scale.set(300, 300, 1);
  scene.add(sunCore);

  const sunLight = new THREE.DirectionalLight(0xffb36b, 1.35);
  sunLight.position.set(CFG.sunDir.x * 1000, CFG.sunDir.y * 1000 + 220, CFG.sunDir.z * 1000);
  scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x8a7bd8, 0x3a4a3a, 0.5));
  scene.add(new THREE.AmbientLight(0xffe0b8, 0.15));

  scene.fog = new THREE.Fog(0xd97a52, 1800, 5600);

  const rng = mulberry32(seed * 15485863 + 3);
  const texA = cloudTexture(seed * 7 + 1);
  const texB = cloudTexture(seed * 7 + 2);
  for (let i = 0; i < 42; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: i % 2 ? texA : texB, transparent: true, depthWrite: false, opacity: 0.85,
    }));
    const a = rng() * Math.PI * 2;
    const d = rngRange(rng, 500, 2600);
    sp.position.set(Math.cos(a) * d, rngRange(rng, 230, 360), Math.sin(a) * d);
    const w = rngRange(rng, 320, 760);
    sp.scale.set(w, w * 0.34, 1);
    scene.add(sp);
  }
  return { sunLight };
}
