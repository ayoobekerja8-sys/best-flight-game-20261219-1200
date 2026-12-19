// Procedural tropical archipelago: analytic heightfield (deterministic),
// vertex-coloured terrain mesh, sea plane, and the flattened runway island.
import { CFG, PAL } from './config.js';
import { mulberry32 } from './random.js';

const ISLANDS = [
  { x: -1000, z: 150, r: 470, h: 27, kind: 'rice' },
  { x: 150, z: -750, r: 430, h: 165, kind: 'volcano' },
  { x: 900, z: 250, r: 370, h: 30, kind: 'palm' },
  { x: -450, z: -450, r: 270, h: 24, kind: 'palm' },
  { x: 450, z: -250, r: 310, h: 26, kind: 'palm' },
  { x: -50, z: 800, r: 410, h: 17, kind: 'runway' },
  { x: -1350, z: 650, r: 190, h: 13, kind: 'palm' },
  { x: 1300, z: -350, r: 210, h: 15, kind: 'palm' },
  { x: 0, z: -1350, r: 230, h: 18, kind: 'palm' },
  { x: 1150, z: 950, r: 240, h: 16, kind: 'palm' },
];

function islandHeight(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
  if (d >= 1.6) return -8;
  if (isl.kind === 'volcano') {
    // cone with a crater dip at the top
    const cone = Math.max(0, 1 - d) * isl.h;
    const crater = d < 0.16 ? (0.16 - d) * 220 : 0;
    return cone - crater - 4;
  }
  const fall = Math.exp(-d * d * 2.6);
  let h = fall * isl.h - 5;
  if (isl.kind === 'rice') {
    // gentle terracing steps on the rice island
    const step = 2.4;
    h = Math.floor(h / step) * step + (h % step) * 0.25;
  }
  if (isl.kind === 'runway') {
    // flatten a plateau where the strip sits
    const rw = CFG.runway;
    const inX = x > rw.x1 - 60 && x < rw.x0 + 60;
    const inZ = Math.abs(z - rw.z) < 70;
    if (inX && inZ) h = Math.min(h, rw.y + 0.4);
    const nearStrip = Math.abs(z - rw.z) < 26 && x > rw.x1 - 10 && x < rw.x0 + 10;
    if (nearStrip) h = rw.y;
  }
  return h;
}

export function terrainHeight(x, z) {
  const rw = CFG.runway;
  // the strip itself is dead flat so wheels meet the painted runway exactly
  if (Math.abs(z - rw.z) < 30 && x > rw.x1 - 12 && x < rw.x0 + 12) return rw.y;
  let h = -9;
  for (const isl of ISLANDS) {
    const ih = islandHeight(isl, x, z);
    if (ih > h) h = ih;
  }
  // soft seabed undulation far from islands
  h += Math.sin(x * 0.004) * Math.cos(z * 0.0035) * 1.2;
  return h;
}

function nearestIslandKind(x, z) {
  let best = null, bestD = Infinity;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d < bestD) { bestD = d; best = isl; }
  }
  return best;
}

const C = (hex) => new THREE.Color(hex);

