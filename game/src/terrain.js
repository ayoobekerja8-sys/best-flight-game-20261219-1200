// Procedural tropical archipelago: analytic heightfield (deterministic),
// vertex-coloured terrain mesh, sea plane, the flattened runway island,
// instanced tropical trees, a lamplit village, lighthouse and distant isles.
import { CFG, PAL } from './config.js';
import { mulberry32 } from './random.js';

export const ISLANDS = [
  { x: -1000, z: 150, r: 470, h: 62, kind: 'rice' },
  { x: CFG.volcano.x, z: CFG.volcano.z, r: CFG.volcano.r, h: CFG.volcano.h, kind: 'volcano' },
  { x: 900, z: 250, r: 370, h: 46, kind: 'palm' },
  { x: -450, z: -450, r: 270, h: 38, kind: 'palm' },
  { x: 450, z: -250, r: 310, h: 42, kind: 'palm' },
  { x: -50, z: 800, r: 410, h: 22, kind: 'runway' },
  { x: -1350, z: 650, r: 190, h: 22, kind: 'palm' },
  { x: 1300, z: -350, r: 210, h: 26, kind: 'palm' },
  { x: 0, z: -1350, r: 230, h: 30, kind: 'palm' },
  { x: 1150, z: 950, r: 240, h: 26, kind: 'palm' },
];

const RICE_STEP = 5.5;

