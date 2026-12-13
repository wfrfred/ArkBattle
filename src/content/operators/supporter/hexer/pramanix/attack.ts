import * as rng from "../../../../../core/battle/rng.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { resolveAttackPeriod } from "../../../../../core/unit/capability/action/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { roundHit, create as attack } from "../../../../common/actions/attack.js";
import type { Operator } from "../../../common/unit.js";
import {
    directAttack,
    normalAttack,
    projectile,
    selectTargets,
    type Attachment,
} from "../attack.js";
import { moduleHit } from "../trait.js";
import type { Parameters } from "./parameters.js";

type HitParameters = Pick<Parameters, "module" | "cold">;

function attachment({ module, cold }: HitParameters): Attachment {
    const weaken = moduleHit(module);
    if (cold === null) {
        return weaken;
    }

    return (battle, source, target) => {
        const roll = rng.chance(weaken(battle, source, target), cold.chance);

        return roll.value ? applyColdForEnemy(roll.state, target, source, cold.ticks) : roll.state;
    };
}

export function createNormal(parameters: Pick<Parameters, "module" | "cold" | "targets">) {
    return attack<Operator>(
        normalAttack(
            parameters.targets,
            {
                type: "SCALED",
                beginTicks: 0,
                durationTicks: 35,
                triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                minScale: 0.1,
                maxScale: 1,
            },
            projectile("projectile_slbell", 6, 1, attachment(parameters)),
        ),
    );
}

export function createDirect(parameters: HitParameters, targets: number) {
    const strike = directAttack(1, attachment(parameters));

    return attack<Operator>({
        id: "pramanix/skill-attack",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        select: (battle, host) => ({
            state: battle,
            value: selectTargets(battle, host.get(battle)!, targets),
        }),
        timing(battle, host) {
            const period = Math.max(1, roundToEven(resolveAttackPeriod(host.get(battle)!)));

            return {
                type: "FIXED",
                durationTicks: period,
                triggers: [{ type: "RELEASE", offsetTicks: Math.min(15, period) }],
            };
        },
        output: (battle, host, self) =>
            strike(battle, host, ref(self), self.state.round.targets, roundHit(self.state.round)),
    });
}
