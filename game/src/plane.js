// Low-poly propeller plane built from Three.js primitives, with wing struts,
// fuselage stripes, glass canopy, wheel fairings, prop blur disc and glowing
// navigation lights.
import { PAL } from './config.js';

function glowTexture(color) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function buildPlane() {
  const cream = new THREE.MeshLambertMaterial({ color: PAL.planeCream });
  const orange = new THREE.MeshLambertMaterial({ color: PAL.planeOrange });
  const dark = new THREE.MeshLambertMaterial({ color: PAL.planeDark });
  const frame = new THREE.MeshLambertMaterial({ color: '#2c3440' });
  const glass = new THREE.MeshPhongMaterial({ color: '#7fc4de', shininess: 140, specular: new THREE.Color('#ffffff') });

  const plane = new THREE.Group();

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 8.6, 12), cream);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 9), orange);
  nose.position.z = -4.3;
  nose.scale.z = 0.6;
  plane.add(nose);

  // fuselage stripes: wide orange band + thin cream pinstripe behind it
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.68, 0.85, 12), orange);
  band.rotation.x = Math.PI / 2;
  band.position.z = 1.7;
  plane.add(band);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.63, 0.22, 12), dark);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 2.35;
  plane.add(pin);

  // canopy: dark frame shell with a glass bubble on top
  const canopyFrame = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 9), frame);
  canopyFrame.position.set(0, 0.58, -0.7);
  canopyFrame.scale.set(0.88, 0.6, 1.78);
  plane.add(canopyFrame);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 9), glass);
  canopy.position.set(0, 0.66, -0.7);
  canopy.scale.set(0.82, 0.58, 1.68);
  plane.add(canopy);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.22, 1.9), orange);
  wing.position.set(0, 0.55, -0.6);
  plane.add(wing);
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(12.45, 0.24, 0.5), cream);
  wingStripe.position.set(0, 0.56, -1.25);
  plane.add(wingStripe);
  // wingtips
  for (const sx of [-6.25, 6.25]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 1.9), cream);
    tip.position.set(sx, 0.58, -0.6);
    plane.add(tip);
  }

  // wing struts: two per side, fuselage belly up to the wing
  const strutGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.15, 5);
  for (const sx of [-1, 1]) {
    for (const zz of [-1.35, -0.15]) {
      const strut = new THREE.Mesh(strutGeo, dark);
      strut.position.set(sx * 2.05, -0.02, zz);
      strut.rotation.z = sx * 1.02;
      plane.add(strut);
    }
  }

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.1), orange);
  tailWing.position.set(0, 0.25, 4.1);
  plane.add(tailWing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 1.2), orange);
  fin.position.set(0, 0.85, 4.1);
  plane.add(fin);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 1.22), cream);
  finStripe.position.set(0, 1.28, 4.1);
  plane.add(finStripe);

  // antenna mast behind the canopy
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.85, 4), dark);
  mast.position.set(0, 1.05, 1.1);
  plane.add(mast);

  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.34, 3.6, 0.08);
  const blade1 = new THREE.Mesh(bladeGeo, dark);
  const blade2 = new THREE.Mesh(bladeGeo, dark);
  blade2.rotation.z = Math.PI / 2;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 8), orange);
  spinner.rotation.x = -Math.PI / 2;
  prop.add(blade1, blade2, spinner);
  prop.position.z = -5.0;
  plane.add(prop);

  // translucent blur disc that fades in as the prop spins up
  const blur = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 28),
    new THREE.MeshBasicMaterial({ color: '#20242c', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  blur.position.z = -4.96;
  plane.add(blur);
  const blurRim = new THREE.Mesh(
    new THREE.RingGeometry(1.72, 1.85, 28),
    new THREE.MeshBasicMaterial({ color: '#3a3f4a', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
  );
  blurRim.position.z = -4.95;
  plane.add(blurRim);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  for (const sx of [-1.15, 1.15]) {
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, -1.05, -1.4);
    plane.add(wheel);
    // streamlined fairing over each wheel
    const fairing = new THREE.Mesh(new THREE.SphereGeometry(0.52, 9, 7), orange);
    fairing.position.set(sx, -0.98, -1.4);
    fairing.scale.set(0.42, 0.72, 1.7);
    plane.add(fairing);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 6), dark);
    strut.position.set(sx * 0.8, -0.6, -1.4);
    strut.rotation.z = sx * 0.4;
    plane.add(strut);
  }
  const tailWheel = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), dark);
  tailWheel.position.set(0, -0.55, 4.2);
  plane.add(tailWheel);

  // exhaust stub on the right side of the nose
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 5), dark);
  exhaust.rotation.z = Math.PI / 2.4;
  exhaust.position.set(0.78, -0.35, -3.6);
  plane.add(exhaust);

  // navigation lights with glow sprites: red left, green right, white tail
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff4444' }));
  navL.position.set(-6.35, 0.55, -0.6);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), new THREE.MeshBasicMaterial({ color: '#44ff77' }));
  navR.position.set(6.35, 0.55, -0.6);
  const navT = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  navT.position.set(0, 0.35, 4.75);
  plane.add(navL, navR, navT);
  for (const [pos, color] of [[navL.position, 'rgba(255,70,70,0.9)'], [navR.position, 'rgba(80,255,130,0.9)']]) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(color), transparent: true, depthWrite: false, opacity: 0.85,
    }));
    glow.position.copy(pos);
    glow.scale.set(1.9, 1.9, 1);
    plane.add(glow);
  }

  plane.traverse((o) => { o.frustumCulled = false; });
  return { group: plane, prop, blur, blurRim };
}
