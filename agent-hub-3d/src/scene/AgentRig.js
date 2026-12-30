import * as THREE from 'three';
import {
  createChatMonitorTexture,
  createDashboardMonitorTexture,
  createSmileCupTexture,
  createCodeMonitorTexture,
  createCreativeMonitorTexture
} from './Textures.js';

function createStatusRing(scene, x, y, z, hexColor) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.62, 32),
    new THREE.MeshBasicMaterial({
      color: hexColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y, z);
  scene.add(ring);
  return ring;
}

export function buildLeadDesk(scene, screenTextures) {
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0.25, 0, 1.15);

  const deskTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.09, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xead4b9, roughness: 0.55 })
  );
  deskTop.position.set(0, 0.82, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });
  const drawer = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.72, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 })
  );
  drawer.position.set(-1.15, 0.36, 0);
  drawer.castShadow = true;
  deskGroup.add(drawer);

  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 1.1), legMat);
  legR.position.set(1.35, 0.4, 0);
  deskGroup.add(legR);

  screenTextures.chat = createChatMonitorTexture();
  screenTextures.dash = createDashboardMonitorTexture();

  const monitorStandMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });

  function createMonitor(x, z, rotY, tex) {
    const m = new THREE.Group();
    m.position.set(x, 0.87, z);
    m.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.2), monitorStandMat);
    m.add(base);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.05), monitorStandMat);
    neck.position.set(0, 0.14, -0.05);
    m.add(neck);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.66, 0.04), monitorStandMat);
    body.position.set(0, 0.42, 0);
    body.castShadow = true;
    m.add(body);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 0.6),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    screen.position.set(0, 0.42, 0.022);
    m.add(screen);
    return m;
  }

  deskGroup.add(createMonitor(-0.62, 0.22, Math.PI + 0.18, screenTextures.chat));
  deskGroup.add(createMonitor(0.62, 0.22, Math.PI - 0.18, screenTextures.dash));

  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.18), monitorStandMat);
  kb.position.set(0, 0.88, -0.25);
  deskGroup.add(kb);

  const mouseObj = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.12), monitorStandMat);
  mouseObj.position.set(0.42, 0.88, -0.25);
  deskGroup.add(mouseObj);

  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.3), monitorStandMat);
  tablet.position.set(-0.98, 0.88, -0.22);
  tablet.rotation.y = 0.25;
  deskGroup.add(tablet);

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.13, 20),
    new THREE.MeshStandardMaterial({ map: createSmileCupTexture(), roughness: 0.3 })
  );
  cup.position.set(-0.52, 0.93, -0.25);
  cup.rotation.y = -Math.PI / 2;
  cup.castShadow = true;
  deskGroup.add(cup);

  const holder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.05, 0.14, 16),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
  );
  holder.position.set(0.95, 0.93, -0.15);
  deskGroup.add(holder);

  [0xf59e0b, 0x38bdf8, 0xf43f5e].forEach((col, i) => {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: col })
    );
    p.position.set(0.94 + i * 0.015, 0.98, -0.15);
    p.rotation.z = (i - 1) * 0.18;
    deskGroup.add(p);
  });

  scene.add(deskGroup);
}

