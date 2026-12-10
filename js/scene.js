import { LAYOUT_CONFIG } from './config.js';
import { getInitials, getNetWorthTier, matchesPersonFilter } from './data.js';
import {
  computeCameraPreset,
  computeDoubleHelixPositions,
  computeGridPositions,
  computePyramidPositions,
  computeSpherePositions,
  computeTablePositions
} from './layouts.js';

const DRAG_THRESHOLD_PX = 5;
const IDLE_STOP_FRAMES = 25;

/**
 * Convert plain layout coordinates into Three.js Object3D transform targets.
 */
function buildTargets(positions) {
  const THREE = window.THREE;
  const lookTarget = new THREE.Vector3();

  return positions.map((pos) => {
    const obj = new THREE.Object3D();
    obj.position.set(pos.x, pos.y, pos.z);
    if (pos.up) {
      obj.up.set(pos.up.x, pos.up.y, pos.up.z);
    }
    if (pos.lookAt) {
      lookTarget.set(pos.lookAt.x, pos.lookAt.y, pos.lookAt.z);
      obj.lookAt(lookTarget);
    }
    return obj;
  });
}

/**
 * Create a single 3D tile DOM node matching Image B (Country, Age, Photo, Name, Interest).
 * Uses textContent everywhere for DOM XSS safety.
 */
function createPersonTileElement(person, tier, onSelect) {
  const element = document.createElement('div');
  element.className = `person-tile ${tier.className}`;

  const header = document.createElement('div');
  header.className = 'tile-header';

  const countrySpan = document.createElement('span');
  countrySpan.textContent = person.country;

  const ageSpan = document.createElement('span');
  ageSpan.textContent = String(person.age);

  header.append(countrySpan, ageSpan);

  const photoWrap = document.createElement('div');
  photoWrap.className = 'tile-photo-wrap';

  const img = document.createElement('img');
  img.className = 'tile-photo';
  img.alt = person.name;
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';

  const initials = document.createElement('div');
  initials.className = 'tile-initials';
  initials.textContent = getInitials(person.name);

  img.addEventListener('error', () => {
    img.style.display = 'none';
    initials.style.display = 'block';
  });

  if (person.photo) {
    img.src = person.photo;
  } else {
    img.style.display = 'none';
    initials.style.display = 'block';
  }

  photoWrap.append(img, initials);

  const footer = document.createElement('div');
  footer.className = 'tile-footer';

  const nameDiv = document.createElement('div');
  nameDiv.className = 'tile-name';
  nameDiv.title = person.name;
  nameDiv.textContent = person.name;

  const interestDiv = document.createElement('div');
  interestDiv.className = 'tile-interest';
  interestDiv.title = person.interest;
  interestDiv.textContent = person.interest;

  footer.append(nameDiv, interestDiv);
  element.append(header, photoWrap, footer);

  // Guard against opening the modal after dragging to orbit the 3D scene
  let pointerDownX = 0;
  let pointerDownY = 0;

  element.addEventListener('pointerdown', (event) => {
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
  });

  element.addEventListener('click', (event) => {
    const dx = Math.abs(event.clientX - pointerDownX);
    const dy = Math.abs(event.clientY - pointerDownY);
    if (dx > DRAG_THRESHOLD_PX || dy > DRAG_THRESHOLD_PX) {
      return;
    }
    event.stopPropagation();
    onSelect(person, tier);
  });

  return element;
}

/**
 * Manages the Three.js CSS3DRenderer scene, viewport-adaptive camera framing,
 * on-demand animation loop, Auto-Rotate, and tile filtering.
 */
export class VisualizationScene {
  constructor(containerEl, onTileSelect) {
    this.containerEl = containerEl;
    this.onTileSelect = onTileSelect;

    this.camera = null;
    this.scene = null;
    this.renderer = null;
    this.controls = null;
    this.objects = [];
    this.tileEntries = [];
    this.targets = { table: [], sphere: [], helix: [], grid: [], pyramid: [] };
    this.currentLayout = 'table';

    this.animationFrameId = null;
    this.autoRotate = false;
    this.isPointerDragging = false;
    this.lastFrameTime = 0;
    this.idleFrames = 0;
    this.lastCamSignature = '';

    this._onResize = this.handleResize.bind(this);
    this._onRender = this.render.bind(this);
    this._onAnimate = this.animate.bind(this);
    this._onWakeLoop = this.wakeLoop.bind(this);
    this._onPointerDown = () => {
      this.isPointerDragging = true;
      this.wakeLoop();
    };
    this._onPointerUp = () => {
      this.isPointerDragging = false;
      this.wakeLoop();
    };
  }

