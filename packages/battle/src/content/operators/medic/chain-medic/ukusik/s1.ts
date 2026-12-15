import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Ukusik } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: Pick<actions.Definition, "id">,
) {
    const attack = createAttack(parameters, "ukusik/extended-healing", skill.extraTargets);
    const opening = startup.create("ukusik/skill-startup", 16);
    const boost = actions.setSpeedContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.speed })],
    });
    const clear = actions.removeSpeedContribution(skill.id);
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, boost), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<object, object, Ukusik>;

    const select: NonNullable<Ukusik["definition"]["action"]["select"]> = (battle, self) => ({
        state: battle,
        value: [self.skill.activation?.lifecycle === "ACTIVE" ? attack.id : normal.id],
    });

    return { opening, attack, skill: definition, select };
}
