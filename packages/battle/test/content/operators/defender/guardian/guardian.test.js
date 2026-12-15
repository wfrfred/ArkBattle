// Contract: [守护者](../../../../../../../docs/content/operators/defender/guardian/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolve as resolveSaria } from "../../../../../dist/content/operators/defender/guardian/saria/parameters.js";
import { resolve as resolveShu } from "../../../../../dist/content/operators/defender/guardian/shu/parameters.js";
import * as shu from "../../../../../dist/content/operators/defender/guardian/shu/unit.js";
import * as saria from "../../../../../dist/content/operators/defender/guardian/saria/unit.js";
import { advanceUntil, deployOperator, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const configuration = {
    elite: 2,
    level: 90,
    potential: 1,
    trust: 100,
    skillIndex: 0,
    skillLevel: 10,
};

test("First Aid locks at half HP, while GUA-X checks the recipient again on output", () => {
    for (const [unit, resolve, key, scale] of [
        [saria, resolveSaria, "demkni", 1],
        [shu, resolveShu, "shu", 1.15],
    ]) {
        const parameters = resolve(
            { ...configuration, module: { id: "uniequip_002_" + key, level: 1 } },
            tables,
        );
        const host = deployOperator(unit, parameters, [2, 1]);
        const ally = target(host.state, [3, 1], { side: { value: "ALLY" } });
        let state = applyAdjustment(ally.state, {
            source: null,
            killer: null,
            target: ally.ref,
            delta: -5000,
        }).state;
        state = skills.modify(state, host.ref, 4, false).state;
        const above = applyAdjustment(state, {
            source: null,
            killer: null,
            target: ally.ref,
            delta: 1,
        });
        const enemy = target(above.state, [2, 1]);
        const normal = advanceUntil(
            enemy.state,
            (current) => current.events.some((e) => e.type === "DAMAGE"),
            24,
        );
        assert.ok(host.ref.get(normal).skill.sp.value >= 4);
        assert.equal(ally.ref.get(normal).vitality.health.hp, 5001);

        state = advanceUntil(
            state,
            (current) => host.ref.get(current).skill.activation !== null,
            3,
        );
        const base = resolveAttack(state, host.ref.get(state)) * 1.8;
        const released = (current) => current.events.some((event) => event.type === "HEAL");
        for (const [delta, multiplier] of [
            [0, scale],
            [-1, 1.15],
            [1, 1],
        ]) {
            const changed = applyAdjustment(state, {
                source: null,
                killer: null,
                target: ally.ref,
                delta,
            }).state;
            const output = advanceUntil(changed, released, 24);
            near(output.events.find((event) => event.type === "HEAL").amount, base * multiplier);
        }
    }
});

test("GUA-Y reduces true and elemental attacks but leaves HP loss unchanged", () => {
    const parameters = resolveSaria(
        { ...configuration, module: { id: "uniequip_003_demkni", level: 1 } },
        tables,
    );
    const host = deployOperator(saria, parameters, [2, 1]);
    for (const [type, nature, amount] of [
        ["TRUE", "DAMAGE", 85],
        ["ELEMENTAL", "DAMAGE", 85],
        ["TRUE", "LOSS", 100],
    ]) {
        const request = damage.createRequest({
            source: null,
            attackHit: null,
            target: host.ref,
            applyWay: "NONE",
            nature,
            parameters: { type, attack: { power: 100 } },
        });
        near(damage.deal(host.state, request).value.received.amount, amount);
    }
});
