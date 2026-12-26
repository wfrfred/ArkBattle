import assert from "node:assert/strict";
import { test } from "node:test";
import { candidates } from "../candidates/ordered.mjs";
import { smallArrayCandidate } from "../candidates/small-array.mjs";
import { Store } from "../../../dist/core/common/collection/store.js";
import { DraftMap, CandidateMap } from "./adapters.mjs";
import { parseSelection, prepareSources } from "./loader.mjs";

for (const candidate of [...candidates, smallArrayCandidate].filter(
    ({ id }) => id !== "copy-map",
)) {
    test(`${candidate.id}: cloned drafts and captured iterators preserve object identity and order`, () => {
        const a = { id: 1 };
        const b = { id: 1 };
        const absent = { id: 1 };
        const seed = new DraftMap(candidate.create());
        assert.equal(seed.set(a, undefined).set(b, 2).set(NaN, 3).set(-0, 4), seed);
        assert.equal(seed.size, 4);
        assert.equal(seed.has(a), true);
        assert.equal(seed.has(absent), false);
        assert.equal(seed.get(a), undefined);
        assert.equal(seed.get(absent), undefined);
        assert.equal(seed.get(NaN), 3);
        assert.equal(seed.get(+0), 4);

        const fork = seed.clone();
        assert.notEqual(fork, seed);
        const iterator = fork[Symbol.iterator]();
        assert.deepEqual(iterator.next(), { value: [a, undefined], done: false });
        assert.equal(fork.delete(a), true);
        assert.equal(fork.delete(absent), false);
        fork.set(a, 5).set(b, 6);
        assert.deepEqual(
            [...iterator],
            [
                [b, 2],
                [NaN, 3],
                [0, 4],
            ],
        );
        assert.deepEqual(
            [...seed],
            [
                [a, undefined],
                [b, 2],
                [NaN, 3],
                [0, 4],
            ],
        );
        assert.deepEqual(
            [...fork],
            [
                [b, 6],
                [NaN, 3],
                [0, 4],
                [a, 5],
            ],
        );
        assert.deepEqual([...fork.keys()], [b, NaN, 0, a]);
        assert.deepEqual([...fork.values()], [6, 3, 4, 5]);

        const another = seed.clone();
        another.set(b, 8);
        assert.equal(seed.get(b), 2);
        assert.equal(fork.get(b), 6);
        assert.equal(another.get(b), 8);
        const context = [];
        fork.forEach(function (value, key, map) {
            assert.equal(this, context);
            assert.equal(map, fork);
            this.push([key, value]);
        }, context);
        assert.deepEqual(context, [...fork]);
    });

    test(`${candidate.id}: stores retain no-op identity, lazy queries and prior versions`, () => {
        const a = { id: 1 };
        const b = { id: 1 };
        const absent = { id: 1 };
        const root = new CandidateMap(candidate.create()).set(a, undefined).set(b, 2);
        assert.equal(root.set(a, undefined), root);
        assert.equal(root.delete(absent), root);
        const iterator = root.values();
        const changedRoot = root.delete(a).set(a, 3);
        assert.deepEqual([...iterator], [undefined, 2]);
        assert.deepEqual(
            [...root],
            [
                [a, undefined],
                [b, 2],
            ],
        );
        assert.deepEqual(
            [...changedRoot],
            [
                [b, 2],
                [a, 3],
            ],
        );
        const context = [];
        changedRoot.forEach(function (value, key, map) {
            assert.equal(map, changedRoot);
            this.push([key, value]);
        }, context);
        assert.deepEqual(context, [...changedRoot]);

        const initial = Store.empty(() => new CandidateMap(candidate.create()));
        const one = initial.add(a, undefined);
        const two = one.add(b, 2);
        assert.equal(initial.size, 0);
        assert.equal(two.size, 2);
        assert.throws(() => two.add(a, 3), /duplicate store key/);
        assert.throws(() => two.replace(absent, 3), /unknown store key/);
        assert.throws(() => two.remove(absent), /unknown store key/);
        assert.equal(two.replace(a, undefined), two);
        assert.equal(two.replace(b, 2), two);

        const values = two.values();
        const keys = two.keys();
        const changed = two.replace(a, 1).remove(b).add(b, 3);
        const fork = two.remove(a).add(a, 5);
        assert.deepEqual(values.toArray(), [undefined, 2]);
        assert.deepEqual(keys.toArray(), [a, b]);
        assert.deepEqual(changed.values().toArray(), [1, 3]);
        assert.deepEqual(fork.keys().toArray(), [b, a]);
        assert.equal(two.get(a), undefined);
        assert.equal(two.get(b), 2);
        assert.equal(fork.get(a), 5);
        assert.equal(changed.get(b), 3);
        assert.equal(
            values.find(() => true),
            undefined,
        );
        assert.deepEqual(values.toArray(), [undefined, 2]);
    });
}

test("production selections do not transform source; configured families are independent", () => {
    const unexpectedRead = () => assert.fail("production source should not be transformed");
    assert.equal(prepareSources(parseSelection(), unexpectedRead).size, 0);
    assert.equal(
        prepareSources(
            parseSelection("Unit:small-array,Effect:radix-32,Action:copy-map"),
            unexpectedRead,
        ).size,
        0,
    );
    const sources = prepareSources(parseSelection("Unit:copy-map,Effect:small-array"));
    assert.equal(sources.size, 2);
    const byPath = (suffix) => [...sources].find(([url]) => url.endsWith(suffix))[1];
    const battlefield = byPath("battlefield/state.js");
    assert.match(battlefield, /units: candidateMap\("Unit"\)/);
    assert.match(battlefield, /occupancy: new Map\(\)/);
    assert.match(battlefield, /projectiles: Store\.empty\(smallArrayMap\)/);
    assert.ok(![...sources.keys()].some((url) => url.endsWith("battlefield/unit.js")));
    const effects = byPath("effect/effects.js");
    assert.match(
        effects,
        /new Effects\(Store\.empty\(\(\) => candidateMap\("Effect"\)\), new Map\(\)\)/,
    );
    assert.match(effects, /new Map\(this\.#hosts\)/);
    assert.equal(
        prepareSources(
            parseSelection(
                "Unit:radix-32,Occupancy:small-array,Effect:small-array,EffectHost:small-array,Projectile:radix-32,Lifetime:small-array,Action:small-array,Deployment:small-array,Card:small-array",
            ),
        ).size,
        7,
    );
});

test("unknown selections, duplicate families and stale transform counts fail explicitly", () => {
    assert.throws(() => parseSelection("Unit:no-such-candidate"), /invalid collection selection/);
    assert.throws(() => parseSelection("Unknown:small-array"), /invalid collection selection/);
    assert.throws(
        () => parseSelection("Unit:small-array,Unit:copy-map"),
        /duplicate collection selection/,
    );
    assert.throws(
        () => prepareSources(parseSelection("Lifetime:small-array"), () => ""),
        /expected 1 occurrences of nodes: radixMap\(\)/,
    );
});
