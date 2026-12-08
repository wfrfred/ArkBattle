// Contract: [Content shared poison](../../../docs/architecture/content.md#core-标准机制与-content-共享工厂).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as poison } from "../../../dist/content/common/effects/poison.js";
import { targetApplied } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import { forHost } from "../../../dist/core/effect/index.js";
import { remove } from "../../../dist/core/unit/index.js";
import { battle } from "../../helpers/battle.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { advanceTo, advanceUntil, near, target } from "../../helpers/scenario.js";

test("Poison refresh preserves the initial power, pulse phase and program source", () => {
    const source = target(battle(), [1, 1], { side: { value: "ALLY" } });
    const other = target(source.state, [2, 1], { side: { value: "ALLY" } });
    let observed = 0;
    const receiver = target(other.state, [3, 1], {
        vitality: vitality(10000, { resistance: attribute(50, 0, 100) }),
        hooks: Hooks.empty().set(targetApplied, {
            id: "poison/request",
            priority: 0,
            invoke(battle, context) {
                observed++;
                assert.equal(context.request.source, null);
                assert.equal(context.request.killer, source.ref);
                assert.equal(context.request.attackType, "BUFF");
                assert.equal(context.request.applyWay, "NONE");
                return { state: battle, value: undefined };
            },
        }),
    });

    let state = poison("poison", 100, 90)(receiver.state, source.ref, receiver.ref);
    const start = state.tick;
    const pulse = current => current.events.some(e => e.type === "DAMAGE" && e.targetUnitId === receiver.ref.id);
    state = advanceUntil(state, pulse, 31);
    assert.equal(state.events.find(e => e.type === "DAMAGE").tick, start + 30);
    near(state.events.find(e => e.type === "DAMAGE").amount, 50);

    state = advanceTo(state, start + 50);
    state = poison("poison", 200, 90)(state, other.ref, receiver.ref);
    state = remove(state, source.ref, { reason: "RETREAT" });
    for (const offset of [60, 90, 120]) {
        state = advanceUntil(state, pulse, 31);
        const damage = state.events.find(e => e.type === "DAMAGE");
        assert.equal(damage.tick, start + offset);
        near(damage.amount, 50);
    }

    state = advanceTo(state, start + 141);
    assert.equal(observed, 4);
    assert.equal(forHost(state, receiver.ref).some(effect => effect.definition.id === "poison"), false);
});
