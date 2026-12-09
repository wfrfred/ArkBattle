import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    create as createAttack,
    faceTarget,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { melee } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export function normalAttack(
    timing: Pick<ScaledAttackTiming, "durationTicks" | "triggers" | "maxScale">,
) {
    return createAttack<Operator>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            minScale: 0.1,
            ...timing,
        },
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return {
                state: battle,
                value: melee(battle, source, source.range.tiles, 1),
            };
        },
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                attackHit: roundHit(self.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
