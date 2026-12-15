import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { ExecutionRef } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { skillRequest, type SkillFamily } from "../module.js";

export function slash(
    battle: State,
    host: Ref<Unit & Offense>,
    execution: ExecutionRef,
    targets: readonly Ref<Unit & Vitality>[],
    {
        attackHit,
        family,
        scale,
    }: {
        readonly attackHit: damage.AttackHit;
        readonly family: SkillFamily;
        readonly scale: number;
    },
) {
    for (const target of targets) {
        if (execution.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = damage.deal(
            battle,
            skillRequest(
                {
                    source: host,
                    target,
                    attackHit,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, host.get(battle)!),
                            multiplier: scale,
                        },
                    },
                },
                family,
            ),
        ).state;
    }

    return battle;
}
