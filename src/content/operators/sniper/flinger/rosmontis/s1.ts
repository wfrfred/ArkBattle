import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { Aftershocks } from "../aftershock.js";
import { selectTargets } from "../targeting.js";
import { normal, slot, type Pattern, type Volley } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { instant } from "./projectile.js";
import type { Rosmontis } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    aftershocks: Aftershocks,
) {
    const shell = instant("projectile_chr_rosmon_s1", 1, (battle, source, target, attackHit) => {
        const owner = source.get(battle);
        if (!owner) {
            return battle;
        }

        return damage.deal(
            battle,
            damage.createRequest({
                source,
                target,
                attackHit,
                applyWay: "NONE",
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, owner), multiplier: skill.arts },
                },
            }),
        ).state;
    });

    return replacement.create<Pattern, Volley, Rosmontis>({
        ...slot,
        skill,
        normal: normal(aftershocks),
        enhanced: {
            ...normal(aftershocks, shell),
            hasTarget: (battle, source) => selectTargets(battle, source).length > 0,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
        },
    });
}
