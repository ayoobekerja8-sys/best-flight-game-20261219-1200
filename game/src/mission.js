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
  const wakeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false });
  const defs = [
    { cx: -200, cz: 520, r: 260, speed: 0.016, phase: 0.7 },
    { cx: 720, cz: -80, r: 300, speed: -0.013, phase: 2.4 },
    { cx: -1250, cz: -480, r: 240, speed: 0.019, phase: 4.1 },
    { cx: 300, cz: 1150, r: 200, speed: -0.017, phase: 1.2 },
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
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 20), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.12, 13);
    boat.add(hull, bow, mast, sail, wake);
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
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(CFG.ringRadius, CFG.ringTube, 10, 36), mat);
    mesh.position.set(r.x, r.y, r.z);
    mesh.lookAt(r.x + dir.x, r.y + dir.y, r.z + dir.z);
    scene.add(mesh);
    // soft additive halo so the active ring reads from far away
    const glowMat = new THREE.MeshBasicMaterial({
      color: PAL.ringGold, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.TorusGeometry(CFG.ringRadius + 1.6, 2.7, 10, 36), glowMat);
    glow.position.copy(mesh.position);
    glow.quaternion.copy(mesh.quaternion);
    glow.visible = false;
    scene.add(glow);
    // beacon pillar of light under the active ring
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 3.0, 420, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: PAL.ringGold, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
    );
    beacon.position.set(r.x, r.y - 200, r.z);
    beacon.visible = false;
    scene.add(beacon);
    rings.push({ ...r, dir, mesh, mat, glow, glowMat, beacon, prevSide: null });
  }

  // guidance arrow: small cone floating ahead of the plane, aimed at the target
  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 2.6, 4),
    new THREE.MeshBasicMaterial({ color: PAL.ringGold })
  );
  arrow.visible = false;
  scene.add(arrow);

  const boats = buildBoats(scene);
  let activeIndex = 0;
  function tick(t) {
    boats.tick(t);
    const ring = rings[activeIndex];
    if (ring && ring.glow.visible) {
      const pulse = 1 + 0.035 * Math.sin(t * 3.2);
      ring.glow.scale.set(pulse, pulse, pulse);
      ring.glowMat.opacity = 0.26 + 0.1 * Math.sin(t * 3.2);
      ring.beacon.material.opacity = 0.17 + 0.06 * Math.sin(t * 2.1);
    }
  }
  return { rings, arrow, tick, setActive(i) { activeIndex = i; } };
}

export function refreshRingColors(mission, activeIndex) {
  mission.setActive(activeIndex);
  mission.rings.forEach((ring, i) => {
    if (i < activeIndex) {
      ring.mat.color.set(PAL.ringDone); ring.mat.opacity = 0.45;
      ring.beacon.visible = false; ring.glow.visible = false;
    } else if (i === activeIndex) {
      ring.mat.color.set(PAL.ringGold); ring.mat.opacity = 1;
      ring.beacon.visible = true; ring.glow.visible = true;
    } else {
      ring.mat.color.set(PAL.ringWait); ring.mat.opacity = 0.55;
      ring.beacon.visible = false; ring.glow.visible = false;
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
