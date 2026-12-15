// Contract: [Effect](../../../../../docs/architecture/effect.md#禁挡放逐与其他标准身份).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute, elemental, vitality } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { effectInitial } from "../../helpers/effect.js";
import { parameters } from "../../helpers/vitality.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import * as hpDamage from "../../../dist/core/battle/resource/hp/damage/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import {
    blockFree, isBlockFree, isolate, isolateImmunity, isIsolated,
} from "../../../dist/core/effects/abnormal/index.js";
import { enemyBursts } from "../../../dist/core/effects/elemental/index.js";
import {
    invincible, isInvincible, invincibleRestriction, invincibleHpDamageRestriction,
    invincibleEpDamageRestriction,
} from "../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import * as targetable from "../../../dist/core/unit/capability/targetable/capability.js";
import * as units from "../../../dist/core/unit/index.js";

const action = {
    id: "test/action", normalAttack: true, applyWay: "NONE", period: { type: "FIXED", ticks: 0 },
    initialize: state => ({ state, value: {} }),
    prepare: state => ({ state, value: {} }),
    onTick: state => state,
};

function fixture(capabilities = {}) {
    const owner = spawn(battle(), {
        id: "test/blocker", hooks: Hooks.empty(), side: { value: "ALLY" },
        blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    }, [2, 1]);
    const { state, ref: target } = spawn(owner.state, {
        id: "test/target", hooks: Hooks.empty(), side: { value: "ENEMY" }, layer: { type: "GROUND" },
        blockable: { volume: 1, restrictions: [] },
        ...capabilities,
    }, [2.2, 1]);
    return { state, owner: owner.ref, target };
}

test("blockFree denies incoming and outgoing blocking and clears the incoming offset before notification", () => {
    const { state, owner, target } = fixture();
    let work = blocking.acquire(state, owner, target);
    assert.ok(target.get(work).blockable.offset);
    let releases = 0;
    work = units.update(work, owner, units.setHook(blocker.released, {
        id: "test/observe-block-free", priority: 0,
        invoke(current) {
            releases++;
            assert.equal(isBlockFree(current, target), true);
            assert.equal(blocking.blockerOf(current, target), undefined);
            assert.equal(target.get(current).blockable.offset, null);
            assert.equal(blocking.acquire(current, owner, target), current);
            return { state: current, value: undefined };
        },
    }));

    const incoming = effects.install(work, target, blockFree, effectInitial);
    assert.equal(releases, 1);
    work = effects.remove(incoming.state, incoming.value);
    work = units.update(work, owner, units.removeHook(blocker.released, "test/observe-block-free"));
    work = blocking.acquire(work, owner, target);
    assert.equal(blocking.blockerOf(work, target), owner);
    const offset = target.get(work).blockable.offset;
    const outgoing = effects.install(work, owner, blockFree, effectInitial);
    assert.equal(blocking.blockerOf(outgoing.state, target), undefined);
    assert.equal(target.get(outgoing.state).blockable.offset, offset);
    assert.equal(blocking.acquire(outgoing.state, owner, target), outgoing.state);
    work = effects.remove(outgoing.state, outgoing.value);
    assert.equal(blocking.blockerOf(blocking.acquire(work, owner, target), target), owner);
});

function hit(state, target, nature, options = null) {
    const request = {
        source: null, killer: null, target, attackType: "NORMAL", applyWay: "NONE", nature,
        attackHit: null, hitRecovery: true, parameters: parameters(100, "TRUE"),
    };
    return hpDamage.apply(hpDamage.output(hpDamage.formula(state, request, request.source)), options);
}

test("isolate retains presence and its own timed identity through combination immunity", () => {
    const { state, owner, target } = fixture({
        presence: {},
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
        vitality: vitality(1000), elemental: elemental(enemyBursts),
        action: { speed: attribute(100, 20), interval: attribute(10), engagementAttack: null, definitions: [action] },
    });
    const actionRef = actions.ref(target.get(state).action.actions.get(action));
    const started = actions.start(blocking.acquire(state, owner, target), actionRef);
    let releases = 0;
    let work = units.update(started.state, owner, units.setHook(blocker.released, {
        id: "test/observe-isolate", priority: 0,
        invoke(current) {
            releases++;
            assert.equal(isIsolated(current, target), true);
            assert.equal(isInvincible(current, target), true);
            assert.equal(targetable.allowsRestrictions(current, owner.get(current))(target.get(current)), false);
            assert.equal(target.get(current).blockable.offset, null);
            return { state: current, value: undefined };
        },
    }));
    const isolated = effects.install(work, target, isolate, {
        ...effectInitial, expiration: effects.duration(3),
    });
    work = isolated.state;
    assert.equal(releases, 1);
    assert.equal(started.value.get(work), undefined);
    assert.equal(actions.canStart(work, actionRef), false);
    assert.equal(target.get(work).presence.present, true);
    assert.equal(blocking.acquire(work, owner, target), work);
    assert.equal(hit(work, target, "LOSS").value.application.hpLoss, 100);
    const ignoreOrdinaryHp = { exclude: [], forbidden: new Set(), ignore: r => r === invincibleHpDamageRestriction };
    assert.equal(hit(work, target, "DAMAGE", ignoreOrdinaryHp).value.type, "REJECTED");
    const allowsTargeting = targetable.allowsRestrictions(work, owner.get(work), r => r === invincibleRestriction);
    assert.equal(allowsTargeting(target.get(work)), false);

    const request = {
        source: null, target, attackType: "NORMAL", applyWay: "NONE", nature: "DAMAGE",
        parameters: { type: "EROSION", power: 100 },
    };
    const injury = epDamage.apply(epDamage.output(epDamage.formula(work, request, request.source)), {
        exclude: [], forbidden: new Set(), ignore: r => r === invincibleEpDamageRestriction,
    });
    assert.equal(injury.value.type, "REJECTED");

    const immune = effects.install(work, target, isolateImmunity, effectInitial);
    work = effects.advance({ ...immune.state, tick: 1 });
    assert.equal(isolated.value.get(work).lifecycle, "INACTIVE");
    assert.equal(isolated.value.get(work).expiration.remaining, 2);
    assert.equal(isIsolated(work, target), false);
    assert.equal(isInvincible(work, target), false);
    assert.equal(targetable.allowsRestrictions(work, owner.get(work))(target.get(work)), true);
    assert.equal(hit(work, target, "DAMAGE").value.type, "APPLIED");
    const ordinary = effects.install(work, target, invincible, effectInitial);
    assert.equal(isInvincible(ordinary.state, target), true);
    assert.equal(hit(ordinary.state, target, "DAMAGE", ignoreOrdinaryHp).value.type, "APPLIED");
    work = effects.remove(work, immune.value);
    assert.equal(isIsolated(work, target), true);
    assert.equal(isInvincible(work, target), true);
});