export function buildTerrain(scene, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const size = CFG.worldSize, segs = CFG.terrainSegs;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = C(PAL.sand), cGrass = C(PAL.grass), cGrassD = C(PAL.grassDark);
  const cRiceA = C(PAL.riceA), cRiceB = C(PAL.riceB), cRiceL = C(PAL.riceLine);
  const cRock = C(PAL.rock), cVolc = C(PAL.volcano), cCrater = C(PAL.crater);
  const cSeaFloor = C('#c9b77e'), cShallow = C('#7fc7b0');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const isl = nearestIslandKind(x, z);
    const jitter = (rng() - 0.5) * 0.05;
    if (h < -3.5) tmp.copy(cSeaFloor).lerp(C(PAL.seaDeep), 0.55);
    else if (h < 0.4) tmp.copy(cShallow).lerp(cSand, Math.max(0, (h + 3.5) / 3.9));
    else if (h < 2.2) tmp.copy(cSand);
    else if (isl && isl.kind === 'rice') {
      const band = Math.floor(h / 2.4);
      tmp.copy(band % 2 === 0 ? cRiceA : cRiceB);
      const frac = (h % 2.4) / 2.4;
      if (frac < 0.16) tmp.lerp(cRiceL, 0.65);
    } else if (isl && isl.kind === 'volcano') {
      if (h > 128) tmp.copy(cCrater).lerp(cVolc, Math.max(0, (h - 128) / 40));
      else if (h > 38) tmp.copy(cVolc).lerp(cRock, 0.2);
      else tmp.copy(cGrassD).lerp(cVolc, Math.max(0, (h - 14) / 26));
    } else if (h > 34) tmp.copy(cRock);
    else tmp.copy(cGrass).lerp(cGrassD, Math.min(1, h / 30));
    tmp.offsetHSL(0, 0, jitter);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  scene.add(mesh);

  // Sea: canvas-gradient plane with a warm sun path baked in the west.
  const seaCanvas = document.createElement('canvas');
  seaCanvas.width = 512; seaCanvas.height = 512;
  const g = seaCanvas.getContext('2d');
  const grad = g.createRadialGradient(150, 256, 40, 256, 256, 380);
  grad.addColorStop(0, '#3aa7bd');
  grad.addColorStop(0.45, PAL.seaShallow);
  grad.addColorStop(1, PAL.seaDeep);
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  const seaRng = mulberry32(seed * 31 + 7);
  g.globalAlpha = 0.10; g.fillStyle = '#ffd98a';
  for (let i = 0; i < 260; i++) {
    const sx = seaRng() * 240, sy = 256 + (seaRng() - 0.5) * 150;
    g.fillRect(sx, sy, 8 + seaRng() * 26, 1.6);
  }
  g.globalAlpha = 1;
  const seaTex = new THREE.CanvasTexture(seaCanvas);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.6, size * 1.6),
    new THREE.MeshPhongMaterial({ map: seaTex, shininess: 90, specular: new THREE.Color('#ffb347'), transparent: true, opacity: 0.94 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CFG.seaLevel;
  scene.add(sea);

  // glowing crater disc so the volcano reads at a glance
  const crater = new THREE.Mesh(
    new THREE.CircleGeometry(58, 20),
    new THREE.MeshBasicMaterial({ color: PAL.crater })
  );
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(150, 129, -750);
  scene.add(crater);
  const craterCore = new THREE.Mesh(
    new THREE.CircleGeometry(26, 16),
    new THREE.MeshBasicMaterial({ color: '#ffc46b' })
  );
  craterCore.rotation.x = -Math.PI / 2;
  craterCore.position.set(150, 130, -750);
  scene.add(craterCore);

  buildRunway(scene);
  buildPalms(scene, seed);
  return { terrainHeight };
}

function buildRunway(scene) {
  const rw = CFG.runway;
  const len = rw.x0 - rw.x1;
  const cx = (rw.x0 + rw.x1) / 2;
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(len, 0.5, rw.width),
    new THREE.MeshLambertMaterial({ color: PAL.runway })
  );
  strip.position.set(cx, rw.y + 0.25, rw.z);
  scene.add(strip);
  // centreline dashes
  const dashMat = new THREE.MeshBasicMaterial({ color: PAL.runwayLine });
  for (let x = rw.x1 + 14; x < rw.x0 - 8; x += 26) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(12, 0.62, 1.6), dashMat);
    dash.position.set(x, rw.y + 0.3, rw.z);
    scene.add(dash);
  }
  // threshold bars + edge lights
  const lightMat = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
  for (let x = rw.x1 + 4; x <= rw.x0 - 2; x += 32) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), lightMat);
      lamp.position.set(x, rw.y + 1.1, rw.z + side * (rw.width / 2 + 1.5));
      scene.add(lamp);
    }
  }
  const thresh = new THREE.Mesh(new THREE.BoxGeometry(3, 0.62, rw.width - 4), dashMat);
  thresh.position.set(rw.x0 - 6, rw.y + 0.3, rw.z);
  scene.add(thresh);
}

function buildPalms(scene, seed) {
  const rng = mulberry32(seed * 104729 + 5);
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#8a6a4a' });
  const leafMat = new THREE.MeshLambertMaterial({ color: '#2f7d3a' });
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 7, 5);
  const leafGeo = new THREE.ConeGeometry(3.4, 2.2, 7);
  for (const isl of ISLANDS) {
    if (isl.kind === 'volcano' || isl.kind === 'runway') continue;
    const count = isl.kind === 'rice' ? 14 : 30;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * isl.r * 0.72;
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      const h = terrainHeight(x, z);
      if (h < 2.4 || h > 26) continue;
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 3.5;
      trunk.rotation.z = (rng() - 0.5) * 0.22;
      const crown = new THREE.Mesh(leafGeo, leafMat);
      crown.position.y = 7.4;
      crown.scale.y = 0.55;
      palm.add(trunk, crown);
      palm.position.set(x, h, z);
      const s = 0.85 + rng() * 0.5;
      palm.scale.set(s, s, s);
      scene.add(palm);
    }
  }
}
