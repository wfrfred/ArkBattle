import { create as modifier } from "../../../../../core/common/modifier.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { behavior, type Selection } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import type { Mizuki } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    trauma: Parameters["trauma"],
) {
    const enhanced = { ...trauma, targets: trauma.targets + skill.extraTargets };
    const attack = createPrepared<object, Selection, Mizuki>({
        ...normalMeleeSlot,
        id: "mizuki/s2-attack",
        ...behavior(enhanced, 45, 1, { effect: bind, ticks: skill.bindTicks }),
    });

    return mode(
        skill,
        trauma,
        null,
        attack,
        actions.setIntervalContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        actions.removeIntervalContribution(skill.id),
    );
}
