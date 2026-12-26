import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Garage scene for the car select and colour pick                    */
/* ------------------------------------------------------------------ */

// A bright, clean garage: pale wall, concrete floor, roller door, hanging
// lamps and a few props. Flat colours and pixel-art billboards match the
// look of the road. The start menu shows this scene; the road stays in
// its own scene, and the car moves between the two when a run starts.

const WALL_Z = -6.5;

function canvasTexture(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return t;
}

function flat(color) {
  return new THREE.MeshBasicMaterial({ color });
}

// A box with a lighter top and darker sides, so it reads as solid even
// though the garage scene has no lights.
function shadeBox(w, h, d, front, side = front, top = front) {
  const m = (c) => new THREE.MeshBasicMaterial({ color: c });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [m(side), m(side), m(top), m(side), m(front), m(side)]);
}

function roundedRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function doorTexture() {
  return canvasTexture(304, 120, (g, w, h) => {
    g.fillStyle = '#c9d1d9';
    g.fillRect(0, 0, w, h);
    // horizontal slats
    const rows = 12;
    const rh = (h - 6) / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * rh;
      g.fillStyle = '#e8edf2';
      g.fillRect(0, y, w, 1.5);
      g.fillStyle = i % 2 ? '#c5cdd5' : '#ced6dd';
      g.fillRect(0, y + 1.5, w, rh - 3);
      g.fillStyle = '#9fa8b2';
      g.fillRect(0, y + rh - 1.5, w, 1.5);
    }
    // soft sheen: light on the left, shade on the right
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.04)');
    grad.addColorStop(1, 'rgba(20,30,45,0.10)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // scuffs near the bottom
    g.fillStyle = 'rgba(60,70,82,0.18)';
    g.fillRect(40, h - 34, 26, 3);
    g.fillRect(210, h - 46, 34, 3);
    // rubber bottom edge
    g.fillStyle = '#2d333c';
    g.fillRect(0, h - 7, w, 7);
  });
}

function signTexture() {
  return canvasTexture(480, 64, (g, w, h) => {
    g.fillStyle = '#1f2a3a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2bf2c';
    g.lineWidth = 4;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#e8452a';
    g.fillRect(18, 24, 16, 16);
    g.fillStyle = '#f7f2e8';
    g.font = 'bold 36px Arial, Helvetica, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('SUNSET DRIVE', w / 2 + 12, h / 2 + 2);
  });
}

function tyresTexture() {
  return canvasTexture(128, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) {
      const y = 118 - i * 42;
      g.fillStyle = '#262c35';
      roundedRect(g, 12, y, 104, 36, 12);
      g.fill();
      g.fillStyle = '#3d4653';
      roundedRect(g, 14, y + 2, 100, 10, 8);
      g.fill();
      g.fillStyle = '#1a1f26';
      roundedRect(g, 10, y + 27, 108, 9, 4);
      g.fill();
      // tread notches
      g.fillStyle = '#151a21';
      for (let x = 24; x < 108; x += 14) g.fillRect(x, y + 14, 5, 12);
      // sidewall shine
      g.fillStyle = 'rgba(160,172,188,0.35)';
      g.fillRect(22, y + 6, 30, 3);
      g.fillRect(80, y + 6, 22, 3);
    }
  });
}