export function buildLeadAgent(scene, allAgentRigs, agentClickMeshes) {
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.25, 0, 0.18);

  const chairMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 });

  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 16), metalMat);
  cBase.position.y = 0.08;
  chairGroup.add(cBase);

  const cPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 12), metalMat);
  cPole.position.y = 0.3;
  chairGroup.add(cPole);

  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.58), chairMat);
  cSeat.position.set(0, 0.55, 0);
  cSeat.castShadow = true;
  chairGroup.add(cSeat);

  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.76, 0.09), chairMat);
  cBack.position.set(0, 0.98, -0.26);
  cBack.castShadow = true;
  chairGroup.add(cBack);
  scene.add(chairGroup);

  const root = new THREE.Group();
  root.position.set(0.25, 0.6, 0.22);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b490, roughness: 0.55 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.7 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.8 });
  const headsetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.4 });

  const torso = new THREE.Group();
  torso.position.y = 0.1;

  const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.28), suitMat);
  jacket.position.y = 0.28;
  jacket.castShadow = true;
  torso.add(jacket);

  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.295), shirtMat);
  shirt.position.set(0, 0.32, 0.005);
  torso.add(shirt);

  const lanyardMat = new THREE.MeshStandardMaterial({ color: 0x2563eb });
  const lStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.305), lanyardMat);
  lStrapL.position.set(-0.05, 0.38, 0.008);
  lStrapL.rotation.z = -0.25;
  torso.add(lStrapL);

  const lStrapR = lStrapL.clone();
  lStrapR.position.x = 0.05;
  lStrapR.rotation.z = 0.25;
  torso.add(lStrapR);

  const idCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.14, 0.015),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  idCard.position.set(0, 0.18, 0.155);
  torso.add(idCard);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 24), skinMat);
  head.scale.set(0.96, 1.05, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairTop.position.set(0, 0.03, -0.02);
  hairTop.rotation.x = -0.15;
  headGroup.add(hairTop);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.085, 0.085].forEach((ex) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), eyeWhiteMat);
    ew.position.set(ex, 0.02, 0.205);
    headGroup.add(ew);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), eyeMat);
    pupil.position.set(ex, 0.02, 0.232);
    headGroup.add(pupil);
  });

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.012, 8, 16, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  smile.position.set(0, -0.065, 0.215);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.022, 10, 28, Math.PI), headsetMat);
  band.position.set(0, 0.02, 0);
  headGroup.add(band);

  [-0.255, 0.255].forEach((hx) => {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 16), headsetMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(hx, 0, 0);
    headGroup.add(ear);
  });

  const micBoom = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.012), headsetMat);
  micBoom.position.set(-0.18, -0.08, 0.14);
  micBoom.rotation.y = 0.7;
  headGroup.add(micBoom);

  const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), headsetMat);
  micTip.position.set(-0.09, -0.08, 0.22);
  headGroup.add(micTip);

  torso.add(headGroup);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.3, 0.48, 0);
  const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.42, 14), suitMat);
  leftSleeve.position.set(-0.06, -0.18, 0.06);
  leftSleeve.rotation.z = -0.22;
  leftArmPivot.add(leftSleeve);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 14), skinMat);
  leftHand.position.set(-0.11, -0.38, 0.08);
  leftArmPivot.add(leftHand);
  torso.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.3, 0.48, 0);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.42, 14), suitMat);
  rightSleeve.position.set(0.06, -0.18, 0.06);
  rightSleeve.rotation.z = 0.22;
  rightArmPivot.add(rightSleeve);
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 14), skinMat);
  rightHand.position.set(0.11, -0.38, 0.08);
  rightArmPivot.add(rightHand);
  torso.add(rightArmPivot);

  root.add(torso);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.75 });
  [-0.12, 0.12].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.46, 14), legMat);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(lx, 0.04, 0.22);
    root.add(thigh);
  });

  scene.add(root);

  const ring = createStatusRing(scene, 0.25, 0.04, 0.22, 0x0284c7);
  root.userData.agentId = 'lead';
  root.traverse((obj) => {
    if (obj.isMesh) obj.userData.agentId = 'lead';
  });
  agentClickMeshes.push(root);

  allAgentRigs.push({
    id: 'lead',
    root,
    torso,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    statusRing: ring,
    phase: 0
  });
}

function buildCompactDesk(scene, x, z, rotY, monitorTex, deskColor = 0xead4b9, withTablet = false) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.08, 1.05),
    new THREE.MeshStandardMaterial({ color: deskColor, roughness: 0.55 })
  );
  top.position.set(0, 0.8, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
  [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), legMat);
    leg.position.set(lx, 0.39, lz);
    g.add(leg);
  });

  const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.58, 0.04), standMat);
  body.position.set(0, 1.24, 0.22);
  body.castShadow = true;
  g.add(body);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.52),
    new THREE.MeshBasicMaterial({ map: monitorTex })
  );
  screen.position.set(0, 1.24, 0.198);
  screen.rotation.y = Math.PI;
  g.add(screen);

  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.025, 0.16), standMat);
  kb.position.set(0, 0.85, -0.18);
  g.add(kb);

  if (withTablet) {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.26), standMat);
    tab.position.set(0.62, 0.85, -0.14);
    tab.rotation.y = -0.3;
    g.add(tab);
  }

  scene.add(g);
}

