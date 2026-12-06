import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Indigo } from "./unit.js";

import { attackProjectile } from "../../attack.js";
import { createAttacks, createNormal, type Mode } from "./attack.js";
import { modeChange } from "./mode.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const normal = createNormal(parameters);
    const active: Mode = {
        launch: attackProjectile("projectile_chr_indigo_s1", 20),
        multiplier: skill.attackScale,
        control: normal.control,
        timing: () => ({
            type: "FIXED",
            durationTicks: 12,
            triggers: [{ type: "RELEASE", offsetTicks: 12 }],
        }),
    };
    const action = createAttacks(parameters, (unit) =>
        unit.skill.activation === null ? normal : active,
    );
    const add = actions.setIntervalContribution({
        id: skill.id,
        group: null,
        value: [modifier.create({ multiplier: skill.intervalScale - 1 })],
    });
    const remove = actions.removeIntervalContribution(skill.id);
    const switchMode = modeChange(compose(add, setTiles(skill.range)), (unit) =>
        compose(remove, setTiles(unit.definition.range.tiles)),
    );
    const definition: skills.Definition<
        object,
        ReadonlyMap<Ref<Unit & Vitality>, number>,
        Indigo
    > = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: new Map(),
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) => switchMode(battle, host, ref(self)),

            onEnd: (battle, host) => switchMode(battle, host, null),
        },
    };

    return { action, skill: definition };
}
