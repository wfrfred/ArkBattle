// Contract: [炼金师分支](../../../../../../../docs/content/operators/specialist/alchemist/README.md#分支验收).
import { test } from "node:test";
import { battle } from "../../../../helpers/battle.js";
import { tables } from "../../../../helpers/tables.js";
import { target, placeOperator, advanceUntil, near } from "../../../../helpers/scenario.js";
import { resolve } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/alchemist/tin-man/unit.js";
import {
    circle,
    launch,
} from "../../../../../dist/content/operators/specialist/alchemist/alchemy-unit.js";
import { resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";

test("ALC-X counts any allied alchemy unit including flight, once, and ends with the last unit", () => {
    const p = resolve(
        {
            elite: 2,
            level: 80,
            potential: 1,
            trust: 100,
            skillIndex: 1,
            skillLevel: 10,
            module: { id: "uniequip_002_tinman", level: 1 },
        },
        tables,
    );
    const tinman = placeOperator(battle(), create(p), [0, 0]);
    const other = target(tinman.state, [0, 2], { side: { value: "ALLY" } });
    const throwUnit = launch(
        {
            id: "alchemy-unit",
            speed: 3,
            durationTicks: 30,
            area: circle(1),
            cacheScale: 1,
            layers: ["GROUND"],
            recipients: "ENEMIES",
        },
        (state) => ({ state, value: [] }),
    );
    const base = resolveRecoverySpeed(other.state, tinman.ref.get(other.state));
    const one = throwUnit(other.state, other.ref, [1, 2], 100);
    const two = throwUnit(one.state, other.ref, [2, 2], 100);
    near(resolveRecoverySpeed(two.state, tinman.ref.get(two.state)), base + p.moduleRecovery);
    let state = remove(two.state, other.ref, { reason: "RETREAT" });
    state = advanceUntil(state, (s) => one.value.get(s) === undefined, 100);
    near(resolveRecoverySpeed(state, tinman.ref.get(state)), base + p.moduleRecovery);
    state = advanceUntil(state, (s) => two.value.get(s) === undefined, 100);
    near(resolveRecoverySpeed(state, tinman.ref.get(state)), base);
});
