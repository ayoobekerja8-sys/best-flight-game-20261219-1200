// Mission: eight rings in order around the archipelago, then land on the runway.
import { CFG, PAL } from './config.js';

export const RINGS = [
  { x: -700, y: 76, z: 220 },
  { x: -1150, y: 92, z: -150 },
  { x: -800, y: 118, z: -800 },
  { x: -250, y: 152, z: -1000 },
  { x: 350, y: 132, z: -1150 },
  { x: 850, y: 106, z: -650 },
  { x: 1050, y: 92, z: 100 },
  { x: 550, y: 86, z: 450 },
];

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
    // beacon pillar of light under the active ring is added by main via this group
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 400, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: PAL.ringGold, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    beacon.position.set(r.x, r.y - 190, r.z);
    beacon.visible = false;
    scene.add(beacon);
    rings.push({ ...r, dir, mesh, mat, beacon, prevSide: null });
  }

  // guidance arrow: small cone floating ahead of the plane, aimed at the target
  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 3.4, 8),
    new THREE.MeshBasicMaterial({ color: PAL.ringGold })
  );
  arrow.visible = false;
  scene.add(arrow);

  return { rings, arrow };
}

export function refreshRingColors(mission, activeIndex) {
  mission.rings.forEach((ring, i) => {
    if (i < activeIndex) { ring.mat.color.set(PAL.ringDone); ring.mat.opacity = 0.45; ring.beacon.visible = false; }
    else if (i === activeIndex) { ring.mat.color.set(PAL.ringGold); ring.mat.opacity = 1; ring.beacon.visible = true; }
    else { ring.mat.color.set(PAL.ringWait); ring.mat.opacity = 0.55; ring.beacon.visible = false; }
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
