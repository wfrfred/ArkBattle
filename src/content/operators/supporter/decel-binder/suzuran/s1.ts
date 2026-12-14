import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Suzuran } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    const { id, sp, cost, durationTicks, attack, speed } = skill;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        actions.setSpeedContribution({ id, group: null, value: [modifier({ addition: speed })] }),
    );
    const end = compose(offense.removeAttackContribution(id), actions.removeSpeedContribution(id));

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => update(battle, host, start),
            onEnd: (battle, host) => update(battle, host, end),
        },
    } satisfies Definition<object, object, Suzuran>;
}
