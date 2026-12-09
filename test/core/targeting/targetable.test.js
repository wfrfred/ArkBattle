// Contract: [targeting](../../../docs/architecture/targeting.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import { battle, get } from "../../helpers/battle.js";
import { update } from "../../../dist/core/unit/operations.js";
import * as units from "../../../dist/core/unit/query.js";
import * as targetable from "../../../dist/core/unit/capability/targetable/capability.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { topK } from "../../../dist/core/common/collection/order.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import {
    invisible, invisibleImmunity, invisibleRestriction, untargetable, camouflage,
    camouflageRestriction, allyUntargetableRestriction,
} from "../../../dist/core/effects/visibility.js";
import { effectInitial } from "../../helpers/effect.js";

const definition = (side, restrictions = [], taunt = 0) => ({
    id: `targetable-${side}`, hooks: Hooks.empty(), side: { value: side },
    targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: { default: taunt, min: -2, max: 2 }, restrictions },
});
const creation = (side, restrictions, taunt) => ({
    hooks: Hooks.empty(),
    initial: {},
    definition: definition(side, restrictions, taunt), position: [0, 0],
});

test("restriction exemptions use effective definition identity without reviving suppressed entries", () => {
    let state = battle([
        creation("ALLY"),
        creation("ENEMY", [{ group: null, id: "innate", value: invisibleRestriction }]),
        creation("ENEMY", [
            { id: "hidden", value: invisibleRestriction, group: { id: "visibility", priority: 2 } },
            { id: "camouflage", value: camouflageRestriction, group: { id: "visibility", priority: 2 } },
        ]),
    ]);
    const source = get(state, 0);
    assert.equal(targetable.allowsRestrictions(state, source)(get(state, 2)), false);
    assert.equal(targetable.allowsRestrictions(state, source,
        restriction => restriction === camouflageRestriction)(get(state, 2)), true);
    const target = units.ref(get(state, 1));
    const installed = effects.install(state, target, invisible, effectInitial);
    state = installed.state;
    const visibleToDetector = state => targetable.allowsRestrictions(
        state, source, restriction => restriction === invisibleRestriction,
    )(target.get(state));

    assert.equal(visibleToDetector(state), true);
    const independent = effects.install(state, target, untargetable, effectInitial);
    state = independent.state;
    assert.equal(visibleToDetector(state), false);
    assert.equal(targetable.allowsRestrictions(state, source, () => true)(target.get(state)), true);
    state = effects.remove(state, independent.value);
    assert.equal(visibleToDetector(state), true);
    state = effects.remove(state, installed.value);
    assert.equal(targetable.allowsRestrictions(state, source)(target.get(state)), false);
    assert.equal(visibleToDetector(state), true);
});

test("invisible immunity suppresses both visibility effects until the last provider expires", () => {
    let state = battle([creation("ALLY"), creation("ALLY"), creation("ENEMY")]);
    const source = units.ref(get(state, 0));
    const detector = units.ref(get(state, 1));
    const target = units.ref(get(state, 2));
    const visible = current => targetable.allowsRestrictions(current, source.get(current))(target.get(current));
    const timed = (ticks, from = null) => ({
        ...effectInitial, source: from, expiration: effects.duration(ticks),
    });
    const hidden = effects.install(state, target, invisible, timed(4));
    assert.equal(visible(hidden.state), false);

    const first = effects.install(hidden.state, target, invisibleImmunity, timed(1, source));
    const camouflaged = effects.install(first.state, target, camouflage, timed(5));
    assert.equal(hidden.value.get(camouflaged.state).lifecycle, "INACTIVE");
    assert.equal(camouflaged.value.get(camouflaged.state).lifecycle, "INACTIVE");
    assert.equal(visible(camouflaged.state), true);
    const second = effects.install(camouflaged.state, target, invisibleImmunity, timed(2, detector));
    const independent = effects.install(second.state, target, untargetable, effectInitial);
    assert.equal(visible(independent.state), false);
    state = effects.remove(independent.state, independent.value);

    state = effects.advance({ ...state, tick: 1 });
    assert.equal(first.value.get(state), undefined);
    assert.equal(visible(state), true);
    state = effects.advance({ ...state, tick: 2 });
    assert.equal(second.value.get(state), undefined);
    assert.equal(hidden.value.get(state).lifecycle, "ACTIVE");
    assert.equal(hidden.value.get(state).expiration.remaining, 2);
    assert.equal(camouflaged.value.get(state).lifecycle, "ACTIVE");
    assert.equal(camouflaged.value.get(state).expiration.remaining, 3);
    assert.equal(visible(state), false);
});

test("visibility distinguishes different sides from hostile sides using the supplied source", () => {
    const state = battle([
        creation("ALLY"),
        creation("NEUTRAL", [{ group: null, id: "hidden", value: invisibleRestriction }]),
        creation("NEUTRAL", [{ group: null, id: "camouflage", value: camouflageRestriction }]),
        creation("ALLY", [{ group: null, id: "ally-free", value: allyUntargetableRestriction }]),
    ]);
    const source = get(state, 0);
    const allows = targetable.allowsRestrictions(state, source);

    assert.equal(allows(get(state, 1)), false);
    assert.equal(allows(get(state, 2)), true);
    assert.equal(allows(get(state, 3)), false);
});

test("ordinary taunt comparison uses signed integer attributes after contribution changes", () => {
    let state = battle([creation("ENEMY", [], -1), creation("ENEMY", [], 1)]);
    const target = units.ref(get(state, 0));
    const preferred = state => topK(units.all(state).filter(targetable.hasTargetable), 1, targeting.taunt(state))[0].ref.id;

    assert.equal(preferred(state), 1);
    state = update(state, target, targetable.setTauntContribution({
        group: null,
        id: "taunt", value: [modifier({ addition: 2.5 })],
    }));
    assert.equal(preferred(state), 0);
    assert.equal(targetable.resolveTaunt(state, get(state, 0)), 2);
});
