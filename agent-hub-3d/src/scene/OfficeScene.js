import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  buildOfficeArchitecture,
  buildMeetingRoom,
  buildLoungeAndPantry,
  buildNeonWall,
  buildPlants
} from './Architecture.js';
import {
  buildLeadDesk,
  buildLeadAgent,
  buildAdditionalAgents,
  buildFloatingIcons
} from './AgentRig.js';
import { createNeonTextTexture } from './Textures.js';

export class OfficeSceneController {
  constructor(container, { agents, brandName, initialMotionPaused, onAgentSelect }) {
    this.container = container;
    this.onAgentSelect = onAgentSelect;
    this.isMotionPaused = Boolean(initialMotionPaused);
    this.currentAction = 'wave';
    this.elapsedSeconds = 0;
    this.frameId = null;
    this.targetCamPos = null;
    this.targetControlsPos = null;
    this.pointerDownPos = null;

    this.floatingIcons = [];
    this.lights = {};
    this.neonMaterials = [];
    this.allAgentRigs = [];
    this.agentClickMeshes = [];
    this.screenTextures = {};
    this.agentColors = {};
    this.agentStates = {};

    agents.forEach((a) => {
      this.agentColors[a.id] = new THREE.Color(a.color).getHex();
      this.agentStates[a.id] = { activeUntil: 0, alertUntil: 0 };
    });

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeef2f6);
    this.scene.fog = new THREE.Fog(0xeef2f6, 18, 42);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0.4, 6.4, 10.6);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0.2, 1.1, -0.4);
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 20;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.addEventListener('start', () => {
      this.targetCamPos = null;
      this.targetControlsPos = null;
    });
    this.controls.update();

    this.cameraPresets = {
      default: { pos: new THREE.Vector3(0.4, 6.4, 10.6), target: new THREE.Vector3(0.2, 1.1, -0.4) },
      agent: { pos: new THREE.Vector3(0.25, 2.35, 3.85), target: new THREE.Vector3(0.25, 1.15, 0.55) },
      tech: { pos: new THREE.Vector3(-3.2, 2.35, 4.45), target: new THREE.Vector3(-4.6, 1.15, 1.45) },
      creative: { pos: new THREE.Vector3(3.05, 2.35, 4.35), target: new THREE.Vector3(4.4, 1.15, 1.25) },
      admin: { pos: new THREE.Vector3(2.15, 2.25, -0.95), target: new THREE.Vector3(0.2, 1.1, -2.35) },
      meeting: { pos: new THREE.Vector3(-0.6, 3.1, 1.5), target: new THREE.Vector3(-3.8, 1.2, -3.5) },
      lounge: { pos: new THREE.Vector3(1.6, 2.9, 2.1), target: new THREE.Vector3(4.8, 1.0, -2.1) }
    };

    this.setupLighting();
    buildOfficeArchitecture(this.scene);
    buildMeetingRoom(this.scene);
    buildLoungeAndPantry(this.scene);
    this.neonSignMat = buildNeonWall(this.scene, this.neonMaterials, brandName);
    buildLeadDesk(this.scene, this.screenTextures);
    buildLeadAgent(this.scene, this.allAgentRigs, this.agentClickMeshes);
    buildAdditionalAgents(this.scene, this.screenTextures, this.allAgentRigs, this.agentClickMeshes);
    buildFloatingIcons(this.scene, this.floatingIcons);
    buildPlants(this.scene);

    this.handleResize = this.handleResize.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.animate = this.animate.bind(this);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.animate();
  }

  setupLighting() {
    this.lights.ambient = new THREE.AmbientLight(0xffffff, 0.34);
    this.scene.add(this.lights.ambient);

    this.lights.hemi = new THREE.HemisphereLight(0xe0f2fe, 0xb08968, 0.28);
    this.scene.add(this.lights.hemi);

    this.lights.sun = new THREE.DirectionalLight(0xfffbeb, 0.78);
    this.lights.sun.position.set(-8, 10, 6);
    this.lights.sun.castShadow = true;
    this.lights.sun.shadow.mapSize.width = 2048;
    this.lights.sun.shadow.mapSize.height = 2048;
    this.lights.sun.shadow.camera.near = 1;
    this.lights.sun.shadow.camera.far = 30;
    this.lights.sun.shadow.camera.left = -10;
    this.lights.sun.shadow.camera.right = 10;
    this.lights.sun.shadow.camera.top = 10;
    this.lights.sun.shadow.camera.bottom = -10;
    this.lights.sun.shadow.bias = -0.0005;
    this.scene.add(this.lights.sun);

    this.lights.neonBlue = new THREE.PointLight(0x38bdf8, 0.32, 9);
    this.lights.neonBlue.position.set(4.5, 3.0, -4.5);
    this.scene.add(this.lights.neonBlue);

    this.lights.deskFill = new THREE.PointLight(0xffe4c4, 0.24, 7);
    this.lights.deskFill.position.set(0.3, 2.8, 1.8);
    this.scene.add(this.lights.deskFill);

    this.lights.meetingLight = new THREE.PointLight(0xfff5e6, 0.24, 8);
    this.lights.meetingLight.position.set(-3.8, 3.4, -3.5);
    this.scene.add(this.lights.meetingLight);
  }

  setCameraPreset(key) {
    const preset = this.cameraPresets[key];
    if (!preset) return;
    this.targetCamPos = preset.pos.clone();
    this.targetControlsPos = preset.target.clone();
  }

  setAction(action) {
    this.currentAction = action;
  }

  setMotionPaused(paused) {
    this.isMotionPaused = Boolean(paused);
  }

  setNightMode(isNight) {
    if (isNight) {
      this.scene.background = new THREE.Color(0x0b1120);
      this.scene.fog.color = new THREE.Color(0x0b1120);
      this.renderer.toneMappingExposure = 1.0;
      this.lights.ambient.intensity = 0.22;
      this.lights.sun.intensity = 0.15;
      this.lights.hemi.intensity = 0.15;
      this.lights.neonBlue.intensity = 2.6;
      this.lights.deskFill.intensity = 1.4;
      this.lights.meetingLight.intensity = 0.9;
    } else {
      this.scene.background = new THREE.Color(0xeef2f6);
      this.scene.fog.color = new THREE.Color(0xeef2f6);
      this.renderer.toneMappingExposure = 0.85;
      this.lights.ambient.intensity = 0.34;
      this.lights.sun.intensity = 0.78;
      this.lights.hemi.intensity = 0.28;
      this.lights.neonBlue.intensity = 0.32;
      this.lights.deskFill.intensity = 0.24;
      this.lights.meetingLight.intensity = 0.24;
    }
  }

  updateBrandNeon(brandName) {
    if (!this.neonSignMat) return;
    const parts = String(brandName || 'AGENT HUB').trim().split(/\s+/).filter(Boolean);
    const formatted = parts.length > 1 ? `${parts.slice(0, -1).join(' ')}\n${parts[parts.length - 1]}` : brandName;
    if (this.neonSignMat.map) this.neonSignMat.map.dispose();
    this.neonSignMat.map = createNeonTextTexture(formatted);
    this.neonSignMat.needsUpdate = true;
  }

  triggerAgentActive(agentId, durationMs = 7000) {
    if (this.agentStates[agentId]) {
      this.agentStates[agentId].activeUntil = performance.now() + durationMs;
    }
  }

  triggerAgentAlert(agentId, durationMs = 5000) {
    if (this.agentStates[agentId]) {
      this.agentStates[agentId].alertUntil = performance.now() + durationMs;
    }
  }

  handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  handlePointerDown(e) {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  handlePointerUp(e) {
    if (!this.pointerDownPos) return;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    this.pointerDownPos = null;
    if (dist > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.agentClickMeshes, true);
    if (hits.length > 0) {
      const agentId = hits[0].object.userData.agentId;
      if (agentId && this.onAgentSelect) {
        this.onAgentSelect(agentId);
      }
    }
  }

  animate() {
    this.frameId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.targetCamPos && this.targetControlsPos) {
      const alpha = 1 - Math.exp(-7 * dt);
      this.camera.position.lerp(this.targetCamPos, alpha);
      this.controls.target.lerp(this.targetControlsPos, alpha);
      if (
        this.camera.position.distanceTo(this.targetCamPos) < 0.05 &&
        this.controls.target.distanceTo(this.targetControlsPos) < 0.05
      ) {
        this.camera.position.copy(this.targetCamPos);
        this.controls.target.copy(this.targetControlsPos);
        this.targetCamPos = null;
        this.targetControlsPos = null;
      }
    }

    this.controls.update();

    if (!this.isMotionPaused) {
      this.elapsedSeconds += dt;
      const t = this.elapsedSeconds;

      this.floatingIcons.forEach((icon) => {
        const { baseY, phase, speed } = icon.userData;
        icon.position.y = baseY + Math.sin(t * speed + phase) * 0.09;
      });

      const nowMs = performance.now();
      this.allAgentRigs.forEach((rig) => {
        const p = rig.phase || 0;
        const st = rig.id ? this.agentStates[rig.id] : null;
        const isAlert = st && nowMs < st.alertUntil;
        const isActive = st && nowMs < st.activeUntil;
        const activeMode = isActive ? 'typing' : this.currentAction;

        if (rig.statusRing) {
          if (isAlert) {
            rig.statusRing.material.color.setHex(0xef4444);
            rig.statusRing.material.opacity = 0.75 + Math.sin(t * 14) * 0.2;
            rig.statusRing.scale.setScalar(1.08 + Math.sin(t * 10) * 0.06);
          } else if (isActive) {
            rig.statusRing.material.color.setHex(0x10b981);
            rig.statusRing.material.opacity = 0.7 + Math.sin(t * 8) * 0.15;
            rig.statusRing.scale.setScalar(1.05 + Math.sin(t * 6) * 0.04);
          } else {
            const baseHex = this.agentColors[rig.id] ?? 0x0284c7;
            rig.statusRing.material.color.setHex(baseHex);
            rig.statusRing.material.opacity = 0.34;
            rig.statusRing.scale.setScalar(1.0);
          }
        }

        rig.torso.position.y = 0.1 + Math.sin(t * 2.2 + p) * 0.012;
        if (isAlert) {
          rig.headGroup.rotation.y = Math.sin(t * 14) * 0.22;
          rig.headGroup.rotation.x = 0.05;
        } else {
          rig.headGroup.rotation.x = Math.sin(t * 1.4 + p) * 0.06;
          rig.headGroup.rotation.y = Math.sin(t * 0.9 + p) * 0.12;
        }

        if (activeMode === 'wave') {
          rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.x, -2.1, 0.1);
          rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(
            rig.leftArmPivot.rotation.z,
            -0.35 + Math.sin(t * 6.5 + p) * 0.28,
            0.2
          );
          rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.x, -0.65, 0.1);
        } else if (activeMode === 'typing') {
          rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
            rig.leftArmPivot.rotation.x,
            -0.85 + Math.sin(t * 12 + p) * 0.06,
            0.15
          );
          rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, 0.1, 0.1);
          rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(
            rig.rightArmPivot.rotation.x,
            -0.85 + Math.cos(t * 12 + p) * 0.06,
            0.15
          );
        } else {
          rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.x, -0.55, 0.08);
          rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, 0, 0.08);
          rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.x, -0.55, 0.08);
        }
      });
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.frameId) cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