function shelfTexture() {
  return canvasTexture(192, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // brackets
    g.fillStyle = '#5d3c24';
    g.beginPath();
    g.moveTo(26, 92);
    g.lineTo(26, 118);
    g.lineTo(56, 92);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(166, 92);
    g.lineTo(166, 118);
    g.lineTo(136, 92);
    g.closePath();
    g.fill();
    // plank
    g.fillStyle = '#8a5a34';
    g.fillRect(6, 82, 180, 12);
    g.fillStyle = '#b07a48';
    g.fillRect(6, 82, 180, 3);
    g.fillStyle = '#5f3c22';
    g.fillRect(6, 91, 180, 3);
    // paint cans
    const can = (x, wid, hi, col) => {
      const y = 82 - hi;
      g.fillStyle = col;
      g.fillRect(x, y, wid, hi);
      g.fillStyle = 'rgba(255,255,255,0.24)';
      g.fillRect(x + 2, y + 2, 4, hi - 4);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(x + wid - 4, y, 4, hi);
      g.fillStyle = '#d8d3c6';
      g.fillRect(x - 2, y - 4, wid + 4, 5);
      g.fillStyle = '#f5f1e6';
      g.fillRect(x + 4, y + hi * 0.36, wid - 8, hi * 0.3);
    };
    can(22, 28, 42, '#e8452a');
    can(58, 28, 34, '#3f7fd0');
    can(94, 28, 44, '#f2bf2c');
    // small toolbox
    g.fillStyle = '#2a3346';
    g.fillRect(132, 56, 44, 26);
    g.fillStyle = '#3b4760';
    g.fillRect(132, 56, 44, 5);
    g.fillStyle = '#161c28';
    g.fillRect(146, 46, 16, 10);
    g.fillStyle = '#f2bf2c';
    g.fillRect(150, 66, 8, 4);
  });
}

function chestTexture() {
  return canvasTexture(160, 100, (g, w, h) => {
    g.fillStyle = '#d2452b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8f2c1b';
    g.fillRect(0, 0, w, 4);
    g.fillRect(0, 0, 4, h);
    g.fillRect(w - 4, 0, 4, h);
    g.fillRect(0, h - 5, w, 5);
    // drawers
    const rows = [[8, 24], [36, 20], [60, 16], [80, 12]];
    for (const [y, hh] of rows) {
      g.fillStyle = '#b1361f';
      g.fillRect(8, y, w - 16, hh);
      g.fillStyle = '#e5674d';
      g.fillRect(8, y, w - 16, 2);
      g.fillStyle = '#20242c';
      g.fillRect(8, y + hh - 2, w - 16, 2);
      g.fillStyle = '#d5dae0';
      g.fillRect(w / 2 - 22, y + Math.floor(hh / 2) - 2, 44, 5);
    }
  });
}

function glowTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.38)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

