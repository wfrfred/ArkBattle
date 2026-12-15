// Contract: [capability](../../../../docs/architecture/capability.md#classification).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../dist/core/hook.js";
import {
    side,
    areHostile,
    profession,
    subProfession,
    rank,
    groupTag,
    filterTag,
} from "../../dist/core/unit/capability/classification/index.js";
import { battle, get } from "../helpers/battle.js";

function creation(id, capabilities = {}) {
    return {
        definition: { id, hooks: Hooks.empty(), ...capabilities },
        hooks: Hooks.empty(), initial: {}, position: [0, 0],
    };
}

test("CLASSIFICATION-01: side is independent of other capabilities and hostility reads current side", () => {
    const state = battle([
        creation("allied-ranked", { side: { value: "ALLY" }, rank: { value: "NORMAL" } }),
        creation("enemy-professional", { side: { value: "ENEMY" }, profession: { base: "GUARD", sub: "DREADNOUGHT", extra: [] } }),
        creation("neutral", { side: { value: "NEUTRAL" } }),
        creation("bare"),
    ]);
    const units = [get(state, 0), get(state, 1), get(state, 2)];
    const expected = [
        [false, true, false],
        [true, false, true],
        [false, true, false],
    ];

    assert.equal(side("ALLY")(units[0]), true);
    assert.equal(side("ENEMY")(units[0]), false);
    assert.equal(side("ALLY")(get(state, 3)), false);
    for (const [leftIndex, left] of units.entries()) {
        for (const [rightIndex, right] of units.entries()) {
            assert.equal(areHostile(left, right), expected[leftIndex][rightIndex]);
        }
    }

    // Pure query input: current Side takes precedence over Definition.
    const changed = { ...units[0], side: { value: "ENEMY" } };
    assert.equal(changed.definition.side.value, "ALLY");
    assert.equal(side("ALLY")(changed), false);
    assert.equal(side("ENEMY")(changed), true);
    assert.equal(areHostile(changed, units[1]), false);
    assert.equal(areHostile(changed, units[2]), true);
});

test("CLASSIFICATION-02: filter and group tags are independent facts", () => {
    const state = battle([
        creation("filtered", { tags: { groups: [], filters: ["sarkaz"] } }),
        creation("grouped", { tags: { groups: ["rhodes"], filters: [] } }),
        creation("both", { tags: { groups: ["rhodes"], filters: ["machine"] } }),
        creation("bare"),
    ]);
    const filtered = get(state, 0);
    const grouped = get(state, 1);
    const both = get(state, 2);
    const bare = get(state, 3);

    assert.equal(filterTag("sarkaz")(filtered), true);
    assert.equal(groupTag("sarkaz")(filtered), false);
    assert.equal(filterTag("sarkaz")(grouped), false);
    assert.equal(groupTag("rhodes")(grouped), true);
    assert.equal(filterTag("machine")(both), true);
    assert.equal(groupTag("rhodes")(both), true);
    assert.equal(groupTag("machine")(both), false);
    assert.equal(filterTag("machine")(bare), false);
    assert.equal(groupTag("rhodes")(bare), false);
});

test("CLASSIFICATION-03: professions, extras, reused subprofessions and ranks remain separate", () => {
    const state = battle([
        creation("additional-caster", { profession: { base: "GUARD", sub: "DREADNOUGHT", extra: ["CASTER"] } }),
        creation("executor", { profession: { base: "SPECIALIST", sub: "EXECUTOR", extra: [] } }),
        creation("mirrored-token", { profession: { base: "TOKEN", sub: "EXECUTOR", extra: [] } }),
        creation("plain-token", { profession: { base: "TOKEN", sub: null, extra: [] } }),
        creation("trap", { profession: { base: "TRAP", sub: null, extra: [] } }),
        creation("boss", { rank: { value: "BOSS" } }),
        creation("bare"),
    ]);
    const caster = get(state, 0);
    const executor = get(state, 1);
    const token = get(state, 2);
    const plainToken = get(state, 3);
    const trap = get(state, 4);
    const boss = get(state, 5);
    const bare = get(state, 6);

    assert.equal(profession(["GUARD"], false)(caster), true);
    assert.equal(subProfession(["DREADNOUGHT"])(caster), true);
    assert.equal(profession(["CASTER"], false)(caster), false);
    assert.equal(profession(["CASTER"], true)(caster), true);
    assert.equal(profession(["SPECIALIST"], false)(executor), true);
    assert.equal(subProfession(["EXECUTOR"])(executor), true);
    assert.equal(subProfession(["EXECUTOR"])(token), true);
    assert.equal(profession(["SPECIALIST"], true)(token), false);
    assert.equal(profession(["TOKEN"], false)(token), true);
    assert.equal(profession(["TOKEN"], false)(plainToken), true);
    assert.equal(subProfession(["EXECUTOR"])(plainToken), false);
    assert.equal(profession(["TRAP"], false)(trap), true);
    assert.equal(subProfession(["EXECUTOR"])(trap), false);
    assert.equal(profession(["CASTER"], true)(boss), false);
    assert.equal(profession(["GUARD"], true)(bare), false);
    assert.equal(subProfession(["EXECUTOR"])(boss), false);
    assert.equal(subProfession(["EXECUTOR"])(bare), false);
    assert.equal(rank(["NORMAL", "BOSS"])(boss), true);
    assert.equal(rank(["ELITE"])(boss), false);
    assert.equal(rank(["BOSS"])(token), false);
    assert.equal(rank(["NORMAL"])(bare), false);
});
