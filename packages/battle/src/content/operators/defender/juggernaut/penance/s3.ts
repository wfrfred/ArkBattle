import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { grant } from "./talent.js";
import type { Penance } from "./unit.js";

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    limit: number,
    normal: string,
) {
    const opening = startup.create("penance/s3-startup", 8);
    const action = createMeleeAttack({
        id: "penance/s3-attack",
        damageType: "PHYSICAL",
        timing: timing(48, 14),
    });
    const { id, sp, cost, durationTicks } = skill;
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
        targetable.setTauntContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.taunt })],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        actions.removeIntervalContribution(id),
        targetable.removeTauntContribution(id),
    );
    const definition: Definition<object, object, Penance> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host) {
                battle = grant(battle, host, skill.barrierRatio, limit);

                return resetAttack(update(battle, host, bonus), host, action);
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    };

    return { opening, action, skill: definition };
}
