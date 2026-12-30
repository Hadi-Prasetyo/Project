import * as THREE from 'three';
import { createWoodFloorTexture, createNeonTextTexture } from './Textures.js';

export function buildOfficeArchitecture(scene) {
  const floorTex = createWoodFloorTexture();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 14),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.04 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 1.2);
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 5.2, 0.3), wallMat);
  backWall.position.set(0, 2.6, -5.8);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 14), wallMat);
  rightWall.position.set(8.85, 2.6, 1.2);
  rightWall.receiveShadow = true;
  scene.add(rightWall);

  const leftWallBottom = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 14), wallMat);
  leftWallBottom.position.set(-8.85, 0.5, 1.2);
  scene.add(leftWallBottom);

  const leftWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 14), wallMat);
  leftWallTop.position.set(-8.85, 4.75, 1.2);
  scene.add(leftWallTop);

  const winGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(13.5, 3.3),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.1
    })
  );
  winGlass.rotation.y = Math.PI / 2;
  winGlass.position.set(-8.7, 2.65, 1.2);
  scene.add(winGlass);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  for (let z = -5.5; z <= 7.5; z += 3.25) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.4, 0.12), frameMat);
    mullion.position.set(-8.75, 2.65, z);
    scene.add(mullion);
  }

  const ceilingBeamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffdf5,
    emissiveIntensity: 0.45
  });
  for (let x = -4; x <= 4; x += 4) {
    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.25), ceilingBeamMat);
    lightStrip.position.set(x, 4.8, -1.0);
    scene.add(lightStrip);
  }
}

export function buildMeetingRoom(scene) {
  const group = new THREE.Group();
  group.position.set(-3.8, 0, -3.5);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcffafe,
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.1
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });

  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 0.08), glassMat);
  frontGlass.position.set(0, 1.8, 2.2);
  group.add(frontGlass);

  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.6, 4.4), glassMat);
  sideGlass.position.set(3.4, 1.8, 0);
  group.add(sideGlass);

  const topFront = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.12, 0.14), frameMat);
  topFront.position.set(0, 3.6, 2.2);
  group.add(topFront);

  const topSide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 4.5), frameMat);
  topSide.position.set(3.4, 3.6, 0);
  group.add(topSide);

  const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.65, 0.14), frameMat);
  cornerPost.position.set(3.4, 1.825, 2.2);
  group.add(cornerPost);

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.1, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xc8a982, roughness: 0.6 })
  );
  tableTop.position.set(0, 0.78, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.76, 12);
  [[-1.3, -0.45], [1.3, -0.45], [-1.3, 0.45], [1.3, 0.45]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, 0.38, lz);
    group.add(leg);
  });

  const chairColors = [0x475569, 0x0ea5e9, 0x64748b];
  [-1.1, 0, 1.1].forEach((cx, i) => {
    [1.0, -1.0].forEach((cz) => {
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.08, 0.45),
        new THREE.MeshStandardMaterial({ color: chairColors[i % chairColors.length], roughness: 0.8 })
      );
      seat.position.set(cx, 0.48, cz);
      group.add(seat);
    });
  });

  const tv = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 1.15, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e3a8a, emissiveIntensity: 0.35 })
  );
  tv.position.set(0, 2.0, -2.08);
  group.add(tv);

  const pendantCols = [0xa5f3fc, 0xfed7aa, 0xbae6fd];
  [-0.9, 0, 0.9].forEach((px, i) => {
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: pendantCols[i], roughness: 0.4 })
    );
    shade.position.set(px, 2.95, 0);
    group.add(shade);
  });

  scene.add(group);
}