export function buildGarage(scene) {
  scene.background = new THREE.Color('#e7e3db');

  // Floor: concrete tiles.
  const floorTex = canvasTexture(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#a9aeb5';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#a4a9b0';
      g.fillRect(0, 0, 128, 128);
      g.fillRect(128, 128, 128, 128);
      let s = 7731;
      const rnd = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = 0; i < 520; i++) {
        const x = Math.floor(rnd() * w);
        const y = Math.floor(rnd() * h);
        g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(18,24,34,0.10)';
        g.fillRect(x, y, 2, 2);
      }
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(30,38,50,0.05)';
        g.beginPath();
        g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 26, 8 + rnd() * 14, rnd() * 3, 0, 6.29);
        g.fill();
      }
      g.fillStyle = '#8e949c';
      g.fillRect(0, 0, w, 2);
      g.fillRect(0, 0, 2, h);
      g.fillRect(0, 126, w, 2);
      g.fillRect(126, 0, 2, h);
      g.fillStyle = 'rgba(255,255,255,0.20)';
      g.fillRect(2, 2, w - 2, 1);
      g.fillRect(2, 128, w - 2, 1);
    },
    { repeat: [18, 18] }
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshBasicMaterial({ map: floorTex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 5);
  scene.add(floor);

  // Back wall: pale panels with a faint damp band near the floor.
  const wallTex = canvasTexture(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#ece8e0';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#dbd6cc';
      g.fillRect(0, 0, 2, h);
      g.fillRect(128, 0, 2, h);
      g.fillRect(0, 196, w, 2);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(2, 0, 1, h);
      g.fillRect(130, 0, 1, h);
      g.fillRect(0, 198, w, 1);
      const grad = g.createLinearGradient(0, 200, 0, h);
      grad.addColorStop(0, 'rgba(110,100,85,0)');
      grad.addColorStop(1, 'rgba(110,100,85,0.10)');
      g.fillStyle = grad;
      g.fillRect(0, 200, w, h - 200);
    },
    { repeat: [8, 1] }
  );
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ map: wallTex }));
  wall.position.set(0, 5, WALL_Z);
  scene.add(wall);

  // Skirting board.
  const skirt = shadeBox(40, 0.3, 0.12, '#8d949c', '#868d95', '#a9afb6');
  skirt.position.set(0, 0.15, WALL_Z + 0.06);
  scene.add(skirt);

  // Roller door, left of centre, so the car sits in front of its right side.
  const DOOR_X = -1.3;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.38), new THREE.MeshBasicMaterial({ map: doorTexture() }));
  door.position.set(DOOR_X, 1.69, WALL_Z + 0.05);
  scene.add(door);
  for (const sx of [-1, 1]) {
    const post = shadeBox(0.26, 3.62, 0.2, '#7c848d', '#6f7780', '#a2a9b1');
    post.position.set(DOOR_X + sx * 3.53, 1.81, WALL_Z + 0.11);
    scene.add(post);
  }
  const lintel = shadeBox(7.32, 0.26, 0.2, '#7c848d', '#6f7780', '#a2a9b1');
  lintel.position.set(DOOR_X, 3.49, WALL_Z + 0.11);
  scene.add(lintel);
  const handle = shadeBox(0.34, 0.08, 0.08, '#3a424d', '#2f363f', '#56606d');
  handle.position.set(DOOR_X, 1.15, WALL_Z + 0.12);
  scene.add(handle);

  // Sign over the door.
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.6), new THREE.MeshBasicMaterial({ map: signTexture() }));
  sign.position.set(DOOR_X, 3.96, WALL_Z + 0.06);
  scene.add(sign);

  // Hanging lamps: cord, shade, warm bulb and a soft glow with a light pool.
  const glowTex = glowTexture();
  const addLamp = (x, z) => {
    const cord = shadeBox(0.05, 2.36, 0.05, '#262c34', '#20252c', '#343b45');
    cord.position.set(x, 4.42, z);
    scene.add(cord);
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.44, 0.36, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#2f4a4a', side: THREE.DoubleSide })
    );
    shade.position.set(x, 3.08, z);
    scene.add(shade);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), flat('#243a3a'));
    cap.position.set(x, 3.27, z);
    scene.add(cap);
    const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.12), flat('#ffe9b0'));
    bulb.position.set(x, 2.9, z + 0.01);
    scene.add(bulb);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffdca0', transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    glow.position.set(x, 2.9, z + 0.02);
    scene.add(glow);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffdca0', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.012, z);
    scene.add(pool);
  };
  addLamp(-2.4, -2.0);
  addLamp(1.7, -2.0);

  // Painted bay lines on the floor.
  const lineMat = new THREE.MeshBasicMaterial({ color: '#f4efe2', transparent: true, opacity: 0.5 });
  for (const sx of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 6.0), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(sx * 2.55, 0.006, 1.5);
    scene.add(line);
  }

  // Tyre stack against the wall, right of the door.
  const tyres = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.625),
    new THREE.MeshBasicMaterial({ map: tyresTexture(), transparent: true, alphaTest: 0.5 })
  );
  tyres.position.set(2.55, 0.8125, -5.9);
  scene.add(tyres);

  // Shelf with paint cans on the wall.
  const shelf = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.13),
    new THREE.MeshBasicMaterial({ map: shelfTexture(), transparent: true, alphaTest: 0.5 })
  );
  shelf.position.set(3.95, 2.12, WALL_Z + 0.07);
  scene.add(shelf);

  // Tool chest under the shelf.
  const chestSide = flat('#a33420');
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.91, 0.55), [
    chestSide,
    chestSide,
    flat('#3a414d'),
    chestSide,
    new THREE.MeshBasicMaterial({ map: chestTexture() }),
    chestSide,
  ]);
  chest.position.set(3.95, 0.455, -5.95);
  scene.add(chest);
  const tray = shadeBox(1.1, 0.22, 0.4, '#39414d', '#2f3640', '#56606d');
  tray.position.set(3.95, 1.02, -5.98);
  scene.add(tray);
}
