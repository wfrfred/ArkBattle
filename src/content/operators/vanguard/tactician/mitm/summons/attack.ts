import { blockedUnits } from "../../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../../core/unit/index.js";
import {
    roundHit,
    create as createAttack,
    faceTarget,
} from "../../../../../common/actions/attack.js";
import type { Car } from "./unit.js";

export function createNormal() {
    return createAttack<Car>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        },
        select(battle, host) {
            return {
                state: battle,
                value: blockedUnits(battle, host)
                    .filter(targeting.damage(host.get(battle)!)(battle))
                    .take(1)
                    .map(ref)
                    .toArray(),
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const request = damage.createRequest({
                attackHit: roundHit(self.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, host.get(battle)!) },
                },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    });
}
