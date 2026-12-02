import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LeafFall, LEAF_LIMIT} from '../leaves.js';

const tree = {x: 0.2, y: 0.3, ground: 0.7};

test('a folha cai, fica no chão em calmaria e sai da cena com a rajada', () => {
    const fall = new LeafFall(() => 0.5);
    fall.scatter(tree, 6);
    assert.equal(fall.leaves.length, 6);
    const leaf = fall.leaves[0];
    assert.equal(leaf.y, tree.y);
    for (let i = 0; i < 60; i++)
        fall.advance(0.1, 0);
    assert.ok(leaf.y > tree.y);
    assert.equal(leaf.y, leaf.ground);
    const restingX = leaf.x;
    fall.advance(0.1, 0.8);
    assert.equal(leaf.x, restingX);
    fall.advance(0.1, 1.2);
    assert.ok(leaf.x > restingX && leaf.y < leaf.ground);
    for (let i = 0; i < 140; i++)
        fall.advance(0.1, 1.2);
    assert.equal(fall.leaves.length, 0);
});

test('novas folhas respeitam o limite e preservam as que já estão na cena', () => {
    const fall = new LeafFall(() => 0.5);
    fall.scatter(tree, LEAF_LIMIT);
    const first = fall.leaves[0];
    fall.scatter(tree, 6);
    assert.equal(fall.leaves.length, LEAF_LIMIT);
    assert.equal(fall.leaves[0], first);
});
