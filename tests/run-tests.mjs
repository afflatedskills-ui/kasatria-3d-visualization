import assert from 'node:assert/strict';
import {
  formatCurrency,
  getInitials,
  getNetWorthTier,
  matchesPersonFilter,
  normalizeSheetRows,
  parseNetWorth,
  sanitizePhotoUrl,
  summarizeTiers
} from '../js/data.js';
import {
  computeCameraPreset,
  computeDoubleHelixPositions,
  computeGridPositions,
  computePyramidPositions,
  computeSpherePositions,
  computeTablePositions
} from '../js/layouts.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

// --- Data parsing, security hygiene & tier tests ---
test('sanitizePhotoUrl allows only valid HTTPS URLs', () => {
  assert.equal(
    sanitizePhotoUrl('https://static.kasatria.com/pivot-img/photo/019.jpg'),
    'https://static.kasatria.com/pivot-img/photo/019.jpg'
  );
  assert.equal(sanitizePhotoUrl('http://insecure.example.com/a.jpg'), '');
  assert.equal(sanitizePhotoUrl('javascript:alert(1)'), '');
  assert.equal(sanitizePhotoUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizePhotoUrl('not a url'), '');
});

test('parseNetWorth parses formatted USD strings and numeric values', () => {
  assert.equal(parseNetWorth('$251,260.80'), 251260.8);
  assert.equal(parseNetWorth(' $60,393.60 '), 60393.6);
  assert.equal(parseNetWorth(150000), 150000);
  assert.equal(parseNetWorth(''), 0);
  assert.equal(parseNetWorth(null), 0);
});

test('getNetWorthTier maps <$100K to red, $100K–$200K to orange, >$200K to green', () => {
  assert.equal(getNetWorthTier(99999.99).key, 'red');
  assert.equal(getNetWorthTier(100000).key, 'orange');
  assert.equal(getNetWorthTier(150000).key, 'orange');
  assert.equal(getNetWorthTier(200000).key, 'orange');
  assert.equal(getNetWorthTier(200000.01).key, 'green');
});

test('getInitials extracts up to two uppercase initials', () => {
  assert.equal(getInitials('Lee Siew Suan'), 'LS');
  assert.equal(getInitials('Farah'), 'F');
  assert.equal(getInitials('   '), '?');
});

test('formatCurrency formats USD cleanly', () => {
  assert.equal(formatCurrency(251260.8), '$251,260.80');
});

test('normalizeSheetRows skips header, trims NBSP, validates photo URL, and filters empty rows', () => {
  const rows = [
    ['Name', 'Photo', 'Age', 'Country', 'Interest', 'Net Worth'],
    ['Lee Siew Suan\u00a0', 'https://example.com/1.jpg', '25', 'CN', 'Writing\u00a0', '$251,260.80'],
    ['', '', '', '', '', ''],
    ['New Yee Chian', 'javascript:alert(1)', '23', 'MY', 'Cooking', '$60,393.60']
  ];
  const normalized = normalizeSheetRows(rows);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].name, 'Lee Siew Suan');
  assert.equal(normalized[0].photo, 'https://example.com/1.jpg');
  assert.equal(normalized[0].age, 25);
  assert.equal(normalized[0].netWorth, 251260.8);
  assert.equal(normalized[1].country, 'MY');
  assert.equal(normalized[1].photo, '');

  const counts = summarizeTiers(normalized);
  assert.deepEqual(counts, { red: 1, orange: 0, green: 1 });
});

test('matchesPersonFilter supports tier-only, text-only, and combined filters', () => {
  const person = { name: 'Farah Amira', country: 'MY', interest: 'Cooking', age: 45 };
  assert.equal(matchesPersonFilter(person, 'green', {}), true);
  assert.equal(matchesPersonFilter(person, 'green', { activeTier: 'red' }), false);
  assert.equal(matchesPersonFilter(person, 'green', { activeTier: 'green' }), true);
  assert.equal(matchesPersonFilter(person, 'green', { query: 'cooking' }), true);
  assert.equal(matchesPersonFilter(person, 'green', { query: 'my', activeTier: 'green' }), true);
  assert.equal(matchesPersonFilter(person, 'green', { query: 'hiking' }), false);
});

// --- 3D Layout geometry & adaptive camera framing tests ---
test('computeTablePositions builds a centered 20x10 table for 200 items', () => {
  const positions = computeTablePositions(200);
  assert.equal(positions.length, 200);

  const uniqueX = new Set(positions.map((p) => p.x));
  const uniqueY = new Set(positions.map((p) => p.y));
  assert.equal(uniqueX.size, 20);
  assert.equal(uniqueY.size, 10);

  const avgX = positions.reduce((sum, p) => sum + p.x, 0) / positions.length;
  const avgY = positions.reduce((sum, p) => sum + p.y, 0) / positions.length;
  assert.ok(Math.abs(avgX) < 1e-6);
  assert.ok(Math.abs(avgY) < 1e-6);
});

