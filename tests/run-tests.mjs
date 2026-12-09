import assert from 'node:assert/strict';
import {
  formatCurrency,
  getInitials,
  getNetWorthTier,
  normalizeSheetRows,
  parseNetWorth,
  summarizeTiers
} from '../js/data.js';
import {
  computeDoubleHelixPositions,
  computeGridPositions,
  computeSpherePositions,
  computeTablePositions
} from '../js/layouts.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`✓ ${name}`);
}

// --- Data parsing & tier tests ---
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

test('normalizeSheetRows skips header, trims NBSP, and filters empty rows', () => {
  const rows = [
    ['Name', 'Photo', 'Age', 'Country', 'Interest', 'Net Worth'],
    ['Lee Siew Suan\u00a0', 'https://example.com/1.jpg', '25', 'CN', 'Writing\u00a0', '$251,260.80'],
    ['', '', '', '', '', ''],
    ['New Yee Chian', 'https://example.com/2.jpg', '23', 'MY', 'Cooking', '$60,393.60']
  ];
  const normalized = normalizeSheetRows(rows);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].name, 'Lee Siew Suan');
  assert.equal(normalized[0].age, 25);
  assert.equal(normalized[0].netWorth, 251260.8);
  assert.equal(normalized[1].country, 'MY');

  const counts = summarizeTiers(normalized);
  assert.deepEqual(counts, { red: 1, orange: 0, green: 1 });
});

// --- 3D Layout geometry tests ---
test('computeTablePositions builds a centered 20x10 table for 200 items', () => {
  const positions = computeTablePositions(200);
  assert.equal(positions.length, 200);

  const uniqueX = new Set(positions.map((p) => p.x));
  const uniqueY = new Set(positions.map((p) => p.y));
  assert.equal(uniqueX.size, 20);
  assert.equal(uniqueY.size, 10);

  // Centered around x=0 and y=0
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

console.log(`\nAll ${passed} tests passed.`);
