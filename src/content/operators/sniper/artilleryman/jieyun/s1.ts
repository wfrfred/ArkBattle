import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createNormal } from "./attack.js";
import type { Jieyun } from "./unit.js";
import type { Parameters } from "./parameters.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: { readonly id: string },
) {
    const { id } = skill;
    const attack = createNormal("bdhkgt/enhanced-attack", "projectile_chr_bdhkgt_s1");
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
    );
    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<object, object, Jieyun>;

    return { action: attack, skill: definition };
}