  getAspect() {
    return window.innerWidth / Math.max(1, window.innerHeight);
  }

  getAdaptiveCameraPreset(layoutName = this.currentLayout) {
    return computeCameraPreset(layoutName, this.getAspect(), Math.max(1, this.objects.length));
  }

  init(records) {
    this.destroy();

    const THREE = window.THREE;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(LAYOUT_CONFIG.cameraFovDeg, width / height, 1, 20000);
    this.scene = new THREE.Scene();

    records.forEach((person) => {
      const tier = getNetWorthTier(person.netWorth);
      const element = createPersonTileElement(person, tier, this.onTileSelect);

      const objectCSS = new THREE.CSS3DObject(element);
      objectCSS.position.x = Math.random() * 4000 - 2000;
      objectCSS.position.y = Math.random() * 4000 - 2000;
      objectCSS.position.z = Math.random() * 4000 - 2000;

      this.scene.add(objectCSS);
      this.objects.push(objectCSS);
      this.tileEntries.push({ person, tier, element });
    });

    const total = this.objects.length;
    this.targets = {
      table: buildTargets(computeTablePositions(total)),
      sphere: buildTargets(computeSpherePositions(total)),
      helix: buildTargets(computeDoubleHelixPositions(total)),
      grid: buildTargets(computeGridPositions(total)),
      pyramid: buildTargets(computePyramidPositions(total))
    };

    const initialCam = this.getAdaptiveCameraPreset('table');
    this.camera.position.set(initialCam.x, initialCam.y, initialCam.z);

    this.renderer = new THREE.CSS3DRenderer();
    this.renderer.setSize(width, height);
    this.containerEl.appendChild(this.renderer.domElement);

    this.controls = new THREE.TrackballControls(this.camera, this.renderer.domElement);
    this.controls.minDistance = 400;
    this.controls.maxDistance = 14000;
    this.controls.rotateSpeed = 1.6;
    this.controls.addEventListener('change', this._onRender);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('wheel', this._onWakeLoop, { passive: true });
    dom.addEventListener('touchstart', this._onPointerDown, { passive: true });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('touchend', this._onPointerUp);
    window.addEventListener('resize', this._onResize);

    this.currentLayout = 'table';
    this.transitionTo('table', LAYOUT_CONFIG.transitionDurationMs, false);
  }

  transitionTo(layoutName, duration = LAYOUT_CONFIG.transitionDurationMs, animateCamera = true) {
    const targetList = this.targets[layoutName];
    if (!targetList || !this.objects.length) return;

    this.currentLayout = layoutName;
    const TWEEN = window.TWEEN;
    TWEEN.removeAll();

    for (let i = 0; i < this.objects.length; i++) {
      const object = this.objects[i];
      const target = targetList[i];

      new TWEEN.Tween(object.position)
        .to(
          { x: target.position.x, y: target.position.y, z: target.position.z },
          Math.random() * duration + duration
        )
        .easing(TWEEN.Easing.Exponential.InOut)
        .start();

      new TWEEN.Tween(object.rotation)
        .to(
          { x: target.rotation.x, y: target.rotation.y, z: target.rotation.z },
          Math.random() * duration + duration
        )
        .easing(TWEEN.Easing.Exponential.InOut)
        .start();
    }

    if (animateCamera && this.camera && this.controls) {
      const preset = this.getAdaptiveCameraPreset(layoutName);
      new TWEEN.Tween(this.camera.position)
        .to({ x: preset.x, y: preset.y, z: preset.z }, duration)
        .easing(TWEEN.Easing.Cubic.InOut)
        .start();

      new TWEEN.Tween(this.controls.target)
        .to({ x: 0, y: 0, z: 0 }, duration)
        .easing(TWEEN.Easing.Cubic.InOut)
        .start();
    }

    new TWEEN.Tween({})
      .to({}, duration * 2)
      .onUpdate(this._onRender)
      .start();

    this.wakeLoop();
  }

