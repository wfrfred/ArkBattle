import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Aurora } from "./unit.js";

const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 50,
    triggers: [{ type: "RELEASE", offsetTicks: 22 }],
    minScale: 0.1,
    maxScale: null,
};

export function createNormal(id = "normal-attack", timing = normalTiming) {
    return create<Aurora>({
        id,
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return { state: battle, value: melee(battle, source, source.range.tiles, 1) };
        },
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            const source = host.get(battle)!;
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const request = createRequest({
                source: host,
                target,
                attackHit: roundHit(self.state.round),
                applyWay: "MELEE",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power: resolveAttack(battle, source), multiplier: 1 },
                },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
