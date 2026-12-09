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