  resetCamera() {
    if (!this.camera || !this.controls) return;
    window.TWEEN.removeAll();
    this.controls.reset();
    const preset = this.getAdaptiveCameraPreset(this.currentLayout);
    this.camera.position.set(preset.x, preset.y, preset.z);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.render();
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
    if (this.autoRotate) {
      this.lastFrameTime = performance.now();
      this.wakeLoop();
    }
  }

  applyFilter(filterOptions) {
    let matched = 0;
    for (const entry of this.tileEntries) {
      const isMatch = matchesPersonFilter(entry.person, entry.tier.key, filterOptions);
      entry.element.classList.toggle('dimmed', !isMatch);
      if (isMatch) matched += 1;
    }
    return { matched, total: this.tileEntries.length };
  }

  wakeLoop() {
    this.idleFrames = 0;
    if (this.animationFrameId === null && this.scene) {
      this.lastFrameTime = performance.now();
      this.animationFrameId = window.requestAnimationFrame(this._onAnimate);
    }
  }

  animate(now = performance.now()) {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    const hasActiveTweens = window.TWEEN.getAll().length > 0;
    if (hasActiveTweens) {
      window.TWEEN.update(now);
    }

    if (this.autoRotate && !this.isPointerDragging && !hasActiveTweens && this.camera && this.controls) {
      const angle = LAYOUT_CONFIG.autoRotateSpeedRadPerSec * dt;
      const offset = this.camera.position.clone().sub(this.controls.target);
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const nextX = offset.x * cosA - offset.z * sinA;
      const nextZ = offset.x * sinA + offset.z * cosA;
      offset.x = nextX;
      offset.z = nextZ;
      this.camera.position.copy(this.controls.target).add(offset);
      this.camera.lookAt(this.controls.target);
      this.render();
    }

    if (this.controls) {
      this.controls.update();
    }

    // Sleep RAF automatically once tweens & TrackballControls damping settle
    const sig = this.camera
      ? `${this.camera.position.x.toFixed(2)},${this.camera.position.y.toFixed(2)},${this.camera.position.z.toFixed(2)},${this.camera.quaternion.x.toFixed(4)},${this.camera.quaternion.y.toFixed(4)}`
      : '';
    const isMoving = sig !== this.lastCamSignature;
    this.lastCamSignature = sig;

    if (hasActiveTweens || this.autoRotate || this.isPointerDragging || isMoving) {
      this.idleFrames = 0;
      this.animationFrameId = window.requestAnimationFrame(this._onAnimate);
    } else {
      this.idleFrames += 1;
      if (this.idleFrames < IDLE_STOP_FRAMES) {
        this.animationFrameId = window.requestAnimationFrame(this._onAnimate);
      } else {
        this.animationFrameId = null;
      }
    }
  }

  render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  handleResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = this.getAspect();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    // Keep current layout framed cleanly on viewport resize
    if (this.controls && window.TWEEN.getAll().length === 0) {
      const preset = this.getAdaptiveCameraPreset(this.currentLayout);
      this.camera.position.set(preset.x, preset.y, preset.z);
      this.controls.update();
    }
    this.render();
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('touchend', this._onPointerUp);

    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (window.TWEEN) {
      window.TWEEN.removeAll();
    }

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
      this.renderer.domElement.removeEventListener('wheel', this._onWakeLoop);
      this.renderer.domElement.removeEventListener('touchstart', this._onPointerDown);
    }

    if (this.controls) {
      this.controls.removeEventListener('change', this._onRender);
      this.controls.dispose();
      this.controls = null;
    }

    this.containerEl.innerHTML = '';
    this.objects = [];
    this.tileEntries = [];
    this.targets = { table: [], sphere: [], helix: [], grid: [], pyramid: [] };
    this.scene = null;
    this.renderer = null;
    this.camera = null;
    this.isPointerDragging = false;
    this.idleFrames = 0;
  }
}