export function buildLoungeAndPantry(scene) {
  const group = new THREE.Group();

  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.03, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 1.0 })
  );
  rug.position.set(4.5, 0.015, -1.8);
  rug.receiveShadow = true;
  group.add(rug);

  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xf5ebe0, roughness: 0.92 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xe07a5f, roughness: 0.9 });

  function createSofa(x, z, rotY) {
    const s = new THREE.Group();
    s.position.set(x, 0, z);
    s.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.9), sofaMat);
    base.position.y = 0.26;
    base.castShadow = true;
    base.receiveShadow = true;
    s.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.22), sofaMat);
    back.position.set(0, 0.62, -0.34);
    back.castShadow = true;
    s.add(back);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.88), sofaMat);
    armL.position.set(-0.98, 0.48, 0);
    s.add(armL);
    const armR = armL.clone();
    armR.position.x = 0.98;
    s.add(armR);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.14), cushionMat);
    pillow.position.set(-0.62, 0.58, -0.15);
    pillow.rotation.z = 0.18;
    s.add(pillow);
    return s;
  }

  group.add(createSofa(4.2, -2.9, 0));
  group.add(createSofa(5.9, -1.6, -Math.PI / 2));

  const coffeeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24),
    new THREE.MeshStandardMaterial({ color: 0xdeb887, roughness: 0.6 })
  );
  coffeeTop.position.set(4.5, 0.42, -1.6);
  coffeeTop.castShadow = true;
  group.add(coffeeTop);

  const coffeeLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.28, 0.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
  );
  coffeeLeg.position.set(4.5, 0.2, -1.6);
  group.add(coffeeLeg);

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.92, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.7 })
  );
  counter.position.set(7.1, 0.46, -5.2);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.66, 0.08, 0.78),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  );
  counterTop.position.set(7.1, 0.95, -5.2);
  group.add(counterTop);

  const machine = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.42, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.3 })
  );
  machine.position.set(6.8, 1.18, -5.2);
  machine.castShadow = true;
  group.add(machine);

  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.06, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.7 })
  );
  shelf.position.set(7.1, 2.2, -5.45);
  group.add(shelf);

  scene.add(group);
}

export function buildNeonWall(scene, neonMaterials, brandName = 'AGENT HUB') {
  const parts = brandName.trim().split(/\s+/).filter(Boolean);
  const formatted = parts.length > 1 ? `${parts.slice(0, -1).join(' ')}\n${parts[parts.length - 1]}` : brandName;
  const neonTex = createNeonTextTexture(formatted);
  const neonMat = new THREE.MeshBasicMaterial({
    map: neonTex,
    transparent: true,
    depthWrite: false
  });
  const neonPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), neonMat);
  neonPlane.position.set(3.8, 3.05, -5.62);
  scene.add(neonPlane);
  neonMaterials.push(neonMat);

  const ledColors = [0x38bdf8, 0xfdba74, 0x6ee7b7];
  const ledConfigs = [
    { x: 1.5, y: 2.6, w: 0.06, h: 2.4, c: 0 },
    { x: 1.9, y: 3.77, w: 0.85, h: 0.06, c: 1 },
    { x: 5.7, y: 3.2, w: 0.06, h: 1.8, c: 2 },
    { x: 6.2, y: 2.3, w: 1.0, h: 0.06, c: 0 }
  ];
  ledConfigs.forEach((cfg) => {
    const mat = new THREE.MeshStandardMaterial({
      color: ledColors[cfg.c],
      emissive: ledColors[cfg.c],
      emissiveIntensity: 0.9,
      roughness: 0.2
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, 0.04), mat);
    bar.position.set(cfg.x, cfg.y, -5.62);
    scene.add(bar);
    neonMaterials.push(mat);
  });

  return neonMat;
}

export function buildPlants(scene) {
  const potMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.75 });
  const leafLightMat = new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 0.75 });

  function addMonstera(x, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.48, 18), potMat);
    pot.position.y = 0.24;
    pot.castShadow = true;
    g.add(pot);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 8),
        i % 2 === 0 ? leafMat : leafLightMat
      );
      leaf.scale.set(0.85, 0.12, 1.35);
      leaf.position.set(Math.cos(angle) * 0.26, 0.72 + (i % 2) * 0.18, Math.sin(angle) * 0.26);
      leaf.rotation.y = -angle;
      leaf.rotation.z = 0.45;
      leaf.castShadow = true;
      g.add(leaf);
    }
    scene.add(g);
  }

  addMonstera(2.2, -3.8, 1.15);
  addMonstera(6.4, 0.6, 1.0);
  addMonstera(-7.2, -2.5, 1.1);

  const miniPot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.1, 14), potMat);
  miniPot.position.set(-1.12, 0.91, 0.45);
  scene.add(miniPot);
  const succ = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), leafLightMat);
  succ.position.set(-1.12, 1.0, 0.45);
  scene.add(succ);
}
