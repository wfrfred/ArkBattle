// Contract: [effect](../../../../../docs/architecture/effect.md#10-标准效果库与候选范围).
import assert from "node:assert/strict";
import { test } from "node:test";
import { actionCapability } from "../../helpers/actions.js";
import { attribute } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { effectInitial } from "../../helpers/effect.js";
import { step } from "../../../dist/core/battle/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import {
    bindAnti,
    bindImmunity,
    disarm,
    disarmAnti,
    disarmImmunity,
    forceDisarm,
    isBound,
    isDisarmed,
    isForceDisarmed,
    isSelfBound,
    selfBind,
} from "../../../dist/core/effects/abnormal/index.js";
import { invincible, isInvincible } from "../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import { turn } from "../../../dist/core/unit/capability/facing/index.js";
import { advance, setTarget } from "../../../dist/core/unit/capability/locomotion/index.js";
import { unbalance } from "../../../dist/core/unit/capability/shifting/index.js";
import * as units from "../../../dist/core/unit/index.js";

test("force disarm interrupts attacks through invincibility and survives ordinary disarm Anti", () => {
    const attack = {
        id: "attack",
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: state => ({ state, value: {} }),
        prepare: state => ({ state, value: {} }),
        onTick: state => state,
    };
    const other = { ...attack, id: "other", normalAttack: false };
    const { state: initial, ref: host } = spawn(battle(), {
        id: "attacker",
        hooks: Hooks.empty(),
        action: actionCapability(attack, other),
        targetable: { category: "DEFAULT", hatred: "CREATION_ORDER", taunt: attribute(0), restrictions: [] },
    }, [2, 1]);
    const unit = host.get(initial);
    const attackRef = actions.ref(unit.action.actions.get(attack));
    const otherRef = actions.ref(unit.action.actions.get(other));
    const protectedUnit = effects.install(initial, host, invincible, effectInitial);
    const attacking = actions.start(protectedUnit.state, attackRef);
    const forced = effects.install(attacking.state, host, forceDisarm, effectInitial);
    assert.equal(isInvincible(forced.state, host), true);
    assert.equal(isDisarmed(forced.state, host), false);
    assert.equal(isForceDisarmed(forced.state, host), true);
    assert.equal(attacking.value.get(forced.state), undefined);
    assert.equal(actions.canStart(forced.state, attackRef), false);
    assert.equal(actions.canStart(forced.state, otherRef), true);

    const combination = effects.composeEffect({
        id: "test/disarm-combination", group: null, initialize: () => ({}),
    }, [disarm, forceDisarm]);
    const exposed = effects.remove(forced.state, protectedUnit.value);
    const combined = effects.install(exposed, host, combination, effectInitial);
    assert.equal(isDisarmed(combined.state, host), true);
    const immune = effects.install(combined.state, host, disarmImmunity, effectInitial);
    const parts = effects.componentsOf(immune.state, combined.value);
    assert.equal(parts.find(part => part.definition.id === disarm.id).lifecycle, "INACTIVE");
    assert.equal(parts.find(part => part.definition.id === forceDisarm.id).lifecycle, "ACTIVE");

    const anti = effects.install(immune.state, host, disarmAnti, effectInitial);
    assert.equal(combined.value.get(anti.state), undefined);
    assert.equal(effects.install(anti.state, host, combination, effectInitial).value, null);
    assert.equal(isForceDisarmed(anti.state, host), true);
    assert.equal(actions.canStart(anti.state, attackRef), false);

    const restored = effects.remove(anti.state, forced.value);
    assert.equal(isForceDisarmed(restored, host), false);
    assert.equal(actions.canStart(restored, attackRef), true);
});

test("self bind restricts locomotion and normal facing through ordinary bind immunity and Anti", () => {
    const position = [2, 1];
    const { state: initial, ref: host } = spawn(battle(), {
        id: "mover",
        hooks: Hooks.empty(),
        layer: { type: "GROUND" },
        locomotion: {
        speed: attribute(1), halfBodyWidth: 0,
        steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        facing: { restrictions: [] },
        shiftable: {
        massLevel: attribute(0), restrictions: [],
        body: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 }, mass: 1, frictionFactor: 0 },
        },
    }, position, { locomotion: { mode: "WALK" }, facing: { direction: "RIGHT" } });
    const destination = [2.5, 1];
    const moving = units.update(initial, host, setTarget({ nextPoint: destination, goal: destination }));
    const immune = effects.install(moving, host, bindImmunity, effectInitial);
    const selfBound = effects.install(immune.state, host, selfBind, effectInitial);
    assert.equal(isBound(selfBound.state, host), false);
    assert.equal(isSelfBound(selfBound.state, host), true);
    assert.deepEqual(host.get(advance(selfBound.state, host)).position, position);

    const anti = effects.install(selfBound.state, host, bindAnti, effectInitial);
    assert.equal(isSelfBound(anti.state, host), true);
    assert.equal(host.get(turn(anti.state, host, "LEFT")).facing.direction, "RIGHT");
    assert.equal(host.get(turn(anti.state, host, "LEFT", "FORCED")).facing.direction, "LEFT");
    const impulse = unbalance.applyImpulse(anti.state, host, [0.25, 0]);
    assert.ok(host.get(step(impulse.state, [])).position[0] > position[0]);

    const restored = effects.remove(anti.state, selfBound.value);
    assert.equal(isSelfBound(restored, host), false);
    assert.deepEqual(host.get(advance(restored, host)).position, destination);
    assert.equal(host.get(turn(restored, host, "LEFT")).facing.direction, "LEFT");
});
