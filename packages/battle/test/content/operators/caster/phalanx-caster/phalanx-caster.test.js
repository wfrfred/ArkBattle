// Contract: [阵法术师](../../../../../../../docs/content/operators/caster/phalanx-caster/README.md).
import { test } from "node:test";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import {
    resolveDefense,
    resolveResistance,
} from "../../../../../dist/core/unit/capability/vitality/index.js";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { deployCarnelian, hp } from "./scenario.js";

test("PLX-X uses partial defenses during the active mode and restores idle defenses without attacking", () => {
    const { state, ref, p } = deployCarnelian(0, { id: "uniequip_002_billro", level: 1 });
    const ground = target(state, [3, 1]);
    const air = target(ground.state, [4, 1], { layer: { type: "AIR" } });
    const idle = advanceTo(air.state, 65);
    near(hp(idle, ground.ref), 10000);
    near(resolveDefense(idle, ref.get(idle)), p.attributes.defense * 3.15);
    const active = chargeAndRequest(idle, ref, 12);
    near(resolveResistance(active, ref.get(active)), p.attributes.resistance + 10);
    const moved = update(advanceTo(active, 69), air.ref, setPosition([7, 1]));
    const next = target(moved, [3, 2], { layer: { type: "AIR" } });
    const hit = advanceTo(next.state, 76);
    near(hp(hit, air.ref), 10000);
    for (const enemy of [ground, next]) near(hp(hit, enemy.ref), 10000 - p.attributes.attack * 1.6);
    const ended = finish(hit, ref.get(hit).skill.activation.ref);
    near(resolveResistance(ended, ref.get(ended)), p.attributes.resistance + 25);
    near(hp(advanceTo(ended, 150), ground.ref), hp(hit, ground.ref));
});

test("PLX-Y caps eligible enemies at five and refreshes on departure", () => {
    const { state, ref, p } = deployCarnelian(0, { id: "uniequip_003_billro", level: 1 });
    const enemy = target(state, [3, 1]);
    let current = enemy.state;
    const others = [];
    for (let i = 0; i < 5; i++) {
        const other = target(current, [3, 2], { layer: { type: "AIR" } });
        others.push(other.ref);
        current = other.state;
    }
    const first = advanceTo(chargeAndRequest(current, ref, 20), 11);
    near(hp(first, enemy.ref), 10000 - p.attributes.attack * 1.6 * 1.15);
    const left = others.reduce(
        (battle, other) => update(battle, other, setPosition([7, 1])),
        first,
    );
    near(
        hp(advanceTo(left, 71), enemy.ref),
        hp(first, enemy.ref) - p.attributes.attack * 1.6 * 1.03,
    );
});