function buildStylizedAgent(scene, cfg, allAgentRigs, agentClickMeshes) {
  const chairGroup = new THREE.Group();
  chairGroup.position.set(cfg.x, 0, cfg.z);
  chairGroup.rotation.y = cfg.rotY;

  const chairMat = new THREE.MeshStandardMaterial({ color: cfg.chairColor || 0x475569, roughness: 0.75 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 });

  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 14), metalMat);
  cBase.position.y = 0.06;
  chairGroup.add(cBase);
  const cPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 10), metalMat);
  cPole.position.y = 0.28;
  chairGroup.add(cPole);
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.54), chairMat);
  cSeat.position.set(0, 0.53, 0);
  cSeat.castShadow = true;
  chairGroup.add(cSeat);
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.08), chairMat);
  cBack.position.set(0, 0.92, -0.24);
  cBack.castShadow = true;
  chairGroup.add(cBack);
  scene.add(chairGroup);

  const root = new THREE.Group();
  root.position.set(cfg.x, 0.58, cfg.z);
  root.rotation.y = cfg.rotY;

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.55 });
  const topMat = new THREE.MeshStandardMaterial({ color: cfg.topColor, roughness: 0.7 });
  const innerMat = new THREE.MeshStandardMaterial({ color: cfg.innerColor || 0xffffff, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.8 });
  const headsetMat = new THREE.MeshStandardMaterial({ color: cfg.headsetColor || 0x1e293b, roughness: 0.35, metalness: 0.4 });

  const torso = new THREE.Group();
  torso.position.y = 0.1;

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.26), topMat);
  body.position.y = 0.26;
  body.castShadow = true;
  torso.add(body);

  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.275), innerMat);
  inner.position.set(0, 0.3, 0.005);
  torso.add(inner);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.74, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 20), skinMat);
  head.scale.set(0.96, 1.04, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hair.position.set(0, 0.03, -0.02);
  hair.rotation.x = -0.15;
  headGroup.add(hair);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  [-0.075, 0.075].forEach((ex) => {
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), eyeMat);
    pupil.position.set(ex, 0.02, 0.205);
    headGroup.add(pupil);
  });

  if (cfg.hasHeadset) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.02, 8, 24, Math.PI), headsetMat);
    band.position.set(0, 0.02, 0);
    headGroup.add(band);
    [-0.24, 0.24].forEach((hx) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), headsetMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(hx, 0, 0);
      headGroup.add(ear);
    });
  }

  torso.add(headGroup);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.28, 0.45, 0);
  const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.38, 12), topMat);
  leftSleeve.position.set(-0.05, -0.16, 0.06);
  leftSleeve.rotation.z = -0.2;
  leftArmPivot.add(leftSleeve);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), skinMat);
  leftHand.position.set(-0.09, -0.34, 0.08);
  leftArmPivot.add(leftHand);
  torso.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.28, 0.45, 0);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.38, 12), topMat);
  rightSleeve.position.set(0.05, -0.16, 0.06);
  rightSleeve.rotation.z = 0.2;
  rightArmPivot.add(rightSleeve);
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), skinMat);
  rightHand.position.set(0.09, -0.34, 0.08);
  rightArmPivot.add(rightHand);
  torso.add(rightArmPivot);

  root.add(torso);

  const legMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor || 0x334155, roughness: 0.8 });
  [-0.11, 0.11].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.42, 12), legMat);
    thigh.rotation.x = Math.PI / 2;
    thigh.position.set(lx, 0.04, 0.2);
    root.add(thigh);
  });

  scene.add(root);

  const ring = createStatusRing(scene, cfg.x, 0.04, cfg.z, cfg.ringColor || 0x38bdf8);
  if (cfg.id) {
    root.traverse((obj) => {
      if (obj.isMesh) obj.userData.agentId = cfg.id;
    });
    agentClickMeshes.push(root);
  }

  allAgentRigs.push({
    id: cfg.id,
    root,
    torso,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    statusRing: ring,
    phase: cfg.phase || 0
  });
}

