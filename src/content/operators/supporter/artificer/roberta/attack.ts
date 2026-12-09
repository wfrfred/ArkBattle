import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { roundHit, create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Operator } from "../../../common/unit.js";

export function createNormal() {
    return createAttack<Operator>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 46,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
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
