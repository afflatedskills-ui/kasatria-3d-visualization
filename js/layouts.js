import { LAYOUT_CONFIG } from './config.js';

/**
 * 1. TABLE layout: 20 columns x 10 rows (centered around origin).
 */
export function computeTablePositions(total, config = LAYOUT_CONFIG.table) {
  const { columns, spacingX, spacingY } = config;
  const totalRows = Math.max(1, Math.ceil(total / columns));
  const offsetX = ((columns - 1) * spacingX) / 2;
  const offsetY = ((totalRows - 1) * spacingY) / 2;

  const positions = [];
  for (let i = 0; i < total; i++) {
    const col = i % columns;
    const row = Math.floor(i / columns);
    positions.push({
      x: col * spacingX - offsetX,
      y: -(row * spacingY) + offsetY,
      z: 0,
      lookAt: null
    });
  }
  return positions;
}

/**
 * 2. SPHERE layout: Fibonacci sphere distribution facing outward.
 */
export function computeSpherePositions(total, config = LAYOUT_CONFIG.sphere) {
  const { radius } = config;
  const positions = [];

  for (let i = 0; i < total; i++) {
    const phi = Math.acos(-1 + (2 * i) / Math.max(1, total));
    const theta = Math.sqrt(total * Math.PI) * phi;

    const sinPhi = Math.sin(phi);
    const x = radius * sinPhi * Math.sin(theta);
    const y = radius * Math.cos(phi);
    const z = radius * sinPhi * Math.cos(theta);

    positions.push({
      x,
      y,
      z,
      lookAt: { x: x * 2, y: y * 2, z: z * 2 }
    });
  }
  return positions;
}

/**
 * 3. DOUBLE HELIX layout: 2 interleaved strands separated by PI radians (180 degrees).
 */
export function computeDoubleHelixPositions(total, config = LAYOUT_CONFIG.helix) {
  const { radius, angleStep, verticalStep } = config;
  const totalPairs = Math.ceil(total / 2);
  const centerY = ((totalPairs - 1) * verticalStep) / 2;
  const positions = [];

  for (let i = 0; i < total; i++) {
    const strand = i % 2;
    const pairIndex = Math.floor(i / 2);
    const theta = pairIndex * angleStep + strand * Math.PI;
    const y = -(pairIndex * verticalStep) + centerY;

    const x = radius * Math.sin(theta);
    const z = radius * Math.cos(theta);

    positions.push({
      x,
      y,
      z,
      strand,
      pairIndex,
      theta,
      lookAt: { x: x * 2, y, z: z * 2 }
    });
  }
  return positions;
}

/**
 * 4. GRID layout: 5 columns x 4 rows x 10 layers deep (centered around origin).
 */
export function computeGridPositions(total, config = LAYOUT_CONFIG.grid) {
  const { columns, rows, layers, spacingX, spacingY, spacingZ } = config;
  const perLayer = columns * rows;
  const actualLayers = Math.max(layers, Math.ceil(total / perLayer));

  const offsetX = (columns - 1) / 2;
  const offsetY = (rows - 1) / 2;
  const offsetZ = (actualLayers - 1) / 2;

  const positions = [];
  for (let i = 0; i < total; i++) {
    const gx = i % columns;
    const gy = Math.floor(i / columns) % rows;
    const gz = Math.floor(i / perLayer);

    positions.push({
      x: (gx - offsetX) * spacingX,
      y: -(gy - offsetY) * spacingY,
      z: (gz - offsetZ) * spacingZ,
      gx,
      gy,
      gz,
      lookAt: null
    });
  }
  return positions;
}

/**
 * Project a centered bounding box onto an arbitrary camera viewing direction to compute
 * the exact camera distance that keeps every corner inside the viewport with HUD safe padding.
 */
