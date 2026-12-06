// Contract: [action](../../../docs/architecture/action.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../dist/data/load.js";
import { ATTACK_BEHAVIOR } from "../../../dist/core/effects/abnormal/index.js";
import { create as attack } from "../../../dist/content/common/actions/attack.js";
import { create as createChestnut } from "../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import { resolve as resolveChestnut } from "../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import { create as createIndigo } from "../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import { resolve as resolveIndigo } from "../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import { create as createMudrock } from "../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import { resolve as resolveMudrock } from "../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import { create as createEyjafjalla } from "../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { resolve as resolveEyjafjalla } from "../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";

test("attack construction preserves explicit tags without inferring behavior from timing", () => {
    const custom = Symbol("content-specific");
    const base = {
        id: "independent-program", applyWay: "RANGED", period: { type: "ATTACK_SPEED" },
        timing: { type: "FIXED", durationTicks: 0, triggers: [{ type: "RELEASE", offsetTicks: 0 }] },
        select: state => ({ state, value: [] }), output: state => state,
    };
    assert.deepEqual(attack({ ...base, tags: [custom] }).tags, [custom]);
    assert.deepEqual(attack({ ...base, tags: [] }).tags, []);
});

test("normal healing, charging and replacement attacks are distinguished from a separate skill cast", async () => {
    const tables = await loadTables();
    const base = { elite: 2, level: 70, potential: 1, trust: 100, module: null, skillIndex: 0, skillLevel: 7 };
    const tags = (definition) => Object.fromEntries(
        definition.action.definitions.map(action => [action.id, action.tags]),
    );
    const chestnut = createChestnut(resolveChestnut(base, tables));
    assert.deepEqual(tags(chestnut), { "normal-heal": [ATTACK_BEHAVIOR], restore: [] });
    const indigo = createIndigo(resolveIndigo(base, tables));
    assert.deepEqual(tags(indigo), { "normal-attack": [ATTACK_BEHAVIOR], "indigo/charge": [ATTACK_BEHAVIOR] });
    const mudrock = createMudrock(resolveMudrock({ ...base, skillIndex: 1 }, tables));
    assert.deepEqual(tags(mudrock), { "normal-attack": [ATTACK_BEHAVIOR], "mudrock/s2": [ATTACK_BEHAVIOR] });
    const eyjafjalla = createEyjafjalla(resolveEyjafjalla({ ...base, skillIndex: 2 }, tables));
    assert.deepEqual(tags(eyjafjalla), { "normal-attack": [ATTACK_BEHAVIOR], "eyjafjalla/volcano": [ATTACK_BEHAVIOR] });
});
