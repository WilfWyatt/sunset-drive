import * as THREE from 'three';

// Soft blob used as the car shadow on the road.
function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(10,14,24,0.55)');
  gr.addColorStop(0.6, 'rgba(10,14,24,0.32)');
  gr.addColorStop(1, 'rgba(10,14,24,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A small wedge-shaped sports car, built from simple shapes.
// The nose points toward -z, so the camera behind it sees the rear.
export function buildCar(scene) {
  const car = new THREE.Group();

  const paint = new THREE.MeshPhongMaterial({ color: 0xe12a1c, specular: 0xffd9c9, shininess: 70 });
  const trim = new THREE.MeshLambertMaterial({ color: 0x1b1e25 });
  const glass = new THREE.MeshPhongMaterial({ color: 0x18283a, specular: 0xcfe4f5, shininess: 110 });
  const rubber = new THREE.MeshLambertMaterial({ color: 0x141519 });
  const metal = new THREE.MeshLambertMaterial({ color: 0xc4cad2 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff5432 });
  const lampHot = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const plate = new THREE.MeshLambertMaterial({ color: 0xf2ecd9 });

  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    car.add(m);
  };

  // Body: one side profile, extruded across the width.
  const W = 1.84;
  const profile = new THREE.Shape();
  profile.moveTo(-1.92, 0.2);
  profile.lineTo(-2.0, 0.42);
  profile.lineTo(-1.86, 0.58);
  profile.lineTo(-0.62, 0.76);
  profile.lineTo(-0.12, 1.14);
  profile.lineTo(0.68, 1.2);
  profile.lineTo(1.5, 0.88);
  profile.lineTo(1.96, 0.84);
  profile.lineTo(2.0, 0.36);
  profile.lineTo(1.82, 0.17);
  profile.lineTo(-1.62, 0.17);
  profile.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(profile, { depth: W, bevelEnabled: false });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(W / 2, 0, 0);
  add(bodyGeo, paint);

  // Rear window lies on the slope between the roof and the rear deck.
  add(new THREE.PlaneGeometry(1.32, 0.9), glass, 0, 1.068, 1.101, -1.2);

  // Rear panel, lamps, plate, bumper and exhausts.
  add(new THREE.BoxGeometry(1.56, 0.3, 0.06), trim, 0, 0.56, 2.0);
  add(new THREE.BoxGeometry(1.46, 0.11, 0.04), lamp, 0, 0.64, 2.04);
  add(new THREE.BoxGeometry(0.3, 0.11, 0.05), lampHot, 0.58, 0.64, 2.045);
  add(new THREE.BoxGeometry(0.3, 0.11, 0.05), lampHot, -0.58, 0.64, 2.045);
  add(new THREE.BoxGeometry(0.42, 0.15, 0.03), plate, 0, 0.47, 2.045);
  add(new THREE.BoxGeometry(1.86, 0.14, 0.2), trim, 0, 0.27, 1.98);
  const pipe = new THREE.CylinderGeometry(0.052, 0.052, 0.2, 8);
  add(pipe, metal, 0.4, 0.2, 2.0, Math.PI / 2);
  add(pipe, metal, -0.4, 0.2, 2.0, Math.PI / 2);

  // Wide rear fenders over the wheels.
  const fender = new THREE.BoxGeometry(0.09, 0.26, 1.06);
  add(fender, paint, 0.955, 0.5, 1.2);
  add(fender, paint, -0.955, 0.5, 1.2);

  // Rear wing.
  const post = new THREE.BoxGeometry(0.07, 0.22, 0.16);
  add(post, trim, 0.58, 0.95, 1.74);
  add(post, trim, -0.58, 0.95, 1.74);
  add(new THREE.BoxGeometry(1.8, 0.065, 0.38), paint, 0, 1.07, 1.8, -0.1);
  const cap = new THREE.BoxGeometry(0.05, 0.16, 0.44);
  add(cap, trim, 0.9, 1.06, 1.8, -0.1);
  add(cap, trim, -0.9, 1.06, 1.8, -0.1);

  // Rear tyres. The chase camera cannot see the front pair.
  const tyre = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16);
  tyre.rotateZ(Math.PI / 2);
  add(tyre, rubber, 0.9, 0.36, 1.22);
  add(tyre, rubber, -0.9, 0.36, 1.22);

  // Soft shadow under the car.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 5.8),
    new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = 2;
  car.add(shadow);

  scene.add(car);
  return car;
}
