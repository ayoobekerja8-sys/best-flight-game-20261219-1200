// Mission: eight rings in order around the archipelago, then land on the runway.
// The active ring glows with a halo and a pillar of light; sailboats drift below.
import { CFG, PAL } from './config.js';

export const RINGS = [
  { x: -700, y: 80, z: 220 },
  { x: -1150, y: 95, z: -150 },
  { x: -850, y: 125, z: -750 },
  { x: -350, y: 190, z: -1350 },
  { x: 250, y: 145, z: -1150 },
  { x: 850, y: 110, z: -650 },
  { x: 1050, y: 95, z: 100 },
  { x: 550, y: 88, z: 450 },
];

function buildBoats(scene) {
  const hullMat = new THREE.MeshLambertMaterial({ color: '#7a4a33' });
  const sailMat = new THREE.MeshLambertMaterial({ color: '#f6e7c8', side: THREE.DoubleSide });
  const sailMat2 = new THREE.MeshLambertMaterial({ color: '#e2703a', side: THREE.DoubleSide });
  const wakeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false });
  const defs = [
    { cx: -200, cz: 520, r: 260, speed: 0.016, phase: 0.7 },
    { cx: 720, cz: -80, r: 300, speed: -0.013, phase: 2.4 },
    { cx: -1250, cz: -480, r: 240, speed: 0.019, phase: 4.1 },
    { cx: 300, cz: 1150, r: 200, speed: -0.017, phase: 1.2 },
    { cx: -880, cz: -320, r: 40, speed: 0.02, phase: 1.32 },
    { cx: -420, cz: -520, r: 190, speed: -0.018, phase: 0.4 },
  ];
  const boats = defs.map((def, i) => {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 11), hullMat);
    hull.position.y = 0.7;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.4, 4), hullMat);
    bow.rotation.x = -Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.7, -7);
    bow.scale.y = 1;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 10, 5), hullMat);
    mast.position.y = 6;
    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0); sailShape.lineTo(0, 8.6); sailShape.lineTo(4.6, 0.6); sailShape.lineTo(0, 0);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), i % 2 ? sailMat2 : sailMat);
    sail.position.set(0.15, 1.6, 0.4);
    sail.rotation.y = Math.PI / 2;
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 30), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.12, 17);
    boat.add(hull, bow, mast, sail, wake);
    boat.scale.setScalar(1.7);
    scene.add(boat);
    return { ...def, group: boat };
  });
  function tick(t) {
    for (const b of boats) {
      const a = b.phase + t * b.speed;
      const x = b.cx + Math.cos(a) * b.r;
      const z = b.cz + Math.sin(a) * b.r;
      b.group.position.set(x, 0.15 + Math.sin(t * 0.8 + b.phase * 3) * 0.22, z);
      b.group.rotation.y = -a + (b.speed > 0 ? 0 : Math.PI);
      b.group.rotation.z = Math.sin(t * 0.6 + b.phase) * 0.05;
    }
  }
  return { tick };
}

let _ringGlowTex = null;
function ringGlowTexture() {
  if (_ringGlowTex) return _ringGlowTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,236,180,0.9)');
  grad.addColorStop(0.35, 'rgba(255,205,110,0.45)');
  grad.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  _ringGlowTex = new THREE.CanvasTexture(c);
  return _ringGlowTex;
}