function islandHeight(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
  if (d >= 1.6) return -8;
  if (isl.kind === 'volcano') {
    // steep cone with a flat-floored crater bowl and a raised rim
    const cone = Math.pow(Math.max(0, 1 - d), 1.15) * isl.h - 4;
    const rim = Math.exp(-Math.pow(d - 0.19, 2) / 0.0016) * 7;
    if (d < 0.24) {
      const bowl = 148 + Math.pow(d / 0.2, 2.2) * 46;
      return Math.min(cone + rim, bowl);
    }
    return cone + rim;
  }
  const fall = Math.exp(-d * d * 2.6);
  let h = fall * isl.h - 5;
  if (isl.kind === 'rice') {
    // hard terracing: flat flooded steps with narrow risers
    h = Math.floor(h / RICE_STEP) * RICE_STEP; // dead-flat flooded steps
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
  // soft seabed undulation, kept off the land so rice steps stay crisp
  if (h < 2) h += Math.sin(x * 0.004) * Math.cos(z * 0.0035) * 1.2;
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
  const cRice = [C(PAL.riceA), C(PAL.riceB), C(PAL.riceWater), C(PAL.riceC)];
  const cRiceL = C(PAL.riceLine);
  const cRock = C(PAL.rock), cRockD = C(PAL.rockDark);
  const cVolc = C(PAL.volcano), cBasalt = C(PAL.basalt), cCrater = C(PAL.crater), cLava = C(PAL.lava);
  const cSeaFloor = C('#c9b77e'), cShallow = C('#7fc7b0'), cTurq = C('#4fb8c4');
  const cWaterWarm = C('#d98a5a');
  const tmp = new THREE.Color();
  const vx = CFG.volcano.x, vz = CFG.volcano.z;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);
    const isl = nearestIslandKind(x, z);
    const jitter = (rng() - 0.5) * 0.05;
    // slope estimate for rocky cliffs
    const sx = terrainHeight(x + 14, z) - h;
    const sz = terrainHeight(x, z + 14) - h;
    const slope = Math.sqrt(sx * sx + sz * sz) / 14;

    if (h < -3.5) tmp.copy(cSeaFloor).lerp(C(PAL.seaDeep), 0.55);
    else if (h < 0.4) tmp.copy(cTurq).lerp(cSand, Math.max(0, (h + 3.5) / 3.9) * 0.7);
    else if (h < 3.4) tmp.copy(cSand).lerp(cShallow, Math.max(0, (3.4 - h) / 3.4) * 0.25);
    else if (isl && isl.kind === 'rice') {
      const band = Math.floor(h / RICE_STEP);
      tmp.copy(cRice[((band % 4) + 4) % 4]);
      if (band % 4 === 2) tmp.lerp(cWaterWarm, 0.18); // flooded steps catch the sunset
      if (slope > 0.16) tmp.lerp(cRiceL, 0.6); // dark riser walls between steps
      if (slope > 0.85) tmp.lerp(cRock, 0.45);
    } else if (isl && isl.kind === 'volcano') {
      const ang = Math.atan2(z - vz, x - vx);
      let dAng = Math.abs(((ang - 1.45) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      const lavaFlow = dAng < 0.26 + (h < 90 ? 0.08 : 0) && h > 34 && h < 186;
      const vd = Math.sqrt((x - vx) * (x - vx) + (z - vz) * (z - vz)) / CFG.volcano.r;
      if (vd < 0.21 && h > 150) tmp.copy(cCrater).lerp(C('#ffc46b'), Math.max(0, (186 - h) / 40));
      else if (vd < 0.21) tmp.copy(C('#ffd98a'));
      else if (lavaFlow) tmp.copy(cLava).lerp(C('#ffd98a'), 0.25);
      else if (h > 110) tmp.copy(cBasalt).lerp(cVolc, 0.3);
      else if (h > 44) tmp.copy(cVolc).lerp(cRock, 0.25);
      else tmp.copy(cGrassD).lerp(cVolc, Math.max(0, (h - 12) / 34));
      if (slope > 0.75 && h <= 186 && !lavaFlow) tmp.lerp(cRockD, 0.45);
      if (Math.sin(ang * 14) > 0.62 && h > 30 && !lavaFlow) tmp.lerp(cRockD, 0.3); // radial gullies
    } else if (slope > 0.5 && h > 4) {
      tmp.copy(cRock).lerp(cRockD, Math.min(1, (slope - 0.5) * 1.6));
    } else {
      tmp.copy(cGrass).lerp(cGrassD, Math.min(1, h / 44));
      // warm sunlit tint on west-facing slopes
      if (sx < -2) tmp.lerp(C('#e8a34c'), 0.12);
    }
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
  g.globalAlpha = 0.16; g.fillStyle = '#ffd98a';
  for (let i = 0; i < 420; i++) {
    const sx2 = seaRng() * 250, sy2 = 256 + (seaRng() - 0.5) * 170;
    g.fillRect(sx2, sy2, 8 + seaRng() * 30, 1.6);
  }
  g.globalAlpha = 0.08; g.fillStyle = '#ffffff';
  for (let i = 0; i < 200; i++) {
    g.fillRect(seaRng() * 512, seaRng() * 512, 6 + seaRng() * 18, 1.2);
  }
  g.globalAlpha = 1;
  const seaTex = new THREE.CanvasTexture(seaCanvas);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.6, size * 1.6),
    new THREE.MeshPhongMaterial({ map: seaTex, shininess: 110, specular: new THREE.Color('#ffb347'), transparent: true, opacity: 0.94 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CFG.seaLevel;
  scene.add(sea);

  // glowing crater: lava pool fitted to the bowl + bright core + warm light
  const crater = new THREE.Mesh(
    new THREE.CircleGeometry(47, 24),
    new THREE.MeshBasicMaterial({ color: '#ff6a1f' })
  );
  crater.rotation.x = -Math.PI / 2;
  crater.position.set(vx, 160, vz);
  scene.add(crater);
  const craterMid = new THREE.Mesh(
    new THREE.CircleGeometry(33, 20),
    new THREE.MeshBasicMaterial({ color: '#ffa03c' })
  );
  craterMid.rotation.x = -Math.PI / 2;
  craterMid.position.set(vx, 160.4, vz);
  scene.add(craterMid);
  const craterCore = new THREE.Mesh(
    new THREE.CircleGeometry(15, 16),
    new THREE.MeshBasicMaterial({ color: '#ffd98a' })
  );
  craterCore.rotation.x = -Math.PI / 2;
  craterCore.position.set(vx, 160.8, vz);
  scene.add(craterCore);
  const craterLight = new THREE.PointLight(0xff8a3c, 1.5, 520, 1.6);
  craterLight.position.set(vx, 178, vz);
  scene.add(craterLight);

  buildFarIslands(scene);
  buildRocks(scene, seed);
  buildRunway(scene);
  const trees = buildTrees(scene, seed);
  const village = buildVillage(scene, seed);
  const lighthouse = buildLighthouse(scene);

  function tick(t) {
    lighthouse.beam.rotation.y = t * 0.65;
    lighthouse.lamp.material.opacity = 0.75 + 0.25 * Math.sin(t * 2.4);
    craterCore.material.color.setHSL(0.09, 1, 0.72 + 0.06 * Math.sin(t * 1.7));
    village.lamps.forEach((m, i) => { m.opacity = 0.82 + 0.18 * Math.sin(t * 3 + i * 1.7); });
  }
  return { terrainHeight, tick, treeCount: trees };
}

function buildFarIslands(scene) {
  // distant silhouettes on the horizon for depth (fog tints them purple-orange)
  const mat = new THREE.MeshLambertMaterial({ color: '#6a5570' });
  const mat2 = new THREE.MeshLambertMaterial({ color: '#59486a' });
  const far = [
    [-2900, -700, 760, 240], [-2000, -2500, 880, 310], [700, -3200, 980, 280],
    [2900, -1300, 780, 220], [-3200, 1000, 720, 200], [2700, 2100, 880, 230],
    [-1000, -3300, 760, 240], [3400, 600, 820, 200],
  ];
  far.forEach(([x, z, r, h], i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), i % 2 ? mat : mat2);
    cone.position.set(x, h / 2 - 14, z);
    cone.rotation.y = i * 0.7;
    scene.add(cone);
  });
}

function buildRocks(scene, seed) {
  const rng = mulberry32(seed * 6151 + 19);
  const rockMat = new THREE.MeshLambertMaterial({ color: '#6a5a4c' });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  let placed = 0, guard = 0;
  while (placed < 46 && guard < 600) {
    guard += 1;
    const isl = ISLANDS[Math.floor(rng() * ISLANDS.length)];
    const a = rng() * Math.PI * 2;
    const d = isl.r * (0.78 + rng() * 0.35);
    const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
    const h = terrainHeight(x, z);
    if (h < -2.5 || h > 1.6) continue;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const s = 2 + rng() * 4.5;
    rock.scale.set(s, s * (0.5 + rng() * 0.4), s);
    rock.position.set(x, Math.max(h, -0.5) + s * 0.2, z);
    rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    scene.add(rock);
    placed += 1;
  }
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

  // hangar + windsock beside the strip
  const hangarY = terrainHeight(30, 758);
  const hangar = new THREE.Group();
  const hBody = new THREE.Mesh(new THREE.BoxGeometry(24, 7, 15), new THREE.MeshLambertMaterial({ color: '#7d8aa0' }));
  hBody.position.y = 3.5;
  const hRoof = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 24.5, 10, 1, false, 0, Math.PI), new THREE.MeshLambertMaterial({ color: '#5d6a82' }));
  hRoof.rotation.z = Math.PI / 2;
  hRoof.rotation.y = Math.PI / 2;
  hRoof.position.y = 7;
  hRoof.scale.set(1, 1, 0.55);
  const hDoor = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 0.4), new THREE.MeshLambertMaterial({ color: '#3c4658' }));
  hDoor.position.set(0, 2.7, 7.6);
  hangar.add(hBody, hRoof, hDoor);
  hangar.position.set(30, hangarY, 758);
  scene.add(hangar);

  const sockY = terrainHeight(-120, 770);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6, 5), new THREE.MeshLambertMaterial({ color: '#cccccc' }));
  pole.position.set(-120, sockY + 3, 770);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.6, 7), new THREE.MeshBasicMaterial({ color: '#ff7a33' }));
  sock.rotation.z = Math.PI / 2 - 0.25;
  sock.position.set(-118.2, sockY + 5.6, 770);
  scene.add(pole, sock);
}

