// Low-poly propeller plane built from Three.js primitives.
import { PAL } from './config.js';

export function buildPlane() {
  const cream = new THREE.MeshLambertMaterial({ color: PAL.planeCream });
  const orange = new THREE.MeshLambertMaterial({ color: PAL.planeOrange });
  const dark = new THREE.MeshLambertMaterial({ color: PAL.planeDark });
  const glass = new THREE.MeshPhongMaterial({ color: '#9fd8e8', shininess: 120, specular: new THREE.Color('#ffffff') });

  const plane = new THREE.Group();

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 8.6, 10), cream);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), orange);
  nose.position.z = -4.3;
  nose.scale.z = 0.6;
  plane.add(nose);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 8), glass);
  canopy.position.set(0, 0.62, -0.7);
  canopy.scale.set(0.85, 0.62, 1.7);
  plane.add(canopy);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.22, 1.9), orange);
  wing.position.set(0, 0.55, -0.6);
  plane.add(wing);
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(12.45, 0.24, 0.5), cream);
  wingStripe.position.set(0, 0.56, -1.25);
  plane.add(wingStripe);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.1), orange);
  tailWing.position.set(0, 0.25, 4.1);
  plane.add(tailWing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 1.2), orange);
  fin.position.set(0, 0.85, 4.1);
  plane.add(fin);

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

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  for (const sx of [-1.15, 1.15]) {
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx, -1.05, -1.4);
    plane.add(wheel);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 6), dark);
    strut.position.set(sx * 0.8, -0.6, -1.4);
    strut.rotation.z = sx * 0.4;
    plane.add(strut);
  }
  const tailWheel = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), dark);
  tailWheel.position.set(0, -0.55, 4.2);
  plane.add(tailWheel);

  // navigation lights: red left, green right, white tail
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff4444' }));
  navL.position.set(-6.2, 0.55, -0.6);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshBasicMaterial({ color: '#44ff77' }));
  navR.position.set(6.2, 0.55, -0.6);
  plane.add(navL, navR);

  plane.traverse((o) => { o.frustumCulled = false; });
  return { group: plane, prop };
}
