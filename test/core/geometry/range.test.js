// Contract: [geometry](../../../docs/architecture/geometry.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { containsTile, extendForward, fromExtendedTiles, fromTiles } from '../../../dist/core/geometry/range.js';
import { contains, overlaps } from '../../../dist/core/geometry/intersection.js';

test('ranges include tangent contacts and exclude circle-box corner gaps', () => {
  const circle = radius => ({ type: 'CIRCLE', offset: [0, 0], radius });
  const box = (halfWidth, halfHeight) => ({ type: 'BOX', offset: [0, 0], halfExtents: [halfWidth, halfHeight] });
  assert.equal(overlaps([circle(1)], [0, 0], circle(0.25), [1.25, 0]), true);
  assert.equal(overlaps([circle(1)], [0, 0], circle(0.25), [1.251, 0]), false);
  assert.equal(overlaps([box(0.5, 0.5)], [0, 0], circle(0.625), [0.875, 1]), true);
  assert.equal(overlaps([box(0.5, 0.5)], [0, 0], circle(0.625), [1, 1]), false);
  assert.equal(overlaps([box(0.5, 0.5)], [0, 0], box(0.25, 0.25), [0.75, 0.75]), true);
  assert.equal(overlaps([box(0.5, 0.5)], [0, 0], box(0.25, 0.25), [0.751, 0.75]), false);
  assert.equal(overlaps([circle(1)], [0, 0], {
    type: 'CIRCLE', offset: [-3, 0], radius: 0.125,
  }, [4, 0]), true);
});

test('capsule range queries use the rounded cap and include point and shape tangency', () => {
  const horizontal = { type: 'CAPSULE', offset: [1, 1], radius: 0.5, halfLength: 1, axis: 'X' };
  const vertical = { type: 'CAPSULE', offset: [0, 0], radius: 0.25, halfLength: 0.5, axis: 'Y' };
  const circle = { type: 'CIRCLE', offset: [0, 0], radius: 0.25 };
  const box = { type: 'BOX', offset: [0, 0], halfExtents: [0.25, 0.25] };
  const range = [horizontal];
  const origin = [0, 0];

  assert.equal(contains(range, origin, [2.5, 1]), true);
  assert.equal(contains(range, origin, [2.5, 1.5]), false);
  assert.equal(overlaps(range, origin, circle, [2.75, 1]), true);
  assert.equal(overlaps(range, origin, box, [1, 1.75]), true);
  assert.equal(overlaps(range, origin, box, [1, 1.76]), false);
  assert.equal(overlaps([vertical], [2.75, 1.5], horizontal, origin), true);
  assert.equal(overlaps([vertical], [2.76, 1.5], horizontal, origin), false);
});

test('tile-derived ranges combine separated cells around a continuous source position', () => {
  const source = [0.25, 0.25];
  const hit = { type: 'CIRCLE', offset: [0, 0], radius: 0.125 };
  const range = fromTiles([[1, 0], [3, 0]], 'UP');
  assert.equal(overlaps(range, source, hit, [0.25, 1.875]), true);
  assert.equal(overlaps(range, source, hit, [0.25, 2.25]), false);
  assert.equal(contains(range, source, [0.25, 3.25]), true);
});


test('tile membership translates rotated offsets from a discrete origin and excludes gaps', () => {
  const origin = [3, -2];
  const offsets = [[0, 0], [2, 1], [-1, 0]];
  for (const [direction, far, near] of [
    ['RIGHT', [5, -1], [2, -2]],
    ['UP', [2, 0], [3, -3]],
    ['LEFT', [1, -3], [4, -2]],
    ['DOWN', [4, -4], [3, -1]],
  ]) {
    const includes = containsTile(origin, offsets, direction);
    assert.equal(includes(origin), true);
    assert.equal(includes(far), true);
    assert.equal(includes(near), true);
    assert.equal(includes([0, 0]), false);
    assert.equal(includes([4, -1]), false);
  }
  assert.equal(containsTile(origin, [], 'UP')(origin), false);
  assert.equal(containsTile([0, 0], [[0, 0]], 'UP')([-0, 0]), true);
});

test('tile-derived ranges and tile membership are empty without a direction', () => {
  const offsets = [[0, 0], [1, 0]];
  const origin = [3, 2];
  assert.deepEqual(fromTiles(offsets, null), []);
  assert.deepEqual(fromExtendedTiles(offsets, null, 2), []);
  const includes = containsTile(origin, offsets, null);
  assert.equal(includes(origin), false);
  assert.equal(includes([4, 2]), false);
});

test('extendable grid ranges group original cells including overlaps and extend the forward edge only', () => {
  const base = [[1, 1], [0, 0], [1, 0]];
  const right = [
    { type: 'BOX', offset: [0.5, 0], halfExtents: [1, 0.5] },
    { type: 'BOX', offset: [1, 0.5], halfExtents: [0.5, 1] },
  ];
  assert.deepEqual(fromExtendedTiles(base, 'RIGHT', -0.5), right);
  assert.deepEqual(fromExtendedTiles(base, 'RIGHT', 0.5), right);
  const up = [
    { type: 'BOX', offset: [0, 1.5], halfExtents: [0.5, 2] },
    { type: 'BOX', offset: [-0.5, 2], halfExtents: [1, 1.5] },
  ];
  assert.deepEqual(fromExtendedTiles(base, 'UP', 1.5), up);
  assert.deepEqual(fromExtendedTiles(base, 'UP', 2.5), up);
  const shortened = fromExtendedTiles(base, 'RIGHT', -1);
  assert.deepEqual(shortened, [
    { type: 'BOX', offset: [0, 0], halfExtents: [0.5, 0.5] },
    { type: 'BOX', offset: [0.5, 0.5], halfExtents: [0, 1] },
  ]);
  assert.equal(contains(shortened, [0, 0], [0.5, 1]), true);
  assert.equal(contains(shortened, [0, 0], [1, 1]), false);
  assert.deepEqual(fromExtendedTiles(base, 'RIGHT', -1.5), [
    { type: 'BOX', offset: [-0.5, 0], halfExtents: [0, 0.5] },
    { type: 'BOX', offset: [0.5, 0.5], halfExtents: [0, 1] },
  ]);
  assert.deepEqual(fromExtendedTiles(base, 'RIGHT', -2.5), fromExtendedTiles(base, 'RIGHT', -1.5));
});

test('extendable circles change radius continuously within the native size bounds', () => {
  const circle = { type: 'CIRCLE', offset: [1, -2], radius: 2 };
  assert.deepEqual(extendForward(circle, 0.25), { ...circle, radius: 2.25 });
  assert.deepEqual(extendForward(circle, -3), { ...circle, radius: 0.0001 });
  assert.deepEqual(extendForward(circle, 1e7), { ...circle, radius: 1e6 });
});
