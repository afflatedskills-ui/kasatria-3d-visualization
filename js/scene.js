import { LAYOUT_CONFIG } from './config.js';
import { getInitials, getNetWorthTier } from './data.js';
import {
  computeDoubleHelixPositions,
  computeGridPositions,
  computeSpherePositions,
  computeTablePositions
} from './layouts.js';

const DRAG_THRESHOLD_PX = 6;

/**
 * Convert plain layout coordinates into Three.js Object3D transform targets.
 */
function buildTargets(positions) {
  const THREE = window.THREE;
  const lookTarget = new THREE.Vector3();

  return positions.map((pos) => {
    const obj = new THREE.Object3D();
    obj.position.set(pos.x, pos.y, pos.z);
    if (pos.lookAt) {
      lookTarget.set(pos.lookAt.x, pos.lookAt.y, pos.lookAt.z);
      obj.lookAt(lookTarget);
    }
    return obj;
  });
}

/**
 * Create a single 3D tile DOM node matching Image B (Country, Age, Photo, Name, Interest).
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
  img.src = person.photo;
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

  if (!person.photo) {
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

  // Guard against opening the modal when the user is dragging to orbit the 3D scene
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
 * Manages the Three.js CSS3DRenderer scene, TrackballControls, and TWEEN transitions.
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
    this.targets = { table: [], sphere: [], helix: [], grid: [] };
    this.currentLayout = 'table';
    this.animationFrameId = null;

    this._onResize = this.handleResize.bind(this);
    this._onRender = this.render.bind(this);
    this._onAnimate = this.animate.bind(this);
  }

  init(records) {
    this.destroy();

    const THREE = window.THREE;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 1, 10000);
    const initialCam = LAYOUT_CONFIG.cameraPresets.table;
    this.camera.position.set(initialCam.x, initialCam.y, initialCam.z);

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
    });

    const total = this.objects.length;
    this.targets = {
      table: buildTargets(computeTablePositions(total)),
      sphere: buildTargets(computeSpherePositions(total)),
      helix: buildTargets(computeDoubleHelixPositions(total)),
      grid: buildTargets(computeGridPositions(total))
    };

    this.renderer = new THREE.CSS3DRenderer();
    this.renderer.setSize(width, height);
    this.containerEl.appendChild(this.renderer.domElement);

    this.controls = new THREE.TrackballControls(this.camera, this.renderer.domElement);
    this.controls.minDistance = 400;
    this.controls.maxDistance = 7500;
    this.controls.rotateSpeed = 1.6;
    this.controls.addEventListener('change', this._onRender);

    window.addEventListener('resize', this._onResize);

    this.currentLayout = 'table';
    this.transitionTo('table', LAYOUT_CONFIG.transitionDurationMs, false);
    this.animate();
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
      const preset = LAYOUT_CONFIG.cameraPresets[layoutName] ?? LAYOUT_CONFIG.cameraPresets.table;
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
  }

  resetCamera() {
    if (!this.camera || !this.controls) return;
    this.controls.reset();
    const preset = LAYOUT_CONFIG.cameraPresets[this.currentLayout] ?? LAYOUT_CONFIG.cameraPresets.table;
    this.camera.position.set(preset.x, preset.y, preset.z);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.render();
  }

  animate() {
    this.animationFrameId = window.requestAnimationFrame(this._onAnimate);
    window.TWEEN.update();
    if (this.controls) {
      this.controls.update();
    }
  }

  render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  handleResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.render();
  }

  destroy() {
    window.removeEventListener('resize', this._onResize);

    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (window.TWEEN) {
      window.TWEEN.removeAll();
    }

    if (this.controls) {
      this.controls.removeEventListener('change', this._onRender);
      this.controls.dispose();
      this.controls = null;
    }

    this.containerEl.innerHTML = '';
    this.objects = [];
    this.targets = { table: [], sphere: [], helix: [], grid: [] };
    this.scene = null;
    this.renderer = null;
    this.camera = null;
  }
}