export function buildAdditionalAgents(scene, screenTextures, allAgentRigs, agentClickMeshes) {
  const codeTex = createCodeMonitorTexture();
  const creativeTex = createCreativeMonitorTexture();

  buildCompactDesk(scene, -4.4, 2.05, 0.35, codeTex, 0xdbeafe, false);
  buildStylizedAgent(
    scene,
    {
      id: 'tech',
      ringColor: 0x0891b2,
      x: -4.75,
      z: 1.15,
      rotY: 0.35,
      skinColor: 0xf1c27d,
      topColor: 0x0f172a,
      innerColor: 0x22d3ee,
      hairColor: 0x1e293b,
      hasHeadset: true,
      headsetColor: 0x06b6d4,
      chairColor: 0x1e293b,
      phase: 1.4
    },
    allAgentRigs,
    agentClickMeshes
  );

  buildCompactDesk(scene, 4.2, 1.85, -0.45, creativeTex, 0xfef3c7, true);
  buildStylizedAgent(
    scene,
    {
      id: 'creative',
      ringColor: 0xea580c,
      x: 4.58,
      z: 0.98,
      rotY: -0.45,
      skinColor: 0xd9a077,
      topColor: 0xea580c,
      innerColor: 0xfef3c7,
      hairColor: 0x271c19,
      hasHeadset: false,
      chairColor: 0x78716c,
      phase: 2.8
    },
    allAgentRigs,
    agentClickMeshes
  );

  buildCompactDesk(scene, 0.2, -1.75, 0, screenTextures.dash, 0xe7e5e4, false);
  buildStylizedAgent(
    scene,
    {
      id: 'admin',
      ringColor: 0x059669,
      x: 0.2,
      z: -2.65,
      rotY: 0,
      skinColor: 0xebb999,
      topColor: 0x6b8e78,
      innerColor: 0xffffff,
      hairColor: 0x451a03,
      hasHeadset: false,
      chairColor: 0x64748b,
      phase: 4.1
    },
    allAgentRigs,
    agentClickMeshes
  );
}

export function buildFloatingIcons(scene, floatingIcons) {
  function makeBadge(x, y, z, drawFn) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext('2d');
    drawFn(ctx);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true })
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(0.55, 0.55, 1);
    sprite.userData = { baseY: y, phase: Math.random() * Math.PI * 2, speed: 1.4 + Math.random() * 0.6 };
    scene.add(sprite);
    floatingIcons.push(sprite);
  }

  makeBadge(-0.4, 2.35, 0.4, (ctx) => {
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.arc(80, 80, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(52, 82);
    ctx.lineTo(72, 102);
    ctx.lineTo(110, 60);
    ctx.stroke();
  });

  makeBadge(-0.95, 1.95, 0.6, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(18, 28, 124, 88, 24);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(38, 52, 84, 12);
    ctx.fillRect(38, 76, 62, 12);
  });

  makeBadge(0.65, 2.52, 0.25, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(60, 88, 28, 0, Math.PI * 2);
    ctx.arc(88, 72, 34, 0, Math.PI * 2);
    ctx.arc(110, 92, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(80, 56);
    ctx.lineTo(62, 80);
    ctx.lineTo(98, 80);
    ctx.fill();
    ctx.fillRect(74, 78, 12, 24);
  });

  makeBadge(1.18, 1.95, 0.55, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(18, 24, 124, 112, 22);
    ctx.fill();
    const cols = ['#0284c7', '#f59e0b', '#059669', '#0891b2'];
    [36, 56, 48, 72].forEach((h, i) => {
      ctx.fillStyle = cols[i];
      ctx.fillRect(38 + i * 22, 114 - h, 14, h);
    });
  });

  makeBadge(-4.5, 2.35, 1.45, (ctx) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(18, 28, 124, 104, 22);
    ctx.fill();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(58, 56);
    ctx.lineTo(38, 80);
    ctx.lineTo(58, 104);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(102, 56);
    ctx.lineTo(122, 80);
    ctx.lineTo(102, 104);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(88, 50);
    ctx.lineTo(72, 110);
    ctx.stroke();
  });

  makeBadge(4.35, 2.35, 1.2, (ctx) => {
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(80, 80, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(64, 52);
    ctx.lineTo(112, 80);
    ctx.lineTo(64, 108);
    ctx.closePath();
    ctx.fill();
  });

  makeBadge(0.2, 2.35, -2.4, (ctx) => {
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.arc(80, 80, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(46, 86, 16, 28);
    ctx.fillRect(72, 66, 16, 48);
    ctx.fillRect(98, 48, 16, 66);
  });
}
