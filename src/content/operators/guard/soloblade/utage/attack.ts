import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import {
    create as createAttack,
    faceTarget,
    type AttackDefinition,
} from "../../../../common/actions/attack.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Utage } from "./unit.js";

export function createNormal(
    output: AttackDefinition<Utage>["output"] = (battle, host, self) => {
        const target = self.state.round.targets[0];
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const source = host.get(battle)!;
        const request = createRequest({
            source: host,
            target,
            applyWay: "MELEE",
            parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
        });

        return applyDamage(request, calculateDamage(battle, request, null), null).state;
    },
) {
    return createAttack<Utage>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            triggers: [{ type: "RELEASE", offsetTicks: 13 }],
            durationTicks: 36,
            minScale: 0,
            maxScale: null,
        },
        select(battle, host) {
            const self = host.get(battle);

            return {
                state: battle,
                value:
                    self === undefined
                        ? []
                        : selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
            };
        },
        onStart: faceTarget,
        output,
    });
}