function fitBoxToCamera({ halfX, halfY, halfZ, dir, aspect, fovDeg, padH = 1.16, padV = 1.32 }) {
  const safeAspect = Math.max(0.45, aspect || 1);
  const tanHalfV = Math.tan((fovDeg * Math.PI) / 360);
  const tanHalfH = tanHalfV * safeAspect;

  // Normalize viewing direction (from origin toward camera)
  const dirLen = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const wz = { x: dir.x / dirLen, y: dir.y / dirLen, z: dir.z / dirLen };

  // Build orthonormal camera right (ux) and up (vy) axes using world up (0, 1, 0)
  const uxRaw = { x: wz.z, y: 0, z: -wz.x };
  const uxLen = Math.hypot(uxRaw.x, uxRaw.y, uxRaw.z) || 1;
  const ux = { x: uxRaw.x / uxLen, y: 0, z: uxRaw.z / uxLen };

  const vy = {
    x: wz.y * ux.z - wz.z * ux.y,
    y: wz.z * ux.x - wz.x * ux.z,
    z: wz.x * ux.y - wz.y * ux.x
  };

  // For each corner of the bounding box, compute exact minimum distance so corner stays within frustum
  let minDistance = 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * halfX;
        const cy = sy * halfY;
        const cz = sz * halfZ;

        const projX = Math.abs(cx * ux.x + cy * ux.y + cz * ux.z);
        const projY = Math.abs(cx * vy.x + cy * vy.y + cz * vy.z);
        const projZ = cx * wz.x + cy * wz.y + cz * wz.z; // positive = closer to camera

        const reqH = projZ + (projX * padH) / tanHalfH;
        const reqV = projZ + (projY * padV) / tanHalfV;
        minDistance = Math.max(minDistance, reqH, reqV);
      }
    }
  }

  return {
    x: wz.x * minDistance,
    y: wz.y * minDistance,
    z: wz.z * minDistance
  };
}

/**
 * Compute a viewport-adaptive camera position for any of the 4 layouts so all tiles
 * remain cleanly framed between the top and bottom HUD bars at any aspect ratio.
 */
export function computeCameraPreset(layoutName, aspect, total = 200, config = LAYOUT_CONFIG) {
  const halfTileW = config.tileWidth / 2;
  const halfTileH = config.tileHeight / 2;
  const fovDeg = config.cameraFovDeg;

  if (layoutName === 'table') {
    const { columns, spacingX, spacingY } = config.table;
    const rows = Math.max(1, Math.ceil(total / columns));
    return fitBoxToCamera({
      halfX: ((columns - 1) * spacingX) / 2 + halfTileW,
      halfY: ((rows - 1) * spacingY) / 2 + halfTileH,
      halfZ: 0,
      dir: { x: 0, y: 0, z: 1 },
      aspect,
      fovDeg,
      padH: 1.14,
      padV: 1.32
    });
  }

  if (layoutName === 'sphere') {
    const r = config.sphere.radius + Math.max(halfTileW, halfTileH);
    return fitBoxToCamera({
      halfX: r * 0.96,
      halfY: r * 0.96,
      halfZ: r * 0.72,
      dir: { x: 0, y: 0, z: 1 },
      aspect,
      fovDeg,
      padH: 1.18,
      padV: 1.34
    });
  }

  if (layoutName === 'helix') {
    const { radius, verticalStep } = config.helix;
    const totalPairs = Math.max(1, Math.ceil(total / 2));
    return fitBoxToCamera({
      halfX: radius + halfTileW,
      halfY: ((totalPairs - 1) * verticalStep) / 2 + halfTileH,
      halfZ: radius + halfTileW,
      dir: { x: 0, y: 0, z: 1 },
      aspect,
      fovDeg,
      padH: 1.18,
      padV: 1.34
    });
  }

  // Default / 'grid': crisp 3/4 isometric-like angle showing 5x4x10 depth (Image C)
  const { columns, rows, layers, spacingX, spacingY, spacingZ } = config.grid;
  const actualLayers = Math.max(layers, Math.ceil(total / (columns * rows)));
  return fitBoxToCamera({
    halfX: ((columns - 1) * spacingX) / 2 + halfTileW,
    halfY: ((rows - 1) * spacingY) / 2 + halfTileH,
    halfZ: ((actualLayers - 1) * spacingZ) / 2 + halfTileW,
    dir: { x: 0.48, y: 0.14, z: 0.86 },
    aspect,
    fovDeg,
    padH: 1.16,
    padV: 1.32
  });
}