test('computeSpherePositions places all 200 tiles on radius 950 facing outward', () => {
  const positions = computeSpherePositions(200);
  assert.equal(positions.length, 200);

  for (const p of positions) {
    const r = Math.hypot(p.x, p.y, p.z);
    assert.ok(Math.abs(r - 950) < 1e-4, `Expected radius 950, got ${r}`);
    assert.ok(p.lookAt !== null);
  }
});

test('computeDoubleHelixPositions creates 2 opposite strands separated by PI radians', () => {
  const positions = computeDoubleHelixPositions(200);
  assert.equal(positions.length, 200);

  for (let pair = 0; pair < 100; pair++) {
    const a = positions[pair * 2];
    const b = positions[pair * 2 + 1];
    assert.equal(a.strand, 0);
    assert.equal(b.strand, 1);
    assert.equal(a.y, b.y);
    assert.ok(Math.abs(a.x + b.x) < 1e-6, 'Opposite strands must mirror across X');
    assert.ok(Math.abs(a.z + b.z) < 1e-6, 'Opposite strands must mirror across Z');
    assert.ok(Math.abs(Math.hypot(a.x, a.z) - 950) < 1e-4);
  }
});

test('computeGridPositions arranges 200 items in a centered 5x4x10 3D lattice', () => {
  const positions = computeGridPositions(200);
  assert.equal(positions.length, 200);

  const uniqueX = new Set(positions.map((p) => p.x));
  const uniqueY = new Set(positions.map((p) => p.y));
  const uniqueZ = new Set(positions.map((p) => p.z));
  assert.equal(uniqueX.size, 5);
  assert.equal(uniqueY.size, 4);
  assert.equal(uniqueZ.size, 10);

  const avgX = positions.reduce((sum, p) => sum + p.x, 0) / positions.length;
  const avgY = positions.reduce((sum, p) => sum + p.y, 0) / positions.length;
  const avgZ = positions.reduce((sum, p) => sum + p.z, 0) / positions.length;
  assert.ok(Math.abs(avgX) < 1e-6);
  assert.ok(Math.abs(avgY) < 1e-6);
  assert.ok(Math.abs(avgZ) < 1e-6);
});

test('computeCameraPreset pulls back further on narrow/square viewports to prevent clipping', () => {
  const tableWide = computeCameraPreset('table', 16 / 9, 200);
  const tableSquare = computeCameraPreset('table', 1.0, 200);
  assert.ok(tableSquare.z > tableWide.z, 'Square viewport should pull Table camera further back');
  assert.ok(tableSquare.z > 4500, `Expected square Table Z > 4500, got ${tableSquare.z}`);

  const helix = computeCameraPreset('helix', 1.0, 200);
  assert.ok(helix.z > 4200, `Expected Helix Z > 4200 to clear front tiles + HUD, got ${helix.z}`);

  const grid = computeCameraPreset('grid', 1.0, 200);
  assert.ok(grid.x > 0 && grid.y > 0 && grid.z > 0, 'Grid camera should use 3/4 diagonal angle');
  assert.ok(Math.hypot(grid.x, grid.y, grid.z) > 5000, 'Grid camera should frame entire 5x4x10 lattice');
});


test('computePyramidPositions builds a 4-face regular tetrahedron with outward coplanar tiles', () => {
  const positions = computePyramidPositions(200);
  assert.equal(positions.length, 200);

  const faceCounts = new Map();
  for (const p of positions) {
    faceCounts.set(p.face, (faceCounts.get(p.face) || 0) + 1);
    assert.ok(p.lookAt !== null);
    assert.ok(p.up !== null);
    // Outward normal must point away from origin (positive dot product with tile position)
    const outwardDot = p.x * p.normal.x + p.y * p.normal.y + p.z * p.normal.z;
    assert.ok(outwardDot > 0, `Tile on face ${p.face} should face outward, got dot=${outwardDot}`);
  }

  assert.equal(faceCounts.size, 4, 'Tetrahedron must have exactly 4 faces');
  for (let f = 0; f < 4; f++) {
    assert.equal(faceCounts.get(f), 50, `Face ${f} should have 50 tiles for 200 records`);
    const faceTiles = positions.filter((p) => p.face === f);
    const n = faceTiles[0].normal;
    const planeD = faceTiles[0].x * n.x + faceTiles[0].y * n.y + faceTiles[0].z * n.z;
    for (const t of faceTiles) {
      const d = t.x * n.x + t.y * n.y + t.z * n.z;
      assert.ok(Math.abs(d - planeD) < 1e-4, `All tiles on face ${f} must be coplanar`);
    }
  }
});

test('computeCameraPreset frames the 4-face pyramid cleanly from a 3/4 elevated angle', () => {
  const pyramid = computeCameraPreset('pyramid', 1.0, 200);
  assert.ok(pyramid.x > 0 && pyramid.y > 0 && pyramid.z > 0);
  assert.ok(Math.hypot(pyramid.x, pyramid.y, pyramid.z) > 4500);
});

console.log(`\nAll ${passed} tests passed.`);
