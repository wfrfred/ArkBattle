import assert from "node:assert/strict";
import { test } from "node:test";
import { installInstrumentation, newTrackedMap, cloneTrackedMap } from "./instrument.mjs";

function spyRecorder() {
    let sequence = 0;
    const events = [];
    return {
        events,
        paused: false,
        create(kind, size) {
            const version = sequence++;
            events.push(["CREATE", kind, version, size]);
            return version;
        },
        clone(kind, from, size) {
            const to = sequence++;
            events.push(["CLONE", kind, from, to, size]);
            return to;
        },
        get(...args) {
            events.push(["GET", ...args]);
        },
        has(...args) {
            events.push(["HAS", ...args]);
        },
        size(...args) {
            events.push(["SIZE", ...args]);
        },
        set(kind, from, key, value, changed, size, mode) {
            const to = changed ? sequence++ : from;
            events.push(["SET", kind, from, to, key, value, size, mode]);
            return to;
        },
        delete(kind, from, key, changed, size, mode) {
            const to = changed ? sequence++ : from;
            events.push(["DELETE", kind, from, to, key, size, mode]);
            return to;
        },
        iterator(kind, version, iterationKind, size, native) {
            const id = sequence++;
            events.push(["OPEN", kind, version, id, iterationKind, size]);
            return {
                next() {
                    const result = native.next();
                    events.push(["NEXT", id, Number(!result.done)]);
                    return result;
                },
                return() {
                    events.push(["BREAK", id]);
                    return native.return?.() ?? { done: true };
                },
                [Symbol.iterator]() {
                    return this;
                },
            };
        },
    };
}

test("baseline wrapper keeps query versions, consumed iteration and raw clones faithful", async () => {
    const recorder = spyRecorder();
    const instrument = await installInstrumentation(recorder);
    try {
        const { Store } = await import("../../../dist/core/common/collection/store.js");
        const { battleScenarios } = await import("../../scenarios/battle.mjs");
        const { step } = await import("../../../dist/core/battle/index.js");
        const effects = await import("../../../dist/core/effect/index.js");
        const { effectInitial } = await import("../../../test/helpers/effect.js");
        instrument.assertCoverage();
        recorder.events.length = 0;

        const a = { id: 1 };
        const b = { id: 1 };
        const first = Store.empty("Action").add(a, 1).add(b, 2);
        const firstVersion = instrument.versionOf(first).version;
        const lazy = first.values();
        assert.ok(!recorder.events.some(([type]) => type === "OPEN"));
        const next = first.replace(a, 9);
        assert.equal(next.replace(a, 9), next);
        assert.equal(
            lazy.find(() => true),
            1,
        );
        const partial = recorder.events.find(([type]) => type === "OPEN");
        assert.equal(partial[2], firstVersion);
        assert.equal(partial[5], 2);
        const id = partial[3];
        assert.deepEqual(
            recorder.events.filter(([type, iterator]) => type === "NEXT" && iterator === id),
            [["NEXT", id, 1]],
        );
        assert.ok(recorder.events.some(([type, iterator]) => type === "BREAK" && iterator === id));
        assert.deepEqual(lazy.toArray(), [1, 2]);
        assert.equal(next.get(a), 9);
        assert.equal(first.get(a), 1);

        const initial = newTrackedMap("Unit");
        initial.set(a, 1).set(b, 2);
        const before = recorder.events.length;
        const draft = cloneTrackedMap(initial);
        assert.deepEqual(
            recorder.events.slice(before).map(([type]) => type),
            ["CLONE"],
        );
        draft.delete(a);
        draft.set(a, 3);
        assert.deepEqual([...initial.keys()], [a, b]);
        assert.deepEqual(
            [...draft],
            [
                [b, 2],
                [a, 3],
            ],
        );

        recorder.paused = true;
        const count = recorder.events.length;
        assert.equal(first.size, 2);
        assert.equal(first.get(b), 2);
        assert.deepEqual(lazy.toArray(), [1, 2]);
        assert.equal(initial.has(a), true);
        assert.deepEqual([...initial.values()], [1, 2]);
        assert.throws(() => initial.set(a, 7), /paused/);
        assert.equal(initial.get(a), 1);
        assert.equal(recorder.events.length, count);
        recorder.paused = false;

        // Exercise the real dynamically transformed battle graph after the
        // isolated assertions; not a reimplementation of collection consumers.
        const { state: initialBattle, commands } = battleScenarios
            .find(({ id }) => id === "normal-9")
            .create();
        let state = initialBattle;
        for (let i = 0; i < 15; i++) state = step(state, commands(state));
        assert.equal(state.tick, 15);
        for (const kind of [
            "Unit",
            "Occupancy",
            "Lifetime",
            "Effect",
            "EffectHost",
            "Projectile",
            "Card",
        ]) {
            assert.ok(
                recorder.events.some(([type, name]) => type === "CREATE" && name === kind),
                kind,
            );
        }

        const definition = { id: "trace-effect", group: null, initialize: () => ({}) };
        const parent = effects.install(state, null, definition, effectInitial);
        const child = effects.install(parent.state, parent.value, definition, effectInitial);
        assert.ok(
            recorder.events.some(
                ([type, name, , , key]) => type === "SET" && name === "EffectHost" && key === null,
            ),
        );

        const queryStart = recorder.events.length;
        assert.deepEqual(
            effects
                .forHost(child.state, parent.value)
                .toArray()
                .map((effect) => effect.ref),
            [child.value],
        );
        const queryRows = recorder.events.slice(queryStart);
        assert.ok(
            queryRows.some(
                ([type, name, , key]) =>
                    type === "GET" && name === "EffectHost" && key === parent.value,
            ),
        );
        assert.ok(
            queryRows.some(
                ([type, name, , key]) => type === "GET" && name === "Effect" && key === child.value,
            ),
        );
        assert.ok(!queryRows.some(([type, name]) => type === "OPEN" && name === "Effect"));

        const removeStart = recorder.events.length;
        state = effects.remove(child.state, child.value);
        assert.ok(
            recorder.events
                .slice(removeStart)
                .some(
                    ([type, name, , , key]) =>
                        type === "DELETE" && name === "EffectHost" && key === parent.value,
                ),
        );
        assert.deepEqual(effects.forHost(state, parent.value).toArray(), []);
    } finally {
        instrument.restore();
    }
});