function buildTrees(scene, seed) {
  const rng = mulberry32(seed * 104729 + 5);
  const spots = [];
  for (const isl of ISLANDS) {
    const want = isl.kind === 'rice' ? 70 : isl.kind === 'volcano' ? 120 : isl.kind === 'runway' ? 80 : 110;
    let placed = 0, guard = 0;
    while (placed < want && guard < want * 14) {
      guard += 1;
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * isl.r * 0.8;
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      const h = terrainHeight(x, z);
      if (h < 3.2) continue;
      if (isl.kind === 'volcano' && h > 82) continue;
      if (isl.kind === 'runway') {
        const rw = CFG.runway;
        if (Math.abs(z - rw.z) < 52 && x > rw.x1 - 30 && x < rw.x0 + 30) continue;
        if (Math.abs(x - 30) < 22 && Math.abs(z - 758) < 18) continue; // hangar clearing
      }
      if (isl.kind === 'rice' && h > 44) continue;
      spots.push({ x, z, h, palm: rng() < 0.55, s: 0.8 + rng() * 0.7, rot: rng() * Math.PI * 2, lean: (rng() - 0.5) * 0.24 });
      placed += 1;
    }
  }
  const palms = spots.filter((s) => s.palm);
  const rounds = spots.filter((s) => !s.palm);
  const dummy = new THREE.Object3D();
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#8a6a4a' });
  const palmMat = new THREE.MeshLambertMaterial({ color: '#2f8f3e' });
  const roundMat = new THREE.MeshLambertMaterial({ color: '#357a33' });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.55, 7.5, 5), trunkMat, spots.length);
  spots.forEach((s, i) => {
    dummy.position.set(s.x, s.h + 3.6 * s.s, s.z);
    dummy.rotation.set(0, s.rot, s.palm ? s.lean : 0);
    dummy.scale.set(s.s, s.s, s.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
  });
  scene.add(trunks);
  const palmCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(3.4, 8, 6), palmMat, palms.length);
  palms.forEach((s, i) => {
    dummy.position.set(s.x + Math.sin(s.lean) * 3.4 * s.s, s.h + 7.6 * s.s, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.set(s.s, s.s * 0.48, s.s);
    dummy.updateMatrix();
    palmCrowns.setMatrixAt(i, dummy.matrix);
  });
  scene.add(palmCrowns);
  const roundCrowns = new THREE.InstancedMesh(new THREE.SphereGeometry(3.1, 7, 6), roundMat, rounds.length);
  rounds.forEach((s, i) => {
    dummy.position.set(s.x, s.h + 8.2 * s.s, s.z);
    dummy.rotation.set(0, s.rot, 0);
    dummy.scale.set(s.s, s.s * 0.82, s.s);
    dummy.updateMatrix();
    roundCrowns.setMatrixAt(i, dummy.matrix);
  });
  scene.add(roundCrowns);
  return spots.length;
}