export function buildMission(scene) {
  const rings = [];
  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i];
    const prev = i === 0
      ? { x: CFG.start.x, y: CFG.start.y, z: CFG.start.z }
      : RINGS[i - 1];
    const next = i === RINGS.length - 1
      ? { x: 420, y: 40, z: CFG.runway.z }
      : RINGS[i + 1];
    const dir = new THREE.Vector3(next.x - prev.x, next.y - prev.y, next.z - prev.z).normalize();
    const mat = new THREE.MeshBasicMaterial({ color: PAL.ringWait, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(CFG.ringRadius, 1.6, 12, 40), mat);
    mesh.position.set(r.x, r.y, r.z);
    mesh.lookAt(r.x + dir.x, r.y + dir.y, r.z + dir.z);
    scene.add(mesh);
    // inner bright core so the gold ring reads bold in screenshots
    const coreMat = new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.95 });
    const core = new THREE.Mesh(new THREE.TorusGeometry(CFG.ringRadius, 0.55, 8, 40), coreMat);
    core.position.copy(mesh.position);
    core.quaternion.copy(mesh.quaternion);
    core.visible = false;
    scene.add(core);
    // soft additive halo so the active ring reads from far away
    const glowMat = new THREE.MeshBasicMaterial({
      color: PAL.ringGold, transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.TorusGeometry(CFG.ringRadius + 2.2, 3.1, 10, 40), glowMat);
    glow.position.copy(mesh.position);
    glow.quaternion.copy(mesh.quaternion);
    glow.visible = false;
    scene.add(glow);
    // centre glow sprite: the ring frames a soft sun-like bloom
    const bloom = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ringGlowTexture(), color: '#ffd98a', transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    bloom.position.copy(mesh.position);
    bloom.scale.set(46, 46, 1);
    bloom.visible = false;
    scene.add(bloom);
    // beacon pillar of light under the active ring
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 420, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: PAL.ringGold, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    beacon.position.set(r.x, r.y - 200, r.z);
    beacon.visible = false;
    scene.add(beacon);
    rings.push({ ...r, dir, mesh, mat, core, glow, glowMat, bloom, beacon, prevSide: null });
  }

  // guidance arrow: small cone floating ahead of the plane, aimed at the target
  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 2.6, 4),
    new THREE.MeshBasicMaterial({ color: PAL.ringGold })
  );
  arrow.visible = false;
  scene.add(arrow);

  const boats = buildBoats(scene);

  // golden burst particles when a ring is cleared
  const BURST_N = 110;
  const burstPos = new Float32Array(BURST_N * 3);
  const burstVel = new Float32Array(BURST_N * 3);
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  const burstMat = new THREE.PointsMaterial({
    color: '#ffd98a', size: 3.2, sizeAttenuation: true, transparent: true, opacity: 0,
    map: ringGlowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const burstPts = new THREE.Points(burstGeo, burstMat);
  burstPts.visible = false;
  burstPts.frustumCulled = false;
  scene.add(burstPts);
  let burstLife = 0;
  let burstSeed = 12345;
  const brnd = () => { burstSeed = (burstSeed * 1103515245 + 12345) % 2147483648; return burstSeed / 2147483648; };
  function burst(ring) {
    for (let i = 0; i < BURST_N; i++) {
      const a = brnd() * Math.PI * 2;
      const up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(ring.dir, up).normalize();
      const upv = new THREE.Vector3().crossVectors(side, ring.dir).normalize();
      const p = new THREE.Vector3(ring.x, ring.y, ring.z)
        .addScaledVector(side, Math.cos(a) * CFG.ringRadius)
        .addScaledVector(upv, Math.sin(a) * CFG.ringRadius);
      burstPos[i * 3] = p.x; burstPos[i * 3 + 1] = p.y; burstPos[i * 3 + 2] = p.z;
      const sp = 6 + brnd() * 16;
      burstVel[i * 3] = Math.cos(a) * sp * side.x + Math.sin(a) * sp * upv.x + ring.dir.x * 4;
      burstVel[i * 3 + 1] = Math.cos(a) * sp * side.y + Math.sin(a) * sp * upv.y + 3 + brnd() * 5;
      burstVel[i * 3 + 2] = Math.cos(a) * sp * side.z + Math.sin(a) * sp * upv.z + ring.dir.z * 4;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstLife = 1;
    burstPts.visible = true;
  }

  // sparkles orbiting the active ring
  const SPARK_N = 26;
  const sparkPos = new Float32Array(SPARK_N * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkPts = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    color: '#ffe9b0', size: 3.0, sizeAttenuation: true, transparent: true, opacity: 0.9,
    map: ringGlowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sparkPts.frustumCulled = false;
  scene.add(sparkPts);

  let activeIndex = 0;
  let lastT = 0;
  function tick(t) {
    const dt = Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    boats.tick(t);
    const ring = rings[activeIndex];
    if (ring && ring.glow.visible) {
      const pulse = 1 + 0.045 * Math.sin(t * 3.2);
      ring.glow.scale.set(pulse, pulse, pulse);
      ring.glowMat.opacity = 0.12 + 0.05 * Math.sin(t * 3.2);
      ring.beacon.material.opacity = 0.07 + 0.03 * Math.sin(t * 2.1);
      ring.bloom.material.opacity = 0.12 + 0.05 * Math.sin(t * 2.4);
      const up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(ring.dir, up).normalize();
      const upv = new THREE.Vector3().crossVectors(side, ring.dir).normalize();
      for (let i = 0; i < SPARK_N; i++) {
        const a = (i / SPARK_N) * Math.PI * 2 + t * 1.4;
        const rr = CFG.ringRadius + 2.2 + Math.sin(t * 3 + i * 1.7) * 1.1;
        sparkPos[i * 3] = ring.x + Math.cos(a) * rr * side.x + Math.sin(a) * rr * upv.x;
        sparkPos[i * 3 + 1] = ring.y + Math.cos(a) * rr * side.y + Math.sin(a) * rr * upv.y;
        sparkPos[i * 3 + 2] = ring.z + Math.cos(a) * rr * side.z + Math.sin(a) * rr * upv.z;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkPts.visible = true;
    } else {
      sparkPts.visible = false;
    }
    if (burstLife > 0) {
      burstLife -= dt * 0.55;
      for (let i = 0; i < BURST_N; i++) {
        burstVel[i * 3 + 1] -= 7 * dt;
        burstPos[i * 3] += burstVel[i * 3] * dt;
        burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
        burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
      }
      burstGeo.attributes.position.needsUpdate = true;
      burstMat.opacity = Math.max(0, Math.min(1, burstLife * 1.6));
      if (burstLife <= 0) burstPts.visible = false;
    }
  }
  return { rings, arrow, tick, burst, setActive(i) { activeIndex = i; } };
}

export function refreshRingColors(mission, activeIndex) {
  mission.setActive(activeIndex);
  mission.rings.forEach((ring, i) => {
    if (i < activeIndex) {
      ring.mat.color.set(PAL.ringDone); ring.mat.opacity = 0.45;
      ring.beacon.visible = false; ring.glow.visible = false; ring.core.visible = false; ring.bloom.visible = false;
    } else if (i === activeIndex) {
      ring.mat.color.set('#ffb703'); ring.mat.opacity = 1;
      ring.beacon.visible = true; ring.glow.visible = true; ring.core.visible = true; ring.bloom.visible = true;
    } else {
      ring.mat.color.set(PAL.ringWait); ring.mat.opacity = 0.55;
      ring.beacon.visible = false; ring.glow.visible = false; ring.core.visible = false; ring.bloom.visible = false;
    }
  });
}

// Returns true when the plane crosses the active ring's plane inside its radius.
export function checkRingCrossing(ring, prevPos, pos) {
  const c = new THREE.Vector3(ring.x, ring.y, ring.z);
  const dPrev = prevPos.clone().sub(c).dot(ring.dir);
  const dNow = pos.clone().sub(c).dot(ring.dir);
  const radial = pos.clone().sub(c).addScaledVector(ring.dir, -dNow).length();
  if (dPrev <= 0 && dNow > 0 && radial < CFG.ringRadius + 2) return true;
  if (pos.distanceTo(c) < 6) return true; // forgiving centre pass
  return false;
}

export function activeTarget(mission, activeIndex) {
  if (activeIndex < mission.rings.length) {
    const r = mission.rings[activeIndex];
    return { x: r.x, y: r.y, z: r.z, label: `Ring ${activeIndex + 1}` };
  }
  return { x: 60, y: CFG.runway.y + 4, z: CFG.runway.z, label: 'Runway' };
}

// Landing quality: 'smooth' | 'firm' | 'crash' | null (not on the strip)
export function judgeTouchdown(state) {
  const rw = CFG.runway;
  const onStripX = state.pos.x < rw.x0 + 6 && state.pos.x > rw.x1 - 6;
  const onStripZ = Math.abs(state.pos.z - rw.z) < rw.width / 2 + 3;
  if (!onStripX || !onStripZ) return null;
  let hdgDiff = Math.abs(((state.headingDeg - rw.headingDeg) % 360 + 540) % 360 - 180);
  if (hdgDiff > 90) hdgDiff = 180 - hdgDiff; // either direction along the strip
  const sink = -state.vy;
  if (sink > 7 || state.speed > 52 || hdgDiff > 32) return 'crash';
  if (sink < 2.2 && state.speed < 40 && hdgDiff < 14) return 'smooth';
  return 'firm';
}