function buildVillage(scene, seed) {
  const rng = mulberry32(seed * 31337 + 11);
  const lamps = [];
  const wallMats = ['#f2e3c2', '#e8d5b0', '#f6ead0', '#e2c9a0'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const roofMat = new THREE.MeshLambertMaterial({ color: PAL.roof });
  const winMat = new THREE.MeshBasicMaterial({ color: PAL.lampWarm, transparent: true, opacity: 0.95 });
  lamps.push(winMat);
  // village arc on the runway island's north-east shore
  const cx = 120, cz = 700;
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 1.5 + 0.4 + rng() * 0.2;
    const d = 14 + rng() * 46;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * 0.7;
    const h = terrainHeight(x, z);
    if (h < 2.5) continue;
    const house = new THREE.Group();
    const w = 7 + rng() * 3.4, dep = 5.6 + rng() * 2.4, ht = 4.1 + rng() * 1.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, ht, dep), wallMats[i % wallMats.length]);
    body.position.y = ht / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, dep) * 0.78, 2.6, 4), roofMat);
    roof.position.y = ht + 1.3;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, dep / w);
    house.add(body, roof);
    for (const wx of [-w * 0.24, w * 0.24]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), winMat);
      win.position.set(wx, ht * 0.52, dep / 2 + 0.06);
      house.add(win);
    }
    house.position.set(x, h, z);
    house.rotation.y = rng() * Math.PI * 2;
    scene.add(house);
  }
  // lamp posts along the shore path
  const poleMat = new THREE.MeshLambertMaterial({ color: '#4a4038' });
  for (let i = 0; i < 7; i++) {
    const x = 70 + i * 17, z = 728 + Math.sin(i * 1.3) * 8;
    const h = terrainHeight(x, z);
    if (h < 2) continue;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 5), poleMat);
    pole.position.set(x, h + 2.1, z);
    const bulbMat = new THREE.MeshBasicMaterial({ color: PAL.lampWarm, transparent: true, opacity: 0.95 });
    lamps.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), bulbMat);
    bulb.position.set(x, h + 4.4, z);
    scene.add(pole, bulb);
  }
  return { lamps };
}

function buildLighthouse(scene) {
  const x = 210, z = 735;
  const baseY = Math.max(terrainHeight(x, z), 0.5);
  const group = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: '#f4f1e6' });
  const red = new THREE.MeshLambertMaterial({ color: '#c8433a' });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 24, 10), white);
  tower.position.y = 12;
  group.add(tower);
  for (const [y, r] of [[7, 2.95], [16, 2.55]]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.15, 3.4, 10), red);
    band.position.y = y;
    group.add(band);
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 2.6, 10), red);
  cap.position.y = 27.4;
  group.add(cap);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.95 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), lampMat);
  lamp.position.y = 25.4;
  group.add(lamp);
  const beam = new THREE.Group();
  const beamMesh = new THREE.Mesh(
    new THREE.ConeGeometry(7, 130, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  beamMesh.rotation.z = Math.PI / 2;
  beamMesh.position.x = 65;
  beam.add(beamMesh);
  beam.position.y = 25.4;
  group.add(beam);
  group.position.set(x, baseY, z);
  scene.add(group);
  return { beam, lamp };
}
